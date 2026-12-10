'use client';

// HoloMotion screening panel — the athlete's latest report, rendered around
// its thresholds rather than restated as numbers. Embedded directly in the
// athlete and medical dashboards (there is no separate screening page).
//
// Two blocks, each showing ONLY data the HoloMotion report carries:
//   1. Score gauges  — Total Score / ROM / Stability / Symmetry (0–100,
//      higher better, HoloMotion tier bands) + Exercise Risks (risk scale,
//      lower better).
//   2. Threshold strips — the eight per-region exercise-risk indicators as
//      bullet-style tracks with the OK / Watch / High zones tinted, a marker
//      at the athlete's value coloured by which zone it lands in, and the
//      athlete's sport-critical regions starred (same region map + thresholds
//      as the alert layer in lib/screeningAlerts.ts).
// The report's muscle lists AND the Physical Fitness Subitem Score (ROM /
// Stability per region) are NOT rendered here — the BodyMap card that sits
// next to this panel on both dashboards shows both, toggled between "Muscle
// Flags" and "ROM & Stability" on the same figure, so repeating either here
// would be noise.

import { useRef } from 'react';
import HoverTip, { useHoverTip } from '@/components/ui/HoverTip';
import { tierMeta } from '@/lib/holomotionTiers';
import {
  AthleteRisks, BAND_LABEL, INDICATORS, WATCH_THRESHOLD, HIGH_THRESHOLD,
  TIGHT_WATCH_THRESHOLD, TIGHT_HIGH_THRESHOLD,
  RegionThresholds, thresholdsFor, bandFor, criticalRegionsFor, riskBand,
} from '@/lib/screeningAlerts';
import { buildTrainingFocus } from '@/lib/trainingFocus';
import { splitSummaryPoints } from '@/lib/reportSummary';
import type { Subitems } from './OverallRiskBadge';
import SubitemMatrix from './SubitemMatrix';

export interface ScreeningData {
  name: string;
  sport?: string;
  age?: number;
  gender?: string;
  overallActivityScore?: number | null;
  injuryRiskIndex?: number | null;
  mobility?: number | null;
  stability?: number | null;
  symmetry?: number | null;
  risks: AthleteRisks;
  // Display-only detail (not part of z-scoring) — not stored on the Athlete
  // row, so callers pull these from the athlete's `.screening` sub-object.
  subitems?: Subitems | null;
  // Per-region lateral symmetry, computed server-side (backend
  // utils/symmetry.js) so the screen and the printed report cannot name
  // different weaker sides for the same athlete.
  lateralSymmetry?: SymmetryRow[] | null;
  // HoloMotion's own training programme, read from the report's text layer.
  // Null when the report carried none (the compact layout does not print one).
  prescription?: Prescription | null;
  // HoloMotion's own written comment on this screening, verbatim.
  //
  // THREE STATES, and they are different facts (see backend
  // utils/indicatorPayload.js): `undefined` means this payload does not carry
  // summaries at all — the roster query omits the column deliberately — while
  // `null` means the report itself carried no Summary section, which is true of
  // the compact HoloMotion layout. Only a string renders anything.
  summaryText?: string | null;
  /**
   * The API's per-report sub-object. The panel reads `prescription`,
   * `lateralSymmetry` and `summaryText` from here when they are not passed
   * flat — see the resolution block in the component for why.
   */
  screening?: {
    prescription?: Prescription | null;
    lateralSymmetry?: SymmetryRow[] | null;
    summaryText?: string | null;
    subitems?: Subitems | null;
  } | null;
}

export interface Prescription {
  note: string | null;
  days: Array<{
    day: number;
    exercises: Array<{ no: number; name: string; reps: string; sets: number; rest: number }>;
  }>;
}

export interface SymmetryRow {
  key: string;
  label: string;
  sym: number;
  status: string;
  weaker: 'Left' | 'Right' | 'Balanced';
  gap: number | null;
}

// Indicator display scale. The report prints Low 0–15 / Medium 16–55 /
// High 56–100, but AIRMS' ingested values live well under 40; clamping the
// track at 40 keeps the interesting range readable while the printed value
// stays exact.
const STRIP_MAX = 40;

// HoloMotion quality tiers for the 0–100 gauges — shared with the subitem
// table rendered beneath and the body map beside (lib/holomotionTiers.ts).
const qualityBand = tierMeta;
const QUALITY_SCALE = 'Below 60 Below Average · 60 Average · 75 Good · 85 Excellent';

// Presentation for a lower-is-better band (Exercise Risks gauge + indicators).
// BAND_META, INSTRUMENT_BANDS and riskBand live in lib/screeningAlerts.ts, with
// the thresholds and the band vocabulary they depend on.

// Ring gauge with tier tick marks so the value is read against its
// thresholds, not just as a number. `ticks` are fractions of `max`.
//
// `meaning` is what the score MEASURES, in plain words, and `scale` is how its
// bands are cut. Both reach the reader on hover, tap or keyboard focus, and the
// meaning is part of the accessible name. Added 2026-11-19: a reader new to
// HoloMotion met five numbers with nothing on screen saying what any of them
// measured — the AP1 panel's "explain your terms" comment, on the screen itself.
function ScoreGauge({ value, max, label, band, ticks, meaning, scale }: {
  value: number | null | undefined;
  max: number;
  label: string;
  band: { label: string; color: string };
  ticks: number[];
  meaning: string;
  scale: string;
}) {
  const { tip, show, showAt, hide } = useHoverTip();
  const host = useRef<HTMLDivElement>(null);
  const lines = [label, meaning, scale];
  const has = value !== undefined && value !== null;
  const pct = has ? Math.max(0, Math.min(1, (value as number) / max)) : 0;
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <div
      ref={host}
      className="gauge"
      tabIndex={0}
      onMouseEnter={(e) => show(lines, host.current, e.clientX, e.clientY)}
      onMouseMove={(e) => show(lines, host.current, e.clientX, e.clientY)}
      onMouseLeave={hide}
      onFocus={(e) => showAt(lines, host.current, e.currentTarget)}
      onBlur={hide}
    >
      <HoverTip tip={tip} />
      <svg width="92" height="92" viewBox="0 0 92 92" role="img" aria-label={`${label}: ${has ? value : 'no data'} of ${max}${has ? ` — ${band.label}` : ''}. ${meaning} ${scale}`}>
        <circle cx="46" cy="46" r={R} fill="none" stroke="var(--border, #e2e6ea)" strokeWidth="8" />
        <circle
          cx="46" cy="46" r={R} fill="none"
          stroke={has ? band.color : 'var(--border, #e2e6ea)'} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - pct)}
          transform="rotate(-90 46 46)"
        />
        {/* threshold ticks — where the tier boundaries sit on the ring */}
        {ticks.map((t) => {
          const ang = -90 + t * 360;
          const rad = (ang * Math.PI) / 180;
          const x1 = 46 + Math.cos(rad) * (R - 6);
          const y1 = 46 + Math.sin(rad) * (R - 6);
          const x2 = 46 + Math.cos(rad) * (R + 6);
          const y2 = 46 + Math.sin(rad) * (R + 6);
          return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--bg-card, #fff)" strokeWidth="2" />;
        })}
        <text x="46" y="44" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--text, #1a2533)">
          {has ? value : '—'}
        </text>
        <text x="46" y="60" textAnchor="middle" fontSize="9" fill="var(--text-muted, #6b7280)">/ {max}</text>
      </svg>
      <div className="gauge-label">{label}</div>
      <div style={{ fontSize: 'var(--fs-xs)', color: has ? band.color : 'var(--text-muted)', fontWeight: 600 }}>
        {has ? band.label : 'No data'}
      </div>
    </div>
  );
}

// One bullet-style indicator strip: tinted OK/Watch/High zones sized by THIS
// region's sport-specific thresholds, + a marker at the value coloured by the
// zone it lands in. Sport-critical regions show visibly shorter OK/Watch
// zones — the tightened standard is drawn, not just annotated.
function IndicatorStrip({ label, value, t }: { label: string; value: number; t: RegionThresholds }) {
  const band = riskBand(value, t);
  const pos = Math.max(0, Math.min(1, value / STRIP_MAX)) * 100;
  const okW = (t.watch / STRIP_MAX) * 100;
  const watchW = ((t.high - t.watch) / STRIP_MAX) * 100;
  return (
    <div
      className="screening-strip"
      role="img"
      aria-label={`${label}: ${value.toFixed(0)} — ${band.label}. Thresholds: Low up to ${t.watch}, Watch up to ${t.high}, Elevated above ${t.high}${t.tightened ? ' (tightened — critical region for this sport)' : ''}`}
      title={`${label}: ${value.toFixed(0)} — ${band.label} (Low ≤ ${t.watch} · Watch ≤ ${t.high} · Elevated > ${t.high}${t.tightened ? ' — tightened: critical region for this sport' : ''})`}
    >
      <div className="screening-strip-label">
        {label}
        {t.tightened && <span className="screening-strip-star" aria-label="sport-critical region — tightened thresholds">★</span>}
      </div>
      <div className="screening-strip-track" aria-hidden>
        <div className="screening-strip-zone screening-strip-zone--ok" style={{ width: `${okW}%` }} />
        <div className="screening-strip-zone screening-strip-zone--watch" style={{ width: `${watchW}%` }} />
        <div className="screening-strip-zone screening-strip-zone--high" style={{ width: `${100 - okW - watchW}%` }} />
        <div className={`screening-strip-marker screening-strip-marker--${band.cls}`} style={{ left: `${pos}%` }} />
      </div>
      <div className="screening-strip-value" style={{ color: band.onCard }}>
        {value.toFixed(0)}
        <span className="screening-strip-band">{band.label}</span>
      </div>
    </div>
  );
}

// `showTrainingFocus` — the corrective-exercise block is useful to the athlete
// (and coach), but redundant on the medical view (the people who actually
// prescribe rehab), so the medical dashboard turns it off.
export default function ScreeningPanel({
  athlete, showTrainingFocus = true, historical = false,
}: { athlete: ScreeningData; showTrainingFocus?: boolean; historical?: boolean }) {
  // THE FIELDS THAT LIVE ON `.screening`, RESOLVED HERE RATHER THAN AT EVERY
  // CALL SITE. This is a bug fix, and the bug was silent for weeks.
  //
  // The API puts the per-report detail on a `screening` sub-object and leaves
  // the flat athlete row alone (see backend utils/indicatorPayload.js). The
  // four pages that render this panel each lifted `subitems` across by hand —
  // and only `subitems`. So `prescription` and `lateralSymmetry` arrived
  // `undefined` on every page, and the two cards below them had NEVER rendered
  // anywhere, despite both being built, documented as shipped on 2026-08-23,
  // and unit-tested. The components were correct; nothing gave them data.
  //
  // Discovered 2026-09-09 while adding `summaryText`, whose card did not appear
  // in a browser check even though the payload carried it and every test passed.
  //
  // Resolving inside the component means a field added to the payload cannot go
  // dark again by somebody forgetting one of four call sites. An explicit
  // top-level value still wins, so a caller that deliberately narrows the object
  // (the coach page does) keeps working unchanged.
  // `subitems` IS resolved here as of §151. It deliberately was not before,
  // because this panel did not read it — the four call sites lifted it across
  // for BodyMap's sake, which is exactly how the §70.4 pattern misled: the one
  // field being hand-lifted was the one field this panel ignored, so the lift
  // looked like it was doing work it was not. Now that the subitem table is
  // drawn here, it goes through the same resolution as every other field, so
  // the card cannot go dark on a page whose author forgot to lift it.
  const subitemsResolved = athlete.subitems ?? athlete.screening?.subitems ?? null;
  const prescription = athlete.prescription ?? athlete.screening?.prescription ?? null;
  const lateralSymmetry = athlete.lateralSymmetry ?? athlete.screening?.lateralSymmetry ?? null;
  const summaryText = athlete.summaryText ?? athlete.screening?.summaryText ?? null;

  const scores = [athlete.overallActivityScore, athlete.injuryRiskIndex, athlete.mobility, athlete.stability, athlete.symmetry];
  const hasReport = scores.some((v) => v !== undefined && v !== null);
  const criticalSet = new Set(criticalRegionsFor(athlete.sport));

  if (!hasReport) {
    return (
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ marginBottom: 0 }}>HoloMotion Screening</h2>
          </div>
        </div>
        <div className="empty-state">
          No HoloMotion screening has been ingested for this athlete yet. Reports are imported on the Data Uploading page.
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Headline gauges — value read against HoloMotion's own tier boundaries */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ marginBottom: 0 }}>HoloMotion Screening</h2>
            <span className="card-sub">
              Marks at 60, 75 and 85 divide each dial into its bands
              {athlete.age ? ` · age ${athlete.age}` : ''}{athlete.gender ? ` · ${athlete.gender}` : ''}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', justifyContent: 'space-around' }}>
          <ScoreGauge value={athlete.overallActivityScore} max={100} label="Total Score" band={qualityBand(athlete.overallActivityScore ?? 0)} ticks={[0.6, 0.75, 0.85]}
            meaning="Overall movement quality: the average of the 25 subitem scores below. Higher is better."
            scale={QUALITY_SCALE} />
          <ScoreGauge value={athlete.mobility} max={100} label="ROM (range of motion)" band={qualityBand(athlete.mobility ?? 0)} ticks={[0.6, 0.75, 0.85]}
            meaning="How far the joints move through their normal range. Higher is better."
            scale={QUALITY_SCALE} />
          <ScoreGauge value={athlete.stability} max={100} label="Stability" band={qualityBand(athlete.stability ?? 0)} ticks={[0.6, 0.75, 0.85]}
            meaning="How steadily the body holds and controls a position. Higher is better."
            scale={QUALITY_SCALE} />
          <ScoreGauge value={athlete.symmetry} max={100} label="Symmetry" band={qualityBand(athlete.symmetry ?? 0)} ticks={[0.6, 0.75, 0.85]}
            meaning="How evenly the body moves, left against right. Higher is better."
            scale={QUALITY_SCALE} />
          <ScoreGauge value={athlete.injuryRiskIndex} max={STRIP_MAX} label="Exercise Risks" band={riskBand(athlete.injuryRiskIndex ?? 0)} ticks={[WATCH_THRESHOLD / STRIP_MAX, HIGH_THRESHOLD / STRIP_MAX]}
            meaning="HoloMotion's injury-risk reading for this screening. Lower is better."
            scale={`Low up to ${WATCH_THRESHOLD} · Watch up to ${HIGH_THRESHOLD} · Elevated above ${HIGH_THRESHOLD}`} />
        </div>
      </div>

      {/* Physical Fitness Subitem Score — the instrument's own 25-cell table,
          in its own row order, between the gauges and the risk indicators
          exactly as HoloMotion lays its app out (§151). The body map beside
          this paints the WORSE of left and right, so it is the one surface
          that can show the L/R split the asymmetry reading depends on. */}
      {subitemsResolved && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <div>
              <h2 className="card-title" style={{ marginBottom: 0 }}>Scores by body part</h2>
              <span className="card-sub">
                HoloMotion&apos;s Physical Fitness Subitem Score · 0–100 quality scores · higher is better · left and right shown apart
              </span>
            </div>
          </div>
          <SubitemMatrix subitems={subitemsResolved} />
        </div>
      )}

      {/* Indicator threshold strips — the athlete's problems, placed on
          their SPORT'S thresholds. Same eight tests for everyone; the zones
          each test is judged against depend on the sport. */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ marginBottom: 0 }}>Risk indicators for this sport</h2>
            <span className="card-sub">
              Marker shows the indicator on its risk zones · lower is better
              {criticalSet.size > 0 && athlete.sport
                ? <> · thresholds personalised for {athlete.sport}</>
                : null}
            </span>
          </div>
        </div>
        <div className="screening-strips">
          {INDICATORS.map((ind) => (
            <IndicatorStrip
              key={ind.key}
              label={ind.label}
              value={Math.max(0, Number(athlete.risks[ind.key] ?? 0))}
              t={thresholdsFor(athlete.sport, ind.region)}
            />
          ))}
        </div>
        <div className="screening-strip-legend">
          <span><span className="legend-swatch legend-swatch--ok" /> {BAND_LABEL.ok}</span>
          <span><span className="legend-swatch legend-swatch--watch" /> {BAND_LABEL.watch}</span>
          <span><span className="legend-swatch legend-swatch--high" /> {BAND_LABEL.high}</span>
          <span>Low up to {WATCH_THRESHOLD} · Watch up to {HIGH_THRESHOLD} · Elevated above {HIGH_THRESHOLD}</span>
          <span>★ a key area for this sport, so the limits are stricter: {TIGHT_WATCH_THRESHOLD} and {TIGHT_HIGH_THRESHOLD}</span>
          <span className="text-muted">
            HoloMotion&apos;s own report says Low (0–15) or Medium (16–55); SPIRiT splits Medium into Watch and Elevated
          </span>
        </div>
      </div>

      {/* Physical Fitness Subitem Score — 5-region ROM/Stability/Symmetry
          breakdown. No longer a standalone card here: it's shown by the
          "Muscle Assessment Map" BodyMap elsewhere on this page, toggled
          between "Muscle Flags" and "ROM & Stability" — same figure, same
          data, one fewer place for the two to drift apart. */}

      {/* Training focus — AIRMS' counterpart of the report's closing Training
          Prescription: corrective exercises for the regions that breached
          their sport thresholds, worst first. */}
      {/* The instrument's own written verdict. FIRST of the three reproduced
          blocks, because on the report it is page 1 and it frames the rest. */}
      {summaryText && <ReportSummary text={summaryText} historical={historical} />}
      {prescription && <TrainingPrescription prescription={prescription} />}
      {lateralSymmetry && lateralSymmetry.length > 0 && (
        <LateralSymmetry rows={lateralSymmetry} />
      )}
      {showTrainingFocus && <TrainingFocus athlete={athlete} historical={historical} />}
    </>
  );
}

// In the history views this is a RECORD of what the screening indicated, not a
// programme to follow: the corrective work is derived from readings that have
// since been superseded. So the heading, the empty state and the footnote all
// stop instructing, rather than the block being hidden — "what did that screening
// say to work on" is a fair question to ask of history.
// Lateral Symmetry — which side is weaker, and by how much.
//
// This existed ONLY in the printed report until 2026-08-23. A clinician looking
// at an athlete on screen could see a symmetry SCORE on the gauges and a
// worse-side colour on the body map, but nothing that named a side — so the one
// line in a screening that says which limb to train was reachable only by
// downloading a PDF.
//
// The rows come from the server (backend utils/symmetry.js), the same function
// that draws the report's table, because two implementations of "which side is
// weaker" would eventually name different sides for one athlete.
//
// Regions with no symmetry score are omitted rather than shown blank: an
// unmeasured region is not a finding of symmetry.
// HoloMotion's Training Prescription, reproduced.
//
// This is the one card on the dashboard that tells anybody what to DO, and it
// is deliberately NOT AIRMS's advice. The "Training Focus" card below is a
// region-frequency heuristic this project wrote, and is careful to speak about
// load rather than treatment; this is the programme the institution's own
// instrument issued off the same screening. The heading says whose it is, and
// the instrument's own caveat about how long it stands is reproduced verbatim
// rather than paraphrased — restating somebody else's clinical hedge in our own
// words would make it ours.
// HoloMotion's Summary section, reproduced verbatim.
//
// This was dark data until 2026-09-09. The instrument writes a short numbered
// comment on every athlete it screens; AIRMS extracted it, the ground-truth
// script asserted it was read, the database stored it — and the ONLY way to
// read it was to download the individual PDF. That is the same fault the
// Lateral Symmetry card above was built to fix, and it contradicts the stated
// mission directly: turn these reports into something each role can act on
// "without any of them needing to read a PDF".
//
// NOT PARAPHRASED, NOT SUMMARISED, NOT RE-ORDERED. The heading says whose
// words these are, exactly as the Training Prescription card does, because a
// clinical judgement rendered in AIRMS's voice becomes AIRMS's judgement. The
// numbered points are split back out only when the split provably loses
// nothing (lib/reportSummary.ts); otherwise the original string is shown whole.
//
// DISCLOSURE: this adds no reach. Every role that can see this panel — athlete
// (own record), coach (own sport), medical, admin — can already download the
// individual report, which has printed this same text since the report existed.
// What changes is that reading it no longer requires opening a PDF.
function ReportSummary({ text, historical }: { text: string; historical?: boolean }) {
  const points = splitSummaryPoints(text);
  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header">
        <h3 className="card-title">Report summary</h3>
      </div>
      <p className="card-sub" style={{ marginTop: 0 }}>
        HoloMotion&rsquo;s own comment on this screening, reproduced word for word
        {historical ? ' — from the assessment shown, not the latest one' : ''}.
      </p>
      {points.length > 0 ? (
        <ol className="report-summary-points">
          {points.map((p) => (
            <li key={p.marker}>{p.text}</li>
          ))}
        </ol>
      ) : (
        // The split declined, so the text is shown exactly as stored. This is
        // the safe branch, not the broken one.
        <p className="report-summary-prose">{text}</p>
      )}
    </div>
  );
}

function TrainingPrescription({ prescription }: { prescription: Prescription }) {
  const total = prescription.days.reduce((n, d) => n + d.exercises.length, 0);
  if (!total) return null;
  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header">
        <div>
          <h2 className="card-title" style={{ marginBottom: 0 }}>Exercise plan</h2>
          <span className="card-sub">
            HoloMotion&apos;s Training Prescription · {prescription.days.length} days, {total} exercises
          </span>
        </div>
      </div>
      {prescription.note && (
        <p className="card-sub" style={{ marginTop: 0 }}>{prescription.note}.</p>
      )}
      <div className="prescription-days">
        {prescription.days.map((d) => (
          <div className="prescription-day" key={d.day}>
            <div className="prescription-day-head">Day {d.day}</div>
            <ul className="prescription-list">
              {d.exercises.map((e) => (
                <li key={e.no}>
                  <span className="prescription-ex">{e.name}</span>
                  <span className="prescription-dose">
                    {e.reps} × {e.sets} · {e.rest}s rest
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function LateralSymmetry({ rows }: { rows: SymmetryRow[] }) {
  if (!rows.length) return null;
  const notable = rows.filter((r) => r.weaker !== 'Balanced');
  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header">
        <div>
          <h2 className="card-title" style={{ marginBottom: 0 }}>Left vs right</h2>
          <span className="card-sub">
            {notable.length
              ? `${notable.length} of ${rows.length} regions favour one side`
              : 'Left and right are level across every measured region'}
          </span>
        </div>
      </div>
      {/* .table-wrap (gotcha 8b): 15px wider than its card at 400% zoom (§164),
          on all three dashboards that draw this panel. */}
      <div className="table-wrap">
      <table className="cohort-profile-table">
        <thead>
          <tr>
            <th scope="col">Region</th>
            <th scope="col" className="num">Symmetry</th>
            <th scope="col">Status</th>
            <th scope="col">Weaker side</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td><strong>{r.label}</strong></td>
              <td className="num">{r.sym}</td>
              {/* --risk-moderate-ink, not --risk-moderate: this is TEXT on a card,
                  where the brand amber measures 2.56:1 (§120). */}
              <td style={{ color: r.sym >= 75 ? 'inherit' : 'var(--risk-moderate-ink)' }}>{r.status}</td>
              <td>
                {r.weaker === 'Balanced'
                  ? <span className="text-muted">Balanced</span>
                  : <strong>{r.weaker} weaker by {r.gap}</strong>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className="card-sub" style={{ marginTop: 10 }}>
        Symmetry is scored 0&ndash;100 (higher is better). It can be low even when left and right are level, because it also counts imbalance that is not between the two sides.
      </p>
    </div>
  );
}

function TrainingFocus({ athlete, historical = false }: { athlete: ScreeningData; historical?: boolean }) {
  const focus = buildTrainingFocus(athlete.risks, athlete.sport);
  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header">
        <div>
          <h2 className="card-title" style={{ marginBottom: 0 }}>
            {historical ? 'Training Focus at This Screening' : 'Training Focus'}
          </h2>
          <span className="card-sub">
            {historical
              ? 'Corrective work indicated by the regions out of range at this screening'
              : 'Corrective work for out-of-range regions'}
          </span>
        </div>
      </div>
      {focus.length === 0 ? (
        <div className="empty-state">
          {historical
            ? 'All indicators were within their sport thresholds at this screening.'
            : 'All indicators are within their sport thresholds — maintain the current programme and reassess at the next screening.'}
        </div>
      ) : (
        <>
          <div className="focus-grid">
            {focus.map((f) => (
              <div key={f.region} className={`focus-block focus-block--${f.band}`}>
                <div className="focus-block-head">
                  <span className="focus-block-region">
                    {f.label}{f.critical && <span className="screening-strip-star" aria-label="sport-critical region"> ★</span>}
                  </span>
                  <span className={f.band === 'high' ? 'badge-high' : 'badge-moderate'}>
                    {BAND_LABEL[f.band]} · {f.value.toFixed(0)}
                  </span>
                </div>
                <ul className="focus-exercises">
                  {f.exercises.map((e) => (
                    <li key={e.name}>
                      <span className="focus-exercise-name">{e.name}</span>
                      <span className="focus-exercise-dose">{e.dose}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="text-muted" style={{ fontSize: 'var(--fs-xs)', marginTop: 12, marginBottom: 0 }}>
            {historical
              ? 'From the screening selected above, not current guidance.'
              : 'Informational — confirm with medical staff before changing training.'}
          </p>
        </>
      )}
    </div>
  );
}
