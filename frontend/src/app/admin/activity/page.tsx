'use client';

// Admin · Screening Progress — how the SCREENING PROGRAMME is performing, as
// opposed to /admin/dashboard, which is how the ATHLETES are. Two different
// questions for the same administrator, so they get two pages rather than one
// long scroll:
//
//   Overview  →  "what state is the squad in right now?"
//   Screening Progress   →  "are we screening enough people, and is the
//                            population moving in the right direction?"
//
// Answers Dr Thung's ask for progress "from year to year, quarter to quarter,
// and see whether it's actually drop" (2026-04-24, 12:39). Takes the same
// cohort slicers as the analytics page, because a period comparison across the
// whole institution moves for reasons that have nothing to do with any one
// squad — narrowing is how you make it like-for-like.

import { useEffect, useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import CohortFilters, { useCohortFilters } from '@/components/admin/CohortFilters';
import DistributionBar from '@/components/admin/DistributionBar';
import StaffActivity from '@/components/admin/StaffActivity';
import { DivergingBar, MetricDeltas, PeriodChart, Ring } from '@/components/charts/Charts';
import { BAND_COLOR, BAND_LABEL } from '@/lib/bands';
import { api } from '@/lib/api';
import { GRAINS, type Grain } from '@/lib/periods';

interface PeriodDelta { delta: number | null; higherBetter: boolean; direction: string | null }
interface Period {
  key: string;
  label: string;
  tests: number;
  athletes: number;
  retestedWithin: number;
  bands: { green: number; amber: number; red: number; none: number };
  averages: Record<string, number | null>;
  deltas: Record<string, PeriodDelta> | null;
  direction: string | null;
}
/** What counts as a real change for one score, and where that number came from. */
interface ReliabilityScore {
  key: string;
  label: string;
  pairs: number;
  movedPairs: number;
  /** Typical error and minimal detectable change — null when not derivable. */
  te: number | null;
  mdc95: number | null;
  deadBand: number;
  sufficient: boolean;
  reason: string | null;
}
interface PeriodsPayload {
  grain: Grain;
  grainCounts?: Record<Grain, number>;
  periods: Period[];
  reliability?: {
    derived: boolean;
    anySufficient: boolean;
    minPairs: number;
    fallback: number;
    scores: ReliabilityScore[];
  };
  coverage: { rostered: number; tested: number; untested: number; tests: number };
  /**
   * Whether anybody ACTED on the escalations (§103).
   *
   * `rate` is null rather than 0 when nothing was owed a response — a programme
   * with no escalations has no response rate, and 0% would read as total
   * failure where the truthful answer is "nothing to answer".
   */
  escalationResponse?: {
    owed: number; answered: number; outstanding: number;
    rate: number | null;
    medianDaysToRespond: number | null;
    oldestOutstandingDays: number | null;
    outcomes: Array<{ key: string; label: string; count: number }>;
  };
  /**
   * Screening compliance squad by squad (§104).
   *
   * `caveat` travels in the PAYLOAD rather than living on this page, so every
   * surface that draws this has to render the limit with it.
   */
  sportCompliance?: {
    minSquad: number;
    caveat: string;
    sports: Array<{
      sport: string; rostered: number; screened: number;
      current: number; dueSoon: number; overdue: number; never: number; repeat: number;
      coverage: number | null; currentShare: number | null; repeatShare: number | null;
      medianAgeDays: number | null; small: boolean;
    }>;
  };
  /** Whether what the programme holds on each athlete is still current. */
  recall?: {
    dueDays: number;
    current: number; dueSoon: number; overdue: number; never: number;
    medianAgeDays: number | null;
    athletes: Array<{
      athleteId: string; name: string | null; sport: string | null;
      lastScreened: string | null; ageDays: number | null; status: string;
    }>;
  };
  /**
   * Which part of the year carries the risk — every screening pooled by quarter
   * with the year discarded. Answers Dr Thung's "which quarter is the risky one".
   *
   * It has been on this page's payload since seasonality was built, and only the
   * PDF drew it (`seasonTable`), which broke the stated property that the screen
   * and the document cannot quote different KPIs off the same util.
   *
   * `sufficient` is the load-bearing field: below two years of data a "worst
   * quarter" is indistinguishable from the quarter the weaker squads happened to
   * be screened in, so `worst` stays null and the caveat is shown INSTEAD of a
   * finding, not underneath one.
   */
  seasonality?: {
    grain: 'quarter' | 'month';
    yearsCovered: number;
    years: number[];
    sufficient: boolean;
    worst: string | null;
    buckets: Array<{
      key: string; label: string; pos: number;
      tests: number; athletes: number; years: number;
      bands: { green: number; amber: number; red: number };
      /** Share of flagged screenings — a share, not a count, because throughput differs by quarter. */
      flaggedShare: number | null;
    }>;
  } | null;
  betweenTests: {
    athletesWithRetest: number;
    pairs: number;
    intervalDays: { median: number | null; min: number | null; max: number | null };
    improved: number; declined: number; steady: number;
    bandMoves: { better: number; worse: number; same: number };
    deltas: Array<{
      key: string; label: string; higherBetter: boolean; avgDelta: number | null;
      direction: 'improving' | 'steady' | 'declining' | null;
      /** Pairs where the score actually changed, vs pairs where both readings existed. */
      movedPairs: number; comparedPairs: number;
      /** The threshold this score's direction was judged against. */
      deadBand?: number;
    }>;
  } | null;
}



// `blue` is a SERIES colour, not a status one (§135). It was
// --risk-undertrained, a token named for the retired ACWR model and reused here
// to draw repeat-test COUNTS — "status hues must never stand in as a chart's
// series colour" is the rule --series-* exists to serve, written at the top of
// globals.css and broken here.
const C = { ...BAND_COLOR, neutral: 'var(--text-muted)', blue: 'var(--series-2)' };

// A delta, showing BOTH which way the number moved and whether that is good.
// The arrow tracks the sign; the colour tracks the score's orientation, since
// exercise risks improve by going down. Tying the arrow to goodness instead
// produced "▲ -2.2" for a risk that had fallen — an up-arrow on a negative
// number, which reads as a contradiction.
function Move({ delta, higherBetter, compact = false }: { delta: number | null; higherBetter: boolean; compact?: boolean }) {
  if (delta === null || delta === 0) {
    return <span className="text-muted" style={{ fontSize: compact ? '0.75rem' : '0.85rem' }}>→ 0</span>;
  }
  const better = higherBetter ? delta > 0 : delta < 0;
  return (
    <span
      title={`${delta > 0 ? 'up' : 'down'} ${Math.abs(delta)} — ${better ? 'better' : 'worse'}`}
      style={{ color: better ? C.green : C.red, fontWeight: 700, fontSize: compact ? '0.75rem' : '0.85rem' }}
    >
      {delta > 0 ? '▲' : '▼'} {delta > 0 ? '+' : ''}{delta}
    </span>
  );
}

// Throughput bar: tests per period, with the distinct-athlete share drawn
// inside it, so a period of many retests looks different from a period of many
// new athletes.
function ThroughputBar({ tests, athletes, max }: { tests: number; athletes: number; max: number }) {
  const w = (tests / Math.max(1, max)) * 100;
  const inner = tests > 0 ? (athletes / tests) * 100 : 0;
  return (
    <div style={{ flex: 1, height: 18, background: 'var(--border)', borderRadius: 4, overflow: 'hidden' }}
      title={`${tests} test${tests === 1 ? '' : 's'} · ${athletes} distinct athlete${athletes === 1 ? '' : 's'}`}>
      <div style={{ width: `${w}%`, height: '100%', background: C.blue, borderRadius: 4, position: 'relative' }}>
        <div style={{ position: 'absolute', inset: 0, width: `${inner}%`, background: 'var(--brand-navy)', borderRadius: 4 }} />
      </div>
    </div>
  );
}

/**
 * Did anybody act on the flags? (§103)
 *
 * Reads the LATEST screening per athlete across ALL TIME — never the from/to
 * window — for the same reason recall does: whether a flagged athlete has been
 * seen is a fact about that athlete now, not about a window.
 */
function EscalationResponsePanel({ r }: { r: NonNullable<PeriodsPayload['escalationResponse']> }) {
  const answeredAll = r.owed > 0 && r.outstanding === 0;
  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header"><div>
        <h2 className="card-title" style={{ marginBottom: 0 }}>Follow-up on flagged athletes</h2>
        <span className="card-sub">
          Whether a clinician recorded what was done — the latest screening per athlete, all time
        </span>
      </div></div>

      {/* THE CAVEAT ABOVE THE NUMBERS (§71). Below them it is read after the
          reader has already believed the percentage. */}
      {/* Bands named by their CLINICAL LABEL, never by colour. "Green is not
          owed a response" was the first wording and `npm run e2e` refused it:
          a colour word carries no clinical meaning and "Green" reads as "you
          are fine" (SILENT_FAILURES 3i). The labels come from BAND_LABEL, so
          this sentence cannot drift from the chips it describes. */}
      <p className="text-muted" style={{ marginTop: 0, fontSize: 'var(--fs-sm)' }}>
        Counts only athletes whose current screening reads
        {' '}<strong>{BAND_LABEL.amber}</strong> or <strong>{BAND_LABEL.red}</strong>.
        An athlete with <strong>{BAND_LABEL.green.toLowerCase()}</strong> is not owed a
        response, a superseded screening is a closed question, and a band a clinician
        overrode has already been answered.
      </p>

      {r.owed === 0 ? (
        // NOT "0%". A programme with nothing flagged has no response rate, and
        // printing a zero would read as total failure.
        <p className="text-muted" style={{ margin: 0 }}>
          No athlete&rsquo;s current screening is flagged, so nothing is owed a response.
        </p>
      ) : (
        <>
          <div className="stat-grid" style={{ marginBottom: 0 }}>
            <div className="stat-tile">
              <div className="stat-tile-label">Answered</div>
              <div
                className="stat-tile-value"
                style={{ color: answeredAll ? 'var(--risk-low)' : undefined }}
              >
                {r.answered}<span style={{ fontSize: 'var(--fs-lg)', color: 'var(--text-muted)' }}> of {r.owed}</span>
              </div>
              <div className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>
                {r.rate === null ? '—' : `${Math.round(r.rate * 100)}% of flagged athletes`}
              </div>
            </div>
            <div className="stat-tile">
              <div className="stat-tile-label">Still outstanding</div>
              <div
                className="stat-tile-value"
                style={{ color: r.outstanding > 0 ? 'var(--risk-high)' : 'var(--risk-low)' }}
              >
                {r.outstanding}
              </div>
              <div className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>
                {/* The number a clinical lead acts on. A rate of 80% says nothing
                    about whether the missing fifth is a day or five months old. */}
                {r.oldestOutstandingDays === null
                  ? 'nothing waiting'
                  : `oldest waiting ${r.oldestOutstandingDays} days`}
              </div>
            </div>
            <div className="stat-tile">
              <div className="stat-tile-label">Median time to respond</div>
              <div className="stat-tile-value">
                {r.medianDaysToRespond === null ? '—' : r.medianDaysToRespond}
                {r.medianDaysToRespond !== null && (
                  <span style={{ fontSize: 'var(--fs-lg)', color: 'var(--text-muted)' }}> days</span>
                )}
              </div>
              <div className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>
                from the screening date, not from when it was scored
              </div>
            </div>
          </div>

          {r.answered > 0 && (
            <>
              <h3 className="card-sub" style={{ marginTop: 'var(--sp-lg)', display: 'block' }}>
                What was done
              </h3>
              <table>
                <thead>
                  <tr><th>Outcome</th><th style={{ textAlign: 'right' }}>Athletes</th></tr>
                </thead>
                <tbody>
                  {/* In the SHARED order — least to most intervention — never by
                      count. Sorting by frequency would redraw the axis whenever
                      the data moved and invite a ranking that does not exist. */}
                  {r.outcomes.map((o) => (
                    <tr key={o.key}>
                      <td>{o.label}</td>
                      <td style={{ textAlign: 'right' }}>{o.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Which squads are keeping up with screening (§104).
 *
 * Named for what it MEASURES. It is tempting to head this "most cooperative
 * squads" — that was the ask — and it would be wrong: a screening happens only
 * when ISN schedules it, the coach releases the athlete, the athlete attends and
 * the report is imported. A squad that was never booked produces exactly the
 * numbers of one that did not turn up, and nothing here separates them. A coach
 * reading a table headed "least cooperative" is being handed the institution's
 * own scheduling as an indictment of their athletes.
 */
function SportCompliancePanel({ c }: { c: NonNullable<PeriodsPayload['sportCompliance']> }) {
  if (!c.sports.length) return null;
  const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);
  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header"><div>
        <h2 className="card-title" style={{ marginBottom: 0 }}>Screening coverage by squad</h2>
        <span className="card-sub">
          How much of each squad is still current · worst first · all time, not the filter window
        </span>
      </div></div>

      {/* ABOVE the numbers (§71) — below them it is read after the reader has
          already drawn a conclusion about somebody's athletes. */}
      <p className="text-muted" style={{ marginTop: 0, fontSize: 'var(--fs-sm)' }}>
        {c.caveat}
      </p>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Squad</th>
              <th style={{ textAlign: 'right' }}>On roster</th>
              <th style={{ textAlign: 'right' }}>Current</th>
              <th style={{ textAlign: 'right' }}>Ever screened</th>
              <th style={{ textAlign: 'right' }}>Came back</th>
              <th style={{ textAlign: 'right' }}>Median age</th>
            </tr>
          </thead>
          <tbody>
            {c.sports.map((s) => (
              <tr key={s.sport}>
                <td>
                  <strong>{s.sport}</strong>
                  {/* Marked on the ROW, not filtered out: a squad dropped from a
                      comparison is a squad nobody asks about. */}
                  {s.small && (
                    <span className="text-muted" style={{ fontSize: 'var(--fs-xs)' }}>
                      {' '}· under {c.minSquad}, read as indicative
                    </span>
                  )}
                </td>
                <td style={{ textAlign: 'right' }}>{s.rostered}</td>
                <td style={{ textAlign: 'right' }}>
                  {pct(s.currentShare)}
                  <span className="text-muted" style={{ fontSize: 'var(--fs-xs)' }}> ({s.current})</span>
                </td>
                <td style={{ textAlign: 'right' }}>
                  {pct(s.coverage)}
                  {s.never > 0 && (
                    <span className="text-muted" style={{ fontSize: 'var(--fs-xs)' }}>
                      {' '}({s.never} never)
                    </span>
                  )}
                </td>
                <td style={{ textAlign: 'right' }}>{pct(s.repeatShare)}</td>
                <td style={{ textAlign: 'right' }}>
                  {s.medianAgeDays === null ? '—' : `${s.medianAgeDays}d`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="table-legend">
        <div>
          <dt>Current</dt>
          <dd>share of the squad whose last screening is still inside the recall interval.</dd>
        </div>
        <div>
          <dt>Ever screened</dt>
          <dd>share with any screening at all — a first assessment is a different gap from a lapsed recall.</dd>
        </div>
        <div>
          <dt>Came back</dt>
          <dd>
            share of those EVER screened who have two or more. Asking what share of an
            unscreened squad returned twice is a question with no meaning.
          </dd>
        </div>
      </dl>
    </div>
  );
}

export default function AdminActivity() {
  const f = useCohortFilters();
  const [grain, setGrain] = useState<Grain>('quarter');
  const [data, setData] = useState<PeriodsPayload | null>(null);
  const [sports, setSports] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dlBusy, setDlBusy] = useState(false);

  // The KPIs as a document. Sends the SAME query the page is showing (filters +
  // grain), because a report that silently covered a different scope than the
  // screen it was downloaded from is worse than no report.
  async function downloadKpiReport() {
    setDlBusy(true); setError(null);
    try {
      const qs = new URLSearchParams(f.query);
      qs.set('grain', grain);
      await api.downloadGet(
        `/screening-reports/programme-activity.pdf?${qs.toString()}`,
        `SPIRiT-programme-activity-${grain}.pdf`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Download failed');
    } finally { setDlBusy(false); }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const s = await api.get<string[]>('/athletes/meta/sports').catch(() => [] as string[]);
      if (!cancelled) setSports(s);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const qs = new URLSearchParams(f.query);
        qs.set('grain', grain);
        const d = await api.get<PeriodsPayload>(`/athletes/analytics/periods?${qs.toString()}`);
        if (!cancelled) { setData(d); setError(null); }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load screening progress');
      }
    })();
    return () => { cancelled = true; };
  }, [f.query, grain]);

  // Arriving from Overview's "who needs a screening" link (UAT D3, §171): the
  // list renders only once the data has loaded, so the browser's own jump to
  // the #fragment has already happened against an empty page.
  useEffect(() => {
    if (data && window.location.hash === '#needs-screening') {
      document.getElementById('needs-screening')?.scrollIntoView({ block: 'start' });
    }
  }, [data]);

  const bt = data?.betweenTests;
  const season = data?.seasonality;
  // Scores that were byte-identical across every retest pair. Called out by name
  // because an all-zero column is far more often an ingestion gap than a squad
  // that genuinely did not budge on a single measurement.
  const flatScores = (bt?.deltas ?? [])
    .filter((d) => d.comparedPairs > 0 && d.movedPairs === 0)
    .map((d) => d.label);

  // What "steady" means here, and whether that number was earned or assumed.
  // A dead band nobody can see is a threshold nobody can challenge, and this one
  // decides which movements get called real.
  const rel = data?.reliability;
  const derivedScores = (rel?.scores ?? []).filter((r) => r.sufficient);

  return (
    <DashboardLayout allowedRoles={['admin', 'executive']} title="Screening Progress">
      {error && <div role="alert" className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <CohortFilters
        f={f}
        sports={sports}
        note="Period averages mix cohorts — a period with a different intake reads differently for that reason alone. Narrow the filters for a like-for-like comparison."
      />

      {/* FIRST, above throughput, and that ordering is the argument. Every other
          panel on this page measures whether the institution SCREENED. This one
          measures whether anybody ACTED on what the screening found — and a
          programme that flags nine athletes and assesses none of them looks
          identical, on all the panels below, to one that assessed all nine. */}
      {data?.escalationResponse && <EscalationResponsePanel r={data.escalationResponse} />}

      {/* Beneath the response panel and above throughput: the response panel is
          about the institution's duty of care, this is about who is keeping up.
          Both are "is the programme working", which throughput is not. */}
      {data?.sportCompliance && <SportCompliancePanel c={data.sportCompliance} />}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 className="card-title" style={{ marginBottom: 0 }}>Screenings over time</h2>
            <span className="card-sub">How many athletes were tested per period, and which way population scores are moving.</span>
          </div>
          {/* flexShrink:0 kept this rigid at its content width, so on a phone the
              header ran past the card. It may wrap; it may not refuse to fit. */}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', minWidth: 0 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={downloadKpiReport}
            disabled={dlBusy || !data}
            title="Download these KPIs as a PDF, using the filters and period grain currently shown"
          >
            {dlBusy ? 'Preparing…' : 'Download KPI report (PDF)'}
          </button>
          <div style={{ display: 'flex', gap: 4, background: 'var(--bg)', padding: 3, borderRadius: 8, flexWrap: 'wrap' }} role="group" aria-label="Period grain">
            {GRAINS.map((g) => {
              const count = data?.grainCounts?.[g.key];
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGrain(g.key)}
                  aria-pressed={grain === g.key}
                  disabled={count === 0}
                  title={count === undefined ? undefined
                    : count === 0 ? 'No screening periods in this selection'
                      : `${count} period${count === 1 ? '' : 's'} of screening in this selection`}
                  style={{
                    border: 'none', borderRadius: 6, padding: '6px 14px', fontSize: 'var(--fs-sm)', fontWeight: 600,
                    background: grain === g.key ? 'var(--brand-navy)' : 'transparent',
                    color: grain === g.key ? '#fff' : 'var(--text-muted)',
                    opacity: count === 0 ? 0.45 : 1,
                    cursor: count === 0 ? 'not-allowed' : 'pointer',
                    lineHeight: 1.2,
                  }}
                >
                  {g.label}
                  {count !== undefined && (
                    <span className="seg-btn-count">{count === 1 ? '1 period' : `${count} periods`}</span>
                  )}
                </button>
              );
            })}
          </div>
          </div>
        </div>

        {!data ? <p className="text-muted">Loading…</p> : data.periods.length === 0 ? (
          <div className="text-muted" style={{ fontSize: 'var(--fs-md)' }}>
            No screenings on record for this cohort, so there is no activity to report.
          </div>
        ) : (
          <>
            {/* Coverage as a ring beside the work actually done over time.
                Replaces four flat tiles, one of which counted PERIODS — a KPI of
                the axis rather than of anything achieved. */}
            <div className="verdict" style={{ marginBottom: 24 }}>
              <Ring
                value={data.coverage.tested}
                total={data.coverage.rostered}
                label="Roster covered"
                sublabel={data.coverage.untested > 0
                  ? `${data.coverage.untested} never tested`
                  : 'Every athlete has been tested'}
              />
              <div className="verdict-main">
                <div style={{ marginTop: 18 }}>
                  <PeriodChart
                    points={data.periods.map((p) => ({
                      key: p.key,
                      label: p.label,
                      value: p.tests,
                      line: p.averages.overallIndicator ?? null,
                    }))}
                    valueLabel="Tests performed"
                    lineLabel="Average indicator"
                  />
                </div>
                <div className="verdict-stats">
                  <div>
                    <span className="verdict-stat-label">Tests performed</span>
                    <span className="verdict-stat-value">{data.coverage.tests}</span>
                    <span className="verdict-stat-hint">across {data.periods.length} {data.grain === 'year' ? 'year' : data.grain}{data.periods.length === 1 ? '' : 's'}</span>
                  </div>
                  <div>
                    <span className="verdict-stat-label">Athletes tested</span>
                    <span className="verdict-stat-value">{data.coverage.tested}</span>
                    <span className="verdict-stat-hint">of {data.coverage.rostered} on the roster</span>
                  </div>
                  <div>
                    <span className="verdict-stat-label">Tests per athlete</span>
                    <span className="verdict-stat-value">
                      {data.coverage.tested > 0 ? (data.coverage.tests / data.coverage.tested).toFixed(1) : '—'}
                    </span>
                    <span className="verdict-stat-hint">retest depth, not just reach</span>
                  </div>
                  {/* Coverage says who was tested. This says whether what we hold
                      on them is still current — a roster can be 100% covered and
                      entirely out of date, and only this number shows it. */}
                  {data.recall && (
                    <div>
                      <span className="verdict-stat-label">Needing a rescreen</span>
                      <span
                        className="verdict-stat-value"
                        style={{ color: data.recall.overdue + data.recall.never > 0 ? 'var(--risk-high)' : undefined }}
                      >
                        {data.recall.overdue + data.recall.never}
                      </span>
                      <span className="verdict-stat-hint">
                        {[
                          data.recall.overdue ? `${data.recall.overdue} overdue` : null,
                          data.recall.never ? `${data.recall.never} never screened` : null,
                          data.recall.dueSoon ? `${data.recall.dueSoon} due soon` : null,
                        ].filter(Boolean).join(' · ')
                          || `all current · median ${data.recall.medianAgeDays ?? '—'} days old`}
                      </span>
                    </div>
                  )}
                </div>
                {data.recall && (
                  <p className="chart-note" style={{ marginTop: 8 }}>
                    A screening counts as current for <strong>{data.recall.dueDays} days</strong> (an ISN
                    setting, not a clinical standard). Last-screened dates are read across{' '}
                    <strong>all time</strong>, not the selected window, so narrowing the dates above
                    cannot make an athlete look unscreened. &ldquo;Never screened&rdquo; is counted apart
                    from &ldquo;overdue&rdquo;: it needs a first assessment, not a recall.
                  </p>
                )}
              </div>
            </div>

            {/* ── Who to call ────────────────────────────────────────────────
                The counts above are the finding; this is the action. An
                administrator cannot schedule "6 never screened" — they schedule
                Maya Othman. Never-screened sort first because they need a first
                assessment rather than a recall, which is the same distinction
                the counts draw (JC, 2026-09-04). */}
            {data.recall && (() => {
              const RANK: Record<string, number> = { never: 0, overdue: 1, 'due-soon': 2 };
              const LABEL: Record<string, string> = {
                never: 'Never screened', overdue: 'Overdue', 'due-soon': 'Due soon',
              };
              const needing = data.recall.athletes
                .filter((a) => a.status !== 'current')
                .sort((a, b) => (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9)
                  || String(a.name || a.athleteId).localeCompare(String(b.name || b.athleteId)));
              return (
                <div className="card" id="needs-screening" style={{ marginBottom: 20 }}>
                  <div className="card-header"><div>
                    <h2 className="card-title" style={{ marginBottom: 0 }}>
                      Athletes needing a screening ({needing.length})
                    </h2>
                    <span className="card-sub">
                      Never screened first — those need a first assessment, not a recall. Read across
                      all time, not the window above.
                    </span>
                  </div></div>
                  {needing.length === 0 ? (
                    <div className="empty-state">
                      Every athlete on this roster has a current screening.
                    </div>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ minWidth: 560 }}>
                        <thead>
                          <tr>
                            <th>Athlete</th>
                            <th>Sport</th>
                            <th>Status</th>
                            <th style={{ textAlign: 'right' }}>Last screened</th>
                          </tr>
                        </thead>
                        <tbody>
                          {needing.map((a) => (
                            <tr key={a.athleteId}>
                              <td>{a.name || a.athleteId}</td>
                              <td className="text-muted">{a.sport || '—'}</td>
                              <td>
                                <span className={a.status === 'never' ? 'badge-high' : 'badge-moderate'}>
                                  {LABEL[a.status] || a.status}
                                </span>
                              </td>
                              <td className="text-muted" style={{ textAlign: 'right' }}>
                                {a.ageDays === null
                                  ? 'no screening on record'
                                  : `${a.ageDays} days ago`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })()}


            <div style={{ overflowX: 'auto' }}>
              <table style={{ minWidth: 640 }}>
                <thead>
                  <tr>
                    <th>Period</th>
                    <th style={{ width: '26%' }}>Tests / athletes</th>
                    <th style={{ textAlign: 'right' }}>Screenings</th>
                    <th style={{ textAlign: 'right' }}>People screened</th>
                    <th style={{ textAlign: 'right' }}>Avg indicator</th>
                    <th style={{ textAlign: 'right' }}>vs previous</th>
                    <th style={{ textAlign: 'right' }}>Avg risk</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const maxTests = Math.max(...data.periods.map((p) => p.tests));
                    // Newest first: the period under discussion is the recent one.
                    return [...data.periods].reverse().map((p) => (
                      <tr key={p.key}>
                        <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{p.label}</td>
                        <td><ThroughputBar tests={p.tests} athletes={p.athletes} max={maxTests} /></td>
                        <td style={{ textAlign: 'right' }}>{p.tests}</td>
                        <td style={{ textAlign: 'right' }}>
                          {p.athletes}
                          {p.retestedWithin > 0 && (
                            <span className="text-muted" style={{ fontSize: 'var(--fs-xs)' }} title={`${p.retestedWithin} athlete(s) tested more than once in this period`}> ({p.retestedWithin} re)</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{p.averages.overallIndicator ?? '—'}</td>
                        <td style={{ textAlign: 'right' }}>
                          {p.deltas ? <Move delta={p.deltas.overallIndicator.delta} higherBetter /> : <span className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>baseline</span>}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {p.averages.exerciseRisks ?? '—'}
                          {p.deltas && (
                            <span style={{ marginLeft: 6 }}><Move delta={p.deltas.exerciseRisks.delta} higherBetter={false} compact /></span>
                          )}
                        </td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 12, fontSize: 'var(--fs-sm)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--brand-navy)' }} />distinct athletes
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: C.blue }} />repeat tests
              </span>
              <span className="text-muted">Avg indicator: 0–100, higher is better · Avg risk: lower is better</span>
            </div>
          </>
        )}
      </div>

      {/* Seasonality — on this payload since it was built, drawn only in the PDF
          until 2026-09-09. The caveat is ABOVE the bars on purpose: a reader who
          has already picked a worst quarter does not un-pick it. */}
      {season && <SeasonalityCard season={season} />}

      {/* Within-athlete pairs: each athlete is their own control, which is the
          only reading that can claim athletes improved rather than the tested
          population having changed. */}
      {bt && bt.pairs > 0 && (
        <div className="card">
          <div className="card-header"><div>
            <h2 className="card-title" style={{ marginBottom: 0 }}>Change between screenings</h2>
            <span className="card-sub">
              Every consecutive pair of tests for the same athlete ({bt.pairs} pair{bt.pairs === 1 ? '' : 's'} across {bt.athletesWithRetest} athlete{bt.athletesWithRetest === 1 ? '' : 's'}).
              Each athlete is their own comparison, so this measures change rather than a shift in who was tested.
            </span>
          </div></div>
          {/* Improved vs declined GROWING APART from a shared centre. As two
              stat tiles ("10" and "9" in separate boxes) the eye never actually
              compared them, which is the single thing this panel exists to
              show. */}
          {/* Declined LEFT, improved RIGHT — matching the change chart on the
              dashboard, where the axis runs "worse ← change → better". Two
              panels in the same product that put improvement on opposite sides
              force the reader to re-learn the direction at each card, and the
              one who does not re-learn it reads the squad exactly backwards. */}
          <div style={{ marginBottom: 20 }}>
            <DivergingBar
              left={{ label: `${bt.declined} declined`, value: bt.declined, color: C.red }}
              right={{ label: `${bt.improved} improved`, value: bt.improved, color: C.green }}
              middle={{ label: 'unchanged', value: bt.steady }}
            />
          </div>
          <div className="verdict-stats" style={{ marginTop: 0, marginBottom: 20, borderTop: 'none', paddingTop: 0 }}>
            <div>
              <span className="verdict-stat-label">Median retest gap</span>
              <span className="verdict-stat-value">
                {bt.intervalDays.median === null ? '—' : bt.intervalDays.median}
                <span style={{ fontSize: 'var(--fs-md)', color: 'var(--text-muted)', fontWeight: 500 }}> days</span>
              </span>
              {/* "range 35–35 days" is a range in form only. When every pair
                  shares one gap that IS the finding — a fixed recall schedule
                  rather than a spread — and it should be said, not dressed as a
                  range the reader has to notice is degenerate. */}
              <span className="verdict-stat-hint">
                {bt.intervalDays.min === null || bt.intervalDays.max === null
                  ? 'how often athletes come back'
                  : bt.intervalDays.min === bt.intervalDays.max
                    ? 'every pair the same gap'
                    : `range ${bt.intervalDays.min}–${bt.intervalDays.max} days`}
              </span>
            </div>
            <div>
              <span className="verdict-stat-label">Retested athletes</span>
              <span className="verdict-stat-value">{bt.athletesWithRetest}</span>
              <span className="verdict-stat-hint">{bt.pairs} comparable pair{bt.pairs === 1 ? '' : 's'}</span>
            </div>
          </div>
          <div style={{ fontSize: 'var(--fs-sm)', fontWeight: 600, marginBottom: 8 }}>Band movement, test to test</div>
          <div style={{ marginBottom: 16 }}>
            <DistributionBar segments={[
              { label: 'Band improved', value: bt.bandMoves.better, color: C.green },
              { label: 'Band unchanged', value: bt.bandMoves.same, color: C.neutral },
              { label: 'Band worsened', value: bt.bandMoves.worse, color: C.red },
            ]} />
          </div>
          {/* Same shared-delta chart as the dashboard rather than six loose
              tiles: the tiles gave a −1.7 and a 0 identical visual weight, so
              the one score that moved did not stand out from the four that did
              not. `movedPairs` separates the two ways an average lands on zero —
              nothing changed, or changes cancelled — which the tiles rendered
              identically as "→ 0". */}
          <div style={{ fontSize: 'var(--fs-sm)', fontWeight: 600, marginBottom: 8 }}>Average change per score, test to test</div>
          <MetricDeltas
            valsHead="pairs that moved"
            metrics={bt.deltas.map((d) => {
              const flat = d.movedPairs === 0 && (d.comparedPairs ?? 0) > 0;
              return {
                key: d.key,
                label: d.label,
                from: null,
                to: null,
                delta: d.avgDelta,
                higherBetter: d.higherBetter,
                direction: d.direction,
                vals: flat ? 'none of them' : `${d.movedPairs} of ${d.comparedPairs}`,
                note: flat ? 'no change recorded' : undefined,
              };
            })}
            note={(
              <p className="chart-note">
                Averaged across all {bt.pairs} pair{bt.pairs === 1 ? '' : 's'}, so a bar is the typical
                move an athlete made between two of their own tests. Bars share one scale and point
                <strong> right for better</strong> — exercise risks improve by falling, so a drop there
                is drawn right like any other gain while the printed number keeps its true sign.
                {/* Where the improving/steady/declining line is drawn, stated. */}
                {derivedScores.length > 0 ? (
                  <>
                    {' '}A move counts as real only past that score&rsquo;s <strong>minimal detectable
                    change</strong> — {derivedScores.map((r) => `${r.label} ±${r.mdc95}`).join(', ')} —
                    computed from how much the score varies between one athlete&rsquo;s own repeat
                    screenings. Those repeats are months apart and contain genuine change as well as
                    measurement error, so this is an <em>upper bound</em> on the error: it under-calls
                    change rather than over-calling it.
                  </>
                ) : (
                  <>
                    {' '}Anything smaller than <strong>±{rel?.fallback ?? 2}</strong> is called steady.
                    That figure is an <strong>assumption, not a measurement</strong>: deriving a real
                    one needs {rel?.minPairs ?? 20} repeat screenings per score, and there
                    {bt.pairs === 1 ? ' is 1' : ` are ${bt.pairs}`}.
                  </>
                )}
                {flatScores.length > 0 && (
                  <>
                    {' '}<strong>{flatScores.join(', ')}</strong>{' '}
                    {flatScores.length === 1 ? 'was' : 'were'} identical in every pair — that is a
                    retest not re-measuring {flatScores.length === 1 ? 'it' : 'them'} rather than a
                    squad holding steady, and is worth checking at source.
                  </>
                )}
              </p>
            )}
          />

        </div>
      )}

      {data && bt && bt.pairs === 0 && (
        <div className="card">
          <div className="card-header"><div>
            <h2 className="card-title" style={{ marginBottom: 0 }}>Change between screenings</h2>
            <span className="card-sub">Change measured within each athlete, across their own successive screenings.</span>
          </div></div>
          <div className="text-muted" style={{ fontSize: 'var(--fs-md)' }}>
            No athlete in this cohort has been screened twice yet, so there is nothing to compare test to test.
          </div>
        </div>
      )}
      {/* Who actually did the work. "Programme activity" without the people in
          it measures only the athletes; this is the half that showcases the
          staff — imports committed, overrides recorded, norms governed — and it
          is the same component (and endpoint) the Activity Log uses, so the two
          pages cannot disagree about who did what. */}
      <div style={{ marginTop: 20 }}>
        <StaffActivity />
      </div>

    </DashboardLayout>
  );
}

// Seasonality — "which part of the year carries the risk".
//
// The one output on this page whose plausible failure mode is a confidently
// wrong INSTITUTIONAL decision: told that Q3 is the risky quarter, ISN would
// move its screening calendar. So the refusal is the feature, and it is drawn
// with more prominence than any finding this card can produce.
//
// It mirrors `seasonTable` in utils/pdfDraw.js deliberately — same data, same
// caveat, same ranking by SHARE rather than count — because the screen and the
// document are generated from one util and must not read differently.
function SeasonalityCard({ season }: { season: NonNullable<PeriodsPayload['seasonality']> }) {
  const present = season.buckets.filter((b) => b.tests > 0);
  const named = season.sufficient && season.worst
    ? season.buckets.find((b) => b.key === season.worst) ?? null
    : null;
  // Scale the bars to the largest share present, not to 100%: every share here
  // sits well under half, and a 0-100 axis would render real differences as
  // indistinguishable stubs.
  const maxShare = Math.max(...present.map((b) => b.flaggedShare ?? 0), 0.01);

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header"><div>
        <h2 className="card-title" style={{ marginBottom: 0 }}>Riskiest time of year</h2>
        <span className="card-sub">
          Every screening pooled by quarter of the year, with the year discarded — ranked by the
          SHARE of screenings flagged, not the count, because ISN does not screen the same number
          of athletes each quarter.
        </span>
      </div></div>

      {/* THE CAVEAT, ABOVE THE NUMBERS. Below them it would be read after the
          reader had already chosen a worst quarter. */}
      {season.sufficient ? (
        <p className="card-sub" style={{ marginTop: 0 }}>
          Pooled across {season.yearsCovered} years ({season.years.join(', ')}). A quarter is only
          worth acting on if it repeats.
        </p>
      ) : (
        <div role="status" className="alert alert-warning" style={{ marginBottom: 14 }}>
          <strong>Not yet a seasonal reading.</strong>{' '}
          All screenings on record fall in{' '}
          {season.yearsCovered === 1 ? `a single year (${season.years.join(', ')})` : 'no complete year'},
          so a quarter that looks worst below is indistinguishable from the quarter in which the
          weaker squads happened to be screened. Shown for completeness — it becomes a seasonal
          reading once a second year of screening exists.
        </div>
      )}

      {present.length === 0 ? (
        <div className="text-muted" style={{ fontSize: 'var(--fs-md)' }}>
          No screenings on record for this population.
        </div>
      ) : (
        <>
          {/* .table-wrap: this one took the whole page sideways at 390px
              (394 > 390). CompareAthletes already wraps its copy of this same
              table; this call site had been missed. */}
          <div className="table-wrap">
          <table className="cohort-profile-table">
            <thead>
              <tr>
                <th scope="col">Quarter</th>
                <th scope="col">Flagged share</th>
                <th scope="col" className="num">Screenings</th>
                <th scope="col" className="num">Athletes</th>
                <th scope="col" className="num">Years seen</th>
              </tr>
            </thead>
            <tbody>
              {season.buckets.map((b) => {
                const pct = b.flaggedShare === null ? null : Math.round(b.flaggedShare * 1000) / 10;
                return (
                  <tr key={b.key}>
                    <td><strong>{b.label}</strong></td>
                    <td>
                      {pct === null ? (
                        // A quarter with no screening is not 0% risk — it is a
                        // quarter ISN did not screen in, and for a screening
                        // programme that gap is itself the finding. Same rule as
                        // the continuous period axis.
                        <span className="text-muted">not screened</span>
                      ) : (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span
                            aria-hidden="true"
                            style={{
                              display: 'inline-block',
                              height: 10,
                              borderRadius: 'var(--r-xs)',
                              width: `${Math.max(2, ((b.flaggedShare ?? 0) / maxShare) * 100)}%`,
                              maxWidth: 160,
                              // Never band-coloured: a red bar would read as a
                              // verdict on the quarter, which is exactly the
                              // claim this card refuses to make without two years.
                              background: named && named.key === b.key ? 'var(--brand-navy)' : 'var(--text-muted)',
                              opacity: named && named.key === b.key ? 1 : 0.5,
                            }}
                          />
                          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
                        </span>
                      )}
                    </td>
                    <td className="num">{b.tests}</td>
                    <td className="num">{b.athletes}</td>
                    <td className="num">{b.years}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>

          <p className="card-sub" style={{ marginTop: 12, marginBottom: 0 }}>
            {named
              ? <>Highest flagged share: <strong>{named.label}</strong>. It leads the next quarter by more than the dead band, and it repeats across {season.yearsCovered} years.</>
              : season.sufficient
                ? <>No quarter is named: the leaders sit within the dead band of each other, which is a coin toss rather than a season.</>
                : <>No quarter is named, and none will be until a second year of screening exists.</>}
          </p>
        </>
      )}
    </div>
  );
}
