'use client';

// Screening History — the on-screen counterpart of the individual PDF's
// "Progress Between Reports" section. Fetches the athlete's full screening
// history (GET /screenings/athlete/:id — summary columns only) and renders a
// newest-first table with a "Change since first screening" footer, coloured
// with the same lower-is-better rule for Exercise Risks the PDF uses.
// Shared by the athlete dashboard and the medical + coach detail views; the
// backend scopes access per role (self / viewRecords / coach's sport).

import { ReactNode, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Sparkline } from '@/components/charts/Charts';
import { fmtScreeningDate } from '@/lib/periods';
import { BAND_BADGE, BAND_LABEL, BAND_SHORT } from '@/lib/bands';
// MySQL DECIMAL columns arrive as strings, so every score is coerced before
// arithmetic. Called as `toNum` rather than aliased to a local `num`: §54 swept
// seventeen private `num()` helpers carrying three different contracts, and a
// one-line alias puts that name straight back.
import { toNum } from '@/lib/num';
import { sincePrevious } from '@/lib/screeningChange';

interface ScreeningRow {
  id: number;
  assessedAt?: string | null;
  importedBy?: string | null;
  totalScore?: number | string | null;
  rom?: number | string | null;
  stability?: number | string | null;
  symmetry?: number | string | null;
  exerciseRisks?: number | string | null;
  overallIndicator?: number | string | null;
  overallBand?: 'green' | 'amber' | 'red' | null;
  overrideBand?: 'green' | 'amber' | 'red' | null;
  overrideBy?: string | null;
}

type ScoreKey = 'totalScore' | 'rom' | 'stability' | 'symmetry' | 'exerciseRisks';

// exerciseRisks is the one column where lower is better (mirrors the PDF).
const COLS: Array<{ key: ScoreKey; label: string }> = [
  { key: 'totalScore', label: 'Total' },
  { key: 'rom', label: 'ROM' },
  { key: 'stability', label: 'Stability' },
  { key: 'symmetry', label: 'Symmetry' },
  { key: 'exerciseRisks', label: 'Ex. Risks' },
];

// The trend strip covers the same scores as the table plus the indicator, since
// the indicator is what the band and the ranking are actually built from.
//
// Key order MUST match backend/src/utils/periodScores.js. The indicator led this
// list until 2026-09-12, which put AIRMS's own unverifiable score first on the
// athlete's own history — above the Total Score printed on the report in their
// hand. Labels stay this package's compact ones ("Ex. Risks"); only the order is
// shared, and `backend/tests/scoreOrder.test.js` pins it.
const TREND_COLS: Array<{ key: ScoreKey | 'overallIndicator'; label: string; higherBetter: boolean }> = [
  { key: 'totalScore', label: 'Total', higherBetter: true },
  { key: 'exerciseRisks', label: 'Ex. Risks', higherBetter: false },
  { key: 'rom', label: 'ROM', higherBetter: true },
  { key: 'stability', label: 'Stability', higherBetter: true },
  { key: 'symmetry', label: 'Symmetry', higherBetter: true },
  { key: 'overallIndicator', label: 'Indicator', higherBetter: true },
];

// This table used to name the bands 'Green' / 'Amber' / 'Red' from its own
// private map — a FOURTH vocabulary, and the one §33 exists to prevent: a bare
// colour word says nothing clinical, and "Green" on an athlete's own history
// reads as "you are fine", which is exactly the reassurance a screening test
// cannot give. It carried a private BAND_BADGE too. Both now come from
// lib/bands, which reads the wording from the shared source the emails and the
// printed reports use.

// fmtScreeningDate, like every other screening surface. This printed
// toISOString().slice(0, 10) — day only, and in UTC — which is wrong twice on
// the one screen where it matters most: two screenings CAN share a day (which
// is why the shared helper goes to the minute), and a late-evening local
// assessment displayed as the following day.
const fmtDate = fmtScreeningDate;

// Whole numbers stay whole; a decimal keeps one place. Screening scores are
// mostly integers, and printing "74.0" beside "74" reads as more precision than
// the instrument has.
function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

interface ReliabilityScore {
  key: string;
  label: string;
  higherBetter: boolean;
  pairs: number;
  deadBand: number;
  sufficient: boolean;
  reason: string | null;
}
interface Reliability {
  scores: ReliabilityScore[];
  minPairs: number;
  fallback: number;
  anySufficient: boolean;
}

/**
 * Name a movement, or decline to.
 *
 * `deadBand` is the minimal detectable change for that score — below it, a
 * difference cannot be told apart from measurement variation, so calling it
 * improvement would be inventing a finding. Orientation comes from the score,
 * never from the sign of the delta: exercise risks improve by going DOWN.
 */
function verdictFor(gain: number, deadBand: number): 'improved' | 'declined' | 'steady' {
  if (gain >= deadBand) return 'improved';
  if (gain <= -deadBand) return 'declined';
  return 'steady';
}

export default function ScreeningHistory({ athleteId, headerAction, canReinstate = false }: {
  athleteId: string;
  /** Optional right-side header slot (e.g. the athlete's Download PDF button). */
  headerAction?: ReactNode;
  /**
   * Show the "Make current" control. Opt-in, and only passed by the medical /
   * admin view — an athlete or coach reading their own history must not be able
   * to change which screening the dashboards treat as current. The backend
   * enforces this too; this only decides whether the button is drawn.
   */
  canReinstate?: boolean;
}) {
  const [rows, setRows] = useState<ScreeningRow[] | null>(null);
  const [rel, setRel] = useState<Reliability | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    // The programme's detectable-change thresholds, fetched alongside the rows.
    // Failure is non-fatal on purpose: without them the panels fall back to
    // showing movement without naming it, which is what they did before.
    api.get<Reliability>('/screenings/reliability')
      .then(setRel)
      .catch(() => setRel(null));
    api.get<ScreeningRow[]>(`/screenings/athlete/${athleteId}`)
      .then((r) => { if (!cancelled) setRows(r); })
      .catch(() => { if (!cancelled) setRows([]); }); // non-critical surface — fail quiet
    return () => { cancelled = true; };
  }, [athleteId, reloadKey]);

  // Copy an earlier snapshot back over the athlete's current scores + muscle
  // flags. History is append-only and untouched, so this is reversible: to undo
  // it, make the row you came from current again.
  async function reinstate(r: ScreeningRow) {
    const when = fmtDate(r.assessedAt);
    const ok = window.confirm(
      [
        `Make the screening of ${when} this athlete's current one?`,
        '',
        'Their scores and muscle flags will be replaced by that report’s, and the '
        + 'risk indicator recalculated. No history is deleted — you can make another '
        + 'screening current at any time.',
      ].join('\n'),
    );
    if (!ok) return;
    setBusy(r.id); setNote(null);
    try {
      await api.post(`/screenings/${r.id}/reinstate`, {});
      setNote(`Screening of ${when} is now current.`);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not reinstate that screening.');
    } finally {
      setBusy(null);
    }
  }

  if (!rows || rows.length === 0) return null;

  const first = rows[rows.length - 1]; // oldest
  const last = rows[0]; // newest
  // The detectable-change limit per score: measured where the programme has
  // earned one, otherwise the documented fallback (2) the panels also use.
  const limitFor = (key: string) =>
    rel?.scores.find((x) => x.key === key)?.deadBand ?? rel?.fallback ?? 2;
  const changes = sincePrevious(rows as unknown as Array<Record<string, unknown>>, limitFor);

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header">
        <div>
          <h2 className="card-title" style={{ marginBottom: 0 }}>Past screenings</h2>
          <span className="card-sub">Newest first</span>
        </div>
        {headerAction}
      </div>
      {/* UAT C4 (§171): the answer to "better or worse since the previous
          screening?" in words, before any chart. The panels below compare with
          the FIRST screening, which is a different question. */}
      <p className="history-verdict" role="status">
        {changes === null ? (
          <>Only one screening so far, so there is nothing to compare yet.</>
        ) : changes.length === 0 ? (
          <>The two latest screenings have no scores to compare.</>
        ) : (
          <>
            <strong>Since the previous screening ({fmtDate(rows[1].assessedAt)}):</strong>{' '}
            {changes.map((c, i) => (
              <span key={c.key}>
                {i > 0 && ' · '}
                {c.label} {fmtNum(c.from)} → {fmtNum(c.to)},{' '}
                <span className={`history-verdict-word history-verdict-word--${c.word.replace(/ /g, '-')}`}>{c.word}</span>
              </span>
            ))}
          </>
        )}
      </p>
      {/* The athlete's own trajectory, which the table below has always held but
          never shown as a shape. A row-by-row table answers "what were the
          numbers"; the eye cannot get "is this person trending down" out of it,
          and that is the question a screening programme exists to answer.
          Every product in this category leads with this view. */}
      {rows.length >= 2 && (
        <div className="trend-strip">
          {TREND_COLS.map((c) => {
            // Oldest → newest: the table renders newest-first, a chart must not.
            const series = [...rows].reverse().map((r) => toNum(r[c.key]));
            const real = series.filter((v): v is number => v !== null);
            if (real.length < 2) return null;
            const from = real[0];
            const to = real[real.length - 1];
            const delta = +(to - from).toFixed(1);
            const gain = c.higherBetter ? delta : -delta;
            const band = rel?.scores.find((x) => x.key === c.key)?.deadBand ?? null;
            return (
              <div className="trend-cell" key={c.key}>
                <div className="trend-cell-label">{c.label}</div>
                <Sparkline points={series} higherBetter={c.higherBetter} />
                <div className="trend-cell-foot">
                  <span className="trend-cell-vals">{fmtNum(from)} → <b>{fmtNum(to)}</b></span>
                  <span
                    className="trend-cell-delta"
                    style={{ color: gain > 0 ? 'var(--risk-low)' : gain < 0 ? 'var(--risk-high)' : 'var(--text-muted)' }}
                  >
                    {delta > 0 ? '+' : ''}{delta}
                  </span>
                </div>
                {/* The verdict, and only when there is a threshold to judge it
                    against. A movement smaller than the detectable change is
                    reported as steady rather than as a small improvement,
                    because at that size the two are indistinguishable. */}
                {band !== null && (
                  <div className={`trend-cell-verdict trend-cell-verdict--${verdictFor(gain, band)}`}>
                    {verdictFor(gain, band) === 'steady'
                      ? `steady (within ±${band})`
                      : verdictFor(gain, band) === 'improved' ? 'improved' : 'declined'}
                  </div>
                )}
              </div>
            );
          })}
          {/* Verdicts arrived 2026-08-23. They were withheld while the
              detectable-change threshold was unavailable to this view — naming a
              movement from a threshold you do not have is worse than not naming
              it. It is now served by GET /screenings/reliability, the same pass
              the coach's arrows and the institution's change chart read, so the
              three cannot disagree about whether a move was real.

              Where the threshold is ASSUMED rather than measured, the note below
              says so. That distinction is the point: a reader told "improved"
              deserves to know whether the bar it cleared was earned from repeat
              screenings or is a documented default standing in for one. */}
          <p className="chart-note" style={{ gridColumn: '1 / -1', marginTop: 2 }}>
            Each panel has its own range, so compare shapes and printed values, not heights.
            Colour follows better-or-worse, so falling exercise risks are green.
            {rel && (rel.anySufficient ? (
              <>
                {' '}A change is only called real when it is bigger than the
                normal variation between two screenings of the same athlete,
                measured from athletes who have been screened more than once.
              </>
            ) : (
              <>
                {' '}“Steady” uses an <strong>assumed</strong> limit of ±{rel.fallback}:
                only {rel.scores[0]?.pairs ?? 0} athletes here have been screened twice, and{' '}
                {rel.minPairs} are needed before the real limit can be worked out. Until then,
                treat small movements as unproven rather than as progress.
              </>
            ))}
          </p>
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th style={{ textAlign: 'center' }}>Band</th>
              <th style={{ textAlign: 'right' }}>Indicator</th>
              {COLS.map((c) => (<th key={c.key} style={{ textAlign: 'right' }}>{c.label}</th>))}
              {canReinstate && <th aria-label="Actions" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const band = r.overrideBand || r.overallBand;
              return (
                <tr key={r.id}>
                  <td>
                    {fmtDate(r.assessedAt)}
                    {/* Who put this reading in the system. Already fetched and
                        typed on this row, just never shown — so "who screened
                        this athlete?" had no answer on screen. */}
                    {r.importedBy && (
                      <div className="text-muted" style={{ fontSize: 'var(--fs-xs)' }}>
                        by {r.importedBy}
                      </div>
                    )}
                    {r.overrideBand && r.overrideBy && (
                      <div className="text-muted" style={{ fontSize: 'var(--fs-xs)' }}>
                        band set by {r.overrideBy}
                      </div>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {band ? (
                      <span
                        className={BAND_BADGE[band]}
                        // The full clinical wording is the accessible name; the
                        // cell shows the compact form because the column is narrow.
                        title={r.overrideBand
                          ? `${BAND_LABEL[band]} — clinician override by ${r.overrideBy ?? 'medical'}`
                          : BAND_LABEL[band]}
                      >
                        {BAND_SHORT[band]}{r.overrideBand ? ' *' : ''}
                      </span>
                    ) : (
                      <span className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>—</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>{toNum(r.overallIndicator) ?? '—'}</td>
                  {COLS.map((c) => (
                    <td key={c.key} style={{ textAlign: 'right' }}>{toNum(r[c.key]) ?? '—'}</td>
                  ))}
                  {canReinstate && (
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={busy !== null}
                        onClick={() => reinstate(r)}
                        title={r.id === last.id
                          ? 'Restore the newest screening — use this to undo an earlier reinstatement'
                          : 'Make this screening the current one'}
                      >
                        {busy === r.id ? 'Working…' : r.id === last.id ? 'Restore newest' : 'Make current'}
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {rows.length >= 2 && (
              <tr style={{ fontWeight: 600 }}>
                <td colSpan={2}>Change since first screening</td>
                {(['overallIndicator', ...COLS.map((c) => c.key)] as Array<'overallIndicator' | ScoreKey>).map((key) => {
                  const a = toNum(first[key]);
                  const b = toNum(last[key]);
                  const d = a !== null && b !== null ? Math.round((b - a) * 100) / 100 : null;
                  // exerciseRisks: lower is better — colour improvement accordingly.
                  const good = key === 'exerciseRisks' ? d !== null && d <= 0 : d !== null && d >= 0;
                  return (
                    <td key={key} style={{ textAlign: 'right', color: d === null ? undefined : good ? 'var(--risk-low)' : 'var(--risk-high)' }}>
                      {d === null ? '—' : d >= 0 ? `+${d}` : `${d}`}
                    </td>
                  );
                })}
                {canReinstate && <td />}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {note && <div className="alert" style={{ marginTop: 12 }}>{note}</div>}
      <p className="text-muted" style={{ fontSize: 'var(--fs-sm)', marginTop: 12, marginBottom: 0 }}>
        {rows.length < 2
          ? 'Changes appear here once a newer report is uploaded.'
          : '* = clinician override. Higher is better except Ex. Risks (lower is better).'}
      </p>
    </div>
  );
}
