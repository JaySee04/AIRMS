'use client';

// Overall HoloMotion risk indicator — the cohort-normed traffic-light band
// (redesign spec §5). Green = safe · amber = needs attention · red = immediate
// assessment. Shows the 0–100 indicator, the escalation count, and any
// clinician override. Shared by the athlete, medical, and coach views.

import {
  BANDS, BAND_BADGE, BAND_BG, BAND_COLOR, BAND_GLYPH, BAND_LABEL, type Band,
} from '@/lib/bands';
import { percentileFromRank } from '@/lib/rank';
import { SMALL_COHORT } from '@/lib/shared/facts';
import type { SymmetryRow } from '@/components/dashboard/ScreeningPanel';

// Physical Fitness Subitem Score — 5 body regions × {romL,romR,stabL,stabR,sym}
// (0–100, higher better). Extracted from the HoloMotion report, stored on the
// Screening row; not duplicated onto the Athlete row (display-only, unlike the
// headline scores/risk indicators which feed cohort z-scoring).
export interface SubitemRow { romL: number | null; romR: number | null; stabL: number | null; stabR: number | null; sym: number | null; }
export type Subitems = Partial<Record<'neck' | 'shoulder' | 'torso' | 'pelvis' | 'lowerLimbs', SubitemRow>>;

/** One component's standing against the athlete's comparison group. `delta` and
 *  `z` are ORIENTED: positive always means better than the group, on every row,
 *  including the two rows whose raw scale runs the other way. */
export interface CohortDelta {
  key: string;
  label: string;
  value: number;
  mean: number;
  delta: number;
  z: number;
  lowerIsBetter?: boolean;
}

export interface ScreeningIndicator {
  /** HoloMotion's own headline number, as printed on the report. */
  totalScore?: number | null;
  overallIndicator?: number | null;
  overallBand?: 'green' | 'amber' | 'red' | null;
  escalations?: number;
  factors?: string[]; // human-readable escalation reasons (why the band is amber/red)
  reasonsAgainst?: string[]; // observations arguing against assessment
  cohortZ?: number | null;
  cohortRank?: number | null;
  cohortSize?: number | null;
  /** Whole days since the screening was taken. */
  screeningAgeDays?: number | null;
  /** Against the institution's rescreen interval — same rule as the recall email. */
  recallState?: 'current' | 'due-soon' | 'overdue' | 'never' | null;
  cohortLabel?: string | null;
  cohortDeltas?: CohortDelta[];
  effectiveBand?: 'green' | 'amber' | 'red' | null;
  overrideBand?: 'green' | 'amber' | 'red' | null;
  overrideNote?: string | null;
  overrideBy?: string | null;
  /** What a clinician DID about the escalation (§103). Distinct from the
   *  override above, which says the band is wrong. */
  responseOutcome?: string | null;
  responseBy?: string | null;
  responseAt?: string | null;
  subitems?: Subitems | null;
  /** Per-region left/right comparison, server-computed (utils/symmetry.js). */
  lateralSymmetry?: SymmetryRow[] | null;
}

// A component this far below the group is worth naming even when no escalation
// rule fired on it.
//
// This exists because the rules only look at the COMPOSITE z, the bottom-k rank
// and the exercise-risk indicators — so a single badly-below component escalates
// nothing. Nazwan's ROM is 1.45 SD under his squad and his stored escalation
// reasons are empty; Adam Kumar's symmetry is 22.3 points under his and only a
// shoulder rule is recorded. Showing "no reasons to assess" for either would be
// worse than the old opaque score, so the panel lists what the deltas plainly
// say. The BAND is untouched — reasons and escalations are different things.
const NOTABLE_Z = -1;

/**
 * How big a gap is, for a reader who does not think in standard deviations.
 *
 * The bands are the ones the system already acts on: ±0.25 is the dead band the
 * difference column colours against, and -1 is NOTABLE_Z, the point at which a
 * component is named as a reason even when no rule fired on it. So the words
 * track thresholds the software genuinely uses rather than being invented for
 * the label.
 */
function gapWord(z: number): string {
  const a = Math.abs(z);
  if (a < 0.25) return 'about the same';
  if (a < 1) return z > 0 ? 'a little better' : 'a little behind';
  if (a < 2) return z > 0 ? 'clearly better' : 'clearly behind';
  return z > 0 ? 'far better' : 'far behind';
}

/** Concerns (was "reasons to assess" — §107): the stored escalation reasons, plus any component clearly
 *  below the group that no rule happened to cover. */
function whyAssess(screening: ScreeningIndicator, audience: 'self' | 'staff' = 'staff'): string[] {
  const out = [...(screening.factors ?? [])];
  const named = out.join(' ').toLowerCase();
  for (const d of (screening.cohortDeltas ?? []).filter((x) => x.z <= NOTABLE_Z).sort((a, b) => a.z - b.z)) {
    // Skip anything the stored reasons already mention, so the column doesn't
    // say the same thing twice in different words.
    if (named.includes(d.label.toLowerCase())) continue;
    // "worse than", never "below". The deltas are oriented, so on Injury risk and
    // L/R balance a negative delta means a HIGHER raw value — saying "Injury risk
    // 4.9 below the group" for an athlete at 19 against a group mean of 14.1 states
    // the opposite of the truth.
    // The SD is dropped for the athlete for the same reason as the table cell.
    out.push(audience === 'self'
      ? `${d.label} ${Math.abs(d.delta)} worse than the group (${gapWord(d.z)})`
      : `${d.label} ${Math.abs(d.delta)} worse than the group (${d.z} SD)`);
  }
  return out;
}

// Names, colours and tints come from lib/bands.ts — the hero shows the FULL
// clinical wording, legends elsewhere show the compact form, and neither can
// drift from the other any more.
const BAND_META = Object.fromEntries(
  BANDS.map((b) => [b, {
    label: BAND_LABEL[b], color: BAND_COLOR[b], bg: BAND_BG[b], glyph: BAND_GLYPH[b],
  }]),
) as Record<Band, { label: string; color: string; bg: string; glyph: string }>;

// Hero mode reuses the .risk-hero band classes so the primary signal carries
// the same visual weight the (now removed) ACWR hero used to occupy.
const HERO_CLS = { green: 'low', amber: 'mod', red: 'high' } as const;

// The hero sentence, by WHO is reading and WHEN the screening is from.
//
// Two axes, because both were wrong in one direction each:
//
//   audience — this map used to be second-person only ("Your latest screening
//   places you…"), while the component is shared by the athlete, medical and
//   coach views. So the medical dashboard told a clinician that THEY were among
//   the athletes needing attention, and to arrange an assessment with their own
//   medical team. Nobody had reported it; it reads plausibly until you notice
//   who is holding the screen.
//
//   tense — on a dashboard the screening IS the athlete's position, so present
//   tense is a claim the system can make. In the history views it is a record of
//   one date, so the same words assert something unknown, and any instruction
//   ("before your next high-load session") is about a session already past.
//
// Written out in full rather than assembled from fragments: these are the
// sentences a person actually reads, and they have to scan as English.
const HERO_MSG = {
  self: {
    now: {
      green: 'Your latest screening is in line with, or better than, the athletes you are compared against. Keep to your current programme.',
      amber: 'Your latest screening places you below your comparison group on at least one measure. Your medical team should look at the flagged areas when convenient.',
      red: 'Your latest screening places you among the athletes most in need of attention in your comparison group. Arrange an assessment with your medical team before your next high-load session.',
    },
    past: {
      green: 'At this screening you were in line with, or better than, the athletes you were compared against.',
      amber: 'At this screening you were below your comparison group on at least one measure.',
      red: 'At this screening you were among the athletes most in need of attention in your comparison group.',
    },
  },
  staff: {
    now: {
      green: 'This athlete’s latest screening is in line with, or better than, their comparison group. No screening-led change indicated.',
      amber: 'This athlete’s latest screening places them below their comparison group on at least one measure. Review the flagged areas when convenient.',
      red: 'This athlete’s latest screening places them among those most in need of attention in their comparison group. Assess before clearing them for the next high-load session.',
    },
    past: {
      green: 'At this screening the athlete was in line with, or better than, their comparison group.',
      amber: 'At this screening the athlete was below their comparison group on at least one measure.',
      red: 'At this screening the athlete was among those most in need of attention in their comparison group.',
    },
  },
} as const;

// `hero` is accepted for call-site intent; the full-size render below IS the
// hero, so there is only ever `compact` or hero — no third variant.
//
// `historical` — set when the screening on screen was chosen by date rather than
// being the athlete's latest (the history views). It only changes wording; the
// band, indicator and factors are whatever that screening recorded.
export default function OverallRiskBadge({
  screening, compact, labelled = false, historical = false, audience = 'staff',
}: {
  screening?: ScreeningIndicator | null;
  compact?: boolean;
  // A compact badge that NAMES the band in words, with the reasons beneath.
  // For a card with no column header to explain the glyph — see the branch.
  labelled?: boolean;
  hero?: boolean;
  historical?: boolean;
  // Defaults to 'staff' to match ScreeningAlertBanner — one default across the
  // shared components, so "which is it again?" never costs a bug. The athlete
  // views pass 'self' explicitly.
  audience?: 'self' | 'staff';
}) {
  const heroLabel = historical ? 'Status at this screening' : 'Current Status';

  // No score yet (no screening, or cohort too small to score against).
  if (!screening || !screening.effectiveBand) {
    if (compact) return <span className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>Not scored yet</span>;
    return (
      <div className="risk-hero">
        <div style={{ flex: 1 }}>
          <div className="risk-hero-label">{heroLabel}</div>
          {/* "yet" is right on a dashboard and wrong on a past screening — that
              one is settled, not pending. */}
          <div className="risk-hero-level">{historical ? 'Not scored' : 'Not scored yet'}</div>
          <div className="risk-hero-msg">
            {historical
              // "Import a report" is the wrong instruction here: a screening on
              // record that scored nothing was scored against a group too small
              // at the time, and importing today cannot change that.
              ? 'This screening was not scored against a comparison group — at the time, the group was too small to norm against.'
              : audience === 'self'
                // The athlete cannot import a report, so don't tell them to.
                ? 'You have no screening on record yet, or your comparison group is still too small to score against.'
                : 'This athlete has no screening on record, or their comparison group is still too small to score against. Import a HoloMotion report to produce an overall risk indicator.'}
          </div>
        </div>
      </div>
    );
  }

  const band = screening.effectiveBand;
  const meta = BAND_META[band];
  const overridden = Boolean(screening.overrideBand);

  // Compact badge (coach squad table): band SHAPE + indicator + override mark.
  //
  // The shape is not decoration. This used to be a coloured circle, identical in
  // every band, so the row's clinical state was carried by hue alone — the one
  // encoding red/amber/green is worst at, and the one a `title` tooltip does not
  // rescue, since neither a screen reader nor a touch device surfaces it. The
  // glyph differs per band (lib/bands.ts) and the accessible name carries the
  // full wording, so the column reads correctly in greyscale, under a red-green
  // deficiency, and aloud.
  // LABELLED: the medical record's identity card (UAT 2026-11-26, DD §169).
  //
  // That card used the table form below — a glyph and the indicator — and a
  // clinician tester could not find the athlete's risk status at all: he read
  // the red "23" beside it as the status, and needed to be shown where the
  // concern was. In the coach's table the column header names what the glyph
  // means; on a card there is no header, so the glyph and number said nothing.
  // So this form writes the band in words, says what it is, and lists the
  // reasons the band was given — the stored escalation factors, which until now
  // were reachable only through a hover tooltip.
  if (compact && labelled) {
    const reasons = overridden
      ? [`Set by a clinician${screening.overrideNote ? `: ${screening.overrideNote}` : ''}`]
      : whyAssess(screening, audience);
    return (
      <div className="risk-status">
        <div className="risk-status-row">
          <span className="risk-status-caption">{historical ? 'Risk status at this screening' : 'Risk status'}</span>
          <span className={`${BAND_BADGE[band]} risk-status-chip`}>
            <span aria-hidden="true">{meta.glyph}</span> {meta.label}
            {overridden && <span aria-hidden="true"> ✎</span>}
          </span>
          {screening.overallIndicator != null && (
            // 50 is the group mean and higher is better (overallIndicator.js), so
            // a bare "34/100" beside a red band would read as "34% risk".
            <span className="risk-status-index">Score against peers {screening.overallIndicator} (group average 50)</span>
          )}
        </div>
        {band !== 'green' && reasons.length > 0 && (
          <ul className="risk-status-why" aria-label="Why this status">
            {reasons.slice(0, 3).map((r) => <li key={r}>{r}</li>)}
          </ul>
        )}
      </div>
    );
  }

  if (compact) {
    const detail = overridden
      ? `Clinician override → ${meta.label}${screening.overrideNote ? `: ${screening.overrideNote}` : ''}`
      : `${meta.label}${screening.factors?.length ? ` · ${screening.factors.join(' · ')}` : ''}`;
    return (
      <span
        title={detail}
        aria-label={`${meta.label}, indicator ${screening.overallIndicator ?? 'not scored'}`}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 'var(--fs-sm)', color: meta.color }}
      >
        <span aria-hidden="true" style={{ fontSize: 'var(--fs-2xs)', lineHeight: 1 }}>{meta.glyph}</span>
        {screening.overallIndicator ?? '—'}
        {overridden && <span aria-hidden="true" style={{ fontSize: 'var(--fs-2xs)' }}>✎</span>}
      </span>
    );
  }

  // Full hero. The "why" chips are driven off the stored escalation factors.
  const escCount = screening.escalations ?? 0;
  const hasFactors = Boolean(screening.factors?.length);
  const subject = audience === 'self' ? 'you' : 'this athlete';
  const message = overridden
    ? (historical
      // "It stays until the next screening is imported" describes a rule that has
      // already run its course on a past screening.
      ? `A member of the medical team assessed ${subject} and set this band manually.`
      : `A member of the medical team has assessed ${subject} and set the band manually. It stays until the next screening is imported.`)
    : HERO_MSG[audience][historical ? 'past' : 'now'][band];

  const deltas = screening.cohortDeltas ?? [];
  const forList = whyAssess(screening, audience);
  const againstList = screening.reasonsAgainst ?? [];
  const rank = screening.cohortRank;
  const size = screening.cohortSize;
  const who = audience === 'self' ? 'you' : 'this athlete';
  // Percentile is derived from the rank the backend already sends, so the two
  // can never disagree about where the athlete stands.
  const pct = percentileFromRank(rank, size);

  // HOW OLD IS THIS READING? The verdict above is written in the present tense,
  // so a screening taken eight months ago has to say so where the decision is
  // made — not only in the date dropdown, and not only in the monthly recall
  // email an administrator receives. Classified server-side by the same rule
  // that email uses, so the two cannot disagree.
  const age = screening.screeningAgeDays;
  const recall = screening.recallState;
  const staleNotice = (!historical && recall && recall !== 'current' && typeof age === 'number')
    ? (recall === 'overdue'
      ? `This screening is ${age} days old and a rescreen is overdue — read the verdict as the last known position, not today's.`
      : `This screening is ${age} days old and a rescreen is due soon.`)
    : null;

  // HOW MANY PEERS IS THIS COMPARED AGAINST? A standard deviation estimated from
  // a handful of athletes is unstable, so a small cohort makes the comparison
  // indicative rather than firm. Stating it is the same "say what the data can
  // support" rule the detectable-change threshold and seasonality already follow.
  // SMALL_COHORT comes from shared/facts.js — the printed report hedges on the
  // same number, and a figure hedged on one surface and stated flatly on the
  // other is exactly the drift this codebase keeps finding.
  const smallCohort = typeof size === 'number' && size > 0 && size < SMALL_COHORT;

  return (
    <>
    <div className={`risk-hero risk-hero--${HERO_CLS[band]}`}>
      <div style={{ flex: 1 }}>

        {/* HoloMotion's own printed number is the headline. It is the one value a
            clinician can check against the PDF in their hand, which the derived
            0-100 indicator never was. The indicator is still computed and still
            drives ranking, alerts and report ordering — it is just no longer the
            thing shown. */}
        <div className="risk-hero-stat">
          <div className="risk-hero-stat-val" style={{ color: meta.color }}>
            {screening.totalScore ?? '—'}
          </div>
          <div className="risk-hero-stat-label">Total Score</div>
          <div className="risk-hero-stat-sub">
            as printed by HoloMotion
            {pct != null && (
              audience === 'self'
                ? <><br /><strong>{rank} of {size}</strong> in your group (1 = lowest)</>
                : <><br /><strong>{rank} of {size}</strong> in the group (1 = lowest)</>
            )}
          </div>
        </div>
        <div className="risk-hero-label">{heroLabel}</div>
        <div className="risk-hero-level">
          {meta.label}
          {overridden && <span className="risk-escalation-badge">set by clinician</span>}
        </div>
        <div className="risk-hero-msg">{message}</div>
        {overridden && screening.overrideNote && (
          <div className="risk-factors">
            <span className="risk-factors-label">Clinician note:</span>
            <span className="risk-factor-chip">
              “{screening.overrideNote}”{screening.overrideBy ? ` — ${screening.overrideBy}` : ''}
            </span>
          </div>
        )}

        {/* The comparison behind the band. Replaces the abstract 0-100 as the
            explanation: a signed row per component says WHICH measure drove the
            verdict, which a single composite number cannot. */}
        {staleNotice && (
          <p className={`risk-hero-stale risk-hero-stale--${recall}`}>{staleNotice}</p>
        )}


        {/* Both sides of the evidence. AIRMS only ever recorded reasons to
            escalate, so a green athlete's hero asserted "fine" with nothing
            behind it and an amber one showed a lone negative with no
            counterweight. The band above stays the verdict. */}
        {escCount > 0 && !hasFactors && (
          <div className="risk-factors">
            <span className="risk-factors-label">Why:</span>
            <span className="risk-factor-chip">
              {escCount} escalation{escCount === 1 ? '' : 's'} recorded
            </span>
          </div>
        )}
      </div>
    </div>

    {/* Evidence, deliberately OUTSIDE the banded hero.
        The hero was carrying a verdict AND the whole case for it, so it
        stood ~750px tall in a saturated band colour and one of its two
        evidence blocks always ended short of the other, leaving a wedge of
        empty green that three rounds of re-layout only relocated. The band
        now wraps the verdict alone, which is what a band colour is FOR:
        stating the finding at a glance. The numbers behind it sit in an
        ordinary card, where unequal column heights read as page whitespace
        rather than as a hole in a coloured slab. */}
    <div className="risk-evidence card">
        {deltas.length > 0 && (
          <div className="cohort-profile">
            <div className="cohort-profile-head">
              {historical ? 'Against the group at that screening' : `How ${who} compare${audience === 'self' ? '' : 's'} to the comparison group`}
              {screening.cohortLabel && <span className="cohort-profile-group"> · {screening.cohortLabel}</span>}
              {typeof size === 'number' && size > 0
                && (
                  <span className="cohort-profile-group">
                    {audience === 'self' ? ` · ${size} athletes` : ` · n=${size}`}
                  </span>
                )}
            </div>
            {/* .table-wrap (gotcha 8b): at 400% zoom this table was 15px wider
                than its card and took the whole page sideways (§164). */}
            <div className="table-wrap">
            <table className="cohort-profile-table">
              <thead>
                <tr>
                  <th scope="col">Measure</th>
                  <th scope="col" className="num">Score</th>
                  <th scope="col" className="num">Group</th>
                  <th scope="col" className="num">Difference</th>
                </tr>
              </thead>
              <tbody>
                {deltas.map((d) => {
                  // A dead band, so a rounding-level wobble doesn't read as a
                  // real gap. Matches the ±0.25 SD the backend uses to decide
                  // what counts as "level with the group".
                  const tone = d.z >= 0.25 ? 'up' : d.z <= -0.25 ? 'down' : 'flat';
                  return (
                    <tr key={d.key}>
                      <th scope="row">
                        {d.label}
                        {d.lowerIsBetter && <span className="cohort-profile-hint" title="Lower raw values are better on this measure"> (lower is better)</span>}
                      </th>
                      <td className="num">{d.value}</td>
                      <td className="num muted">{d.mean}</td>
                      <td className={`num delta delta--${tone}`}>
                        {/* Signed, not an arrow glyph: the sign already carries
                            the direction, and colour only reinforces it. */}
                        {d.delta > 0 ? '+' : ''}{d.delta}
                        {/* A standard deviation is information to a clinician and
                            noise to the athlete whose body it describes. Same
                            audience switch the hero sentence already uses: staff
                            get the statistic, the athlete gets the size of the
                            gap in words. Nothing is hidden — the number above is
                            identical either way. */}
                        {audience === 'staff'
                          ? <span className="cohort-profile-sd"> ({d.z} SD)</span>
                          : <span className="cohort-profile-sd"> ({gapWord(d.z)})</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        )}
        {/* WHAT THE SCREENING FOUND, BOTH WAYS (§107, JC).
            These were "Reasons to assess" and "Reasons not to", which framed the
            panel as a decision about WHETHER to assess — and so quietly offered
            the option of not doing it. The SOP is that a flagged athlete is
            always assessed, so the two columns describe the FINDINGS the
            clinician is walking in with, not a case to be argued.

            The split itself is kept: a one-sided list reads as a prosecution,
            and §21 added the second column precisely so the reader sees what
            runs the other way before they examine the athlete. */}
        {(forList.length > 0 || againstList.length > 0) && (
          <div className="reason-cols">
            <div className="reason-col reason-col--for">
              <div className="reason-col-head">Concerns</div>
              {forList.length ? (
                <ul>{forList.map((f) => <li key={f}>{f}</li>)}</ul>
              ) : (
                <p className="reason-col-empty">No concerns flagged in this screening.</p>
              )}
            </div>
            <div className="reason-col reason-col--against">
              <div className="reason-col-head">Reassuring findings</div>
              {againstList.length ? (
                <ul>{againstList.map((f) => <li key={f}>{f}</li>)}</ul>
              ) : (
                <p className="reason-col-empty">None in this screening.</p>
              )}
            </div>
          </div>
        )}
    </div>
  </>
  );
}
