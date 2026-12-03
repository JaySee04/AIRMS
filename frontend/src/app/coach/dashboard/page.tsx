'use client';

// Coach · Squad Readiness (first-class 4th role, FYP II). Read-only view of the
// athletes in the coach's ONE assigned sport, bucketed into Full-Go /
// Observation / Restricted straight from each athlete's cohort-normed
// HoloMotion band — the same indicator the athlete and medical views report, so
// all three roles quote one number. Readiness was previously derived from the
// composite training-load model (lib/risk.ts); that was removed from the
// dashboards on 2026-07-16 (see docs/fyp/ACWR_REBUILD.md). The backend
// (routes/coach.js) supplies each athlete's profile + flags + active injuries +
// indicator + events. Selecting an athlete opens a read-only detail view (the
// same screening surfaces medical sees, minus the clinical affordances).

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import DashboardLayout from '@/components/layout/DashboardLayout';
import SectionHeading from '@/components/layout/SectionHeading';
import CardHead from '@/components/layout/CardHead';
import InfoTip from '@/components/ui/InfoTip';
import { api } from '@/lib/api';
import { useUrlParam } from '@/lib/useUrlParam';
import BackBar from '@/components/layout/BackBar';
import { MuscleEntry } from '@/lib/risk';
import { computeBodyPartAlerts, AthleteRisks, BodyRegion, RADAR_LABELS, highThresholdsFor, riskRadarSeries } from '@/lib/screeningAlerts';
import { getInitials } from '@/lib/name';
import { narrowBySearch } from '@/lib/athleteSearch';
import JumpLink from '@/components/ui/JumpLink';
import { readinessBreakdown, bandFor, type ReadinessBand } from '@/lib/readiness';
import { squadFlags as squadFlagsOf, squadSubitems as squadSubitemsOf } from '@/lib/squadFigure';
// The RISK band vocabulary, kept apart from this file's READINESS bands below
// (Full-Go / Observation / Restricted), which are a different thing wearing the
// same three colours.
import {
  BANDS as RISK_BANDS, BAND_COLOR as BAND_RISK_COLOR, BAND_GLYPH, BAND_SHORT,
  type Band as RiskBand,
} from '@/lib/bands';
import OverallRiskBadge, { ScreeningIndicator } from '@/components/dashboard/OverallRiskBadge';
import ScreeningAlertBanner from '@/components/dashboard/ScreeningAlertBanner';
import ScreeningHistory from '@/components/dashboard/ScreeningHistory';
import ScreeningPanel from '@/components/dashboard/ScreeningPanel';
import ScreeningDatePicker, { FullScreening } from '@/components/dashboard/ScreeningDatePicker';

// Heavy client-only visuals — split out so the roster shell paints first.
const BodyMap = dynamic(() => import('@/components/dashboard/BodyMap'), { ssr: false, loading: () => <div style={{ minHeight: 300 }} /> });
const RiskRadar = dynamic(() => import('@/components/dashboard/RiskRadar'), { ssr: false, loading: () => <div style={{ height: 300 }} /> });

// The recall states that put an athlete on the "Due for screening" list (§170),
// in the order a coach chases them: a first assessment before a call-back.
const DUE = {
  never: { rank: 0, label: 'Never screened', badge: 'badge-neutral' },
  overdue: { rank: 1, label: 'Overdue', badge: 'badge-high' },
  'due-soon': { rank: 2, label: 'Due soon', badge: 'badge-moderate' },
} as const;

interface ReadinessRow {
  athleteId: string;
  name: string;
  sport: string;
  program?: string;
  gender?: string | null;
  age?: number | null;
  disciplines: string[];
  overallActivityScore?: number;
  injuryRiskIndex?: number;
  mobility?: number;
  stability?: number;
  symmetry?: number;
  risks: AthleteRisks;
  myodynamia: MuscleEntry[];
  tension: MuscleEntry[];
  screening?: (ScreeningIndicator & { prevIndicator?: number | null; prevAssessedAt?: string | null }) | null;
  // The clinician's declaration (§124). The ONE signal here that is a human
  // judgement about whether this athlete can train, as opposed to a cohort
  // comparison. The note behind it stays with medical (§43).
  isInjured?: boolean;
}

interface ReadinessResponse {
  sport: string | null;
  athletes: ReadinessRow[];
  // The threshold above which a move between screenings counts as real, derived
  // by the backend over the whole roster (routes/coach.js). Optional so an older
  // payload still renders; DEFAULT_DEAD_BAND below is the documented fallback.
  deadBand?: number;
  deadBandDerived?: boolean;
  // The squad as one body (§124). Aggregated SERVER-side through the same two
  // utils the admin analytics page uses, so the coach's squad figure and the
  // institution's cannot report different hotspots for the same sport — and so
  // the sport cannot be passed as a query parameter by a sport-scoped role.
  squad?: {
    topMyodynamia: Array<{ muscle: string; count: number }>;
    topTension: Array<{ muscle: string; count: number }>;
    subitems: { n: number; matrix: Array<{ key: string; label: string; cells: Array<{ key: string; value: number | null }> }> } | null;
    screened: number;
  };
}

// Only used when the payload carries no dead band at all. It matches
// utils/reliability.js's FALLBACK_DEAD_BAND, which is what the server sends
// while the repeat screenings are too few to earn a real one.
const DEFAULT_DEAD_BAND = 2;

// Band vocabulary, the green/amber/red mapping and the readiness arithmetic all
// live in lib/readiness.ts, where they are tested. Keeping a second copy here is
// how the 88% denominator bug survived unnoticed in the first place.
type Band = ReadinessBand;

const BAND_META: Record<Band, { label: string; badge: string; color: string }> = {
  full: { label: 'Nothing flagged', badge: 'badge-low', color: 'var(--risk-low)' },
  observation: { label: 'Work with care', badge: 'badge-moderate', color: 'var(--risk-moderate-ink)' },
  restricted: { label: 'Hold back', badge: 'badge-high', color: 'var(--risk-high)' },
};

// Display name per body region for the coaching-suggestion card (the alert
// layer groups the 8 indicators into these regions; see screeningAlerts.ts).
const REGION_LABEL: Record<BodyRegion, string> = {
  Neck: 'Neck', Shoulder: 'Shoulder', Spine: 'Spine (scoliosis)',
  'Lumbar/Pelvis': 'Lumbar / pelvis', Joint: 'Joint pain', Knee: 'Knee', Ankle: 'Ankle',
};

// The training-load adjustment to make when a region is the squad's shared weak
// spot. Deliberately programme-side levers (volume, movement prep, conditioning)
// — the coach is read-only on the clinical side, so these are load decisions
// within their remit, NOT treatment. The card says as much. Region→movement
// rationale mirrors the sport-critical mapping in screeningAlerts.ts.
const REGION_ADJUSTMENT: Record<BodyRegion, string> = {
  Knee: 'Trim plyometric and hard-landing volume this microcycle; add posterior-chain and single-leg stability work (Nordic curls, step-downs) and check landing mechanics.',
  Ankle: 'Ease change-of-direction and high-impact volume; add balance / proprioception drills and calf-complex loading; review footwear and taping.',
  Shoulder: 'Pull back overhead and throwing volume; add rotator-cuff and scapular-control work; screen overhead mobility before loading.',
  Neck: 'Break up sustained end-range neck positions; add neck / upper-trap conditioning and posture resets between efforts.',
  Spine: 'Balance left/right loading; add anti-rotation core and thoracic mobility; hold off on heavy asymmetric lifting until reviewed.',
  'Lumbar/Pelvis': 'Cut heavy axial-loading and end-range flexion volume; add hip / core stability and hinge-pattern strength.',
  Joint: 'Watch overall training density; swap in low-impact conditioning and keep an eye on session RPE.',
};

// Map the cohort-normed HoloMotion band onto a coaching readiness band.
// Change in the overall indicator since the athlete's previous screening (higher
// indicator = better). null when there's no prior screening to compare against.
function trendDelta(row: ReadinessRow): number | null {
  const s = row.screening;
  if (!s || s.overallIndicator == null || s.prevIndicator == null) return null;
  return Number(s.overallIndicator) - Number(s.prevIndicator);
}

export default function CoachDashboard() {
  const [data, setData] = useState<ReadinessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dlBusy, setDlBusy] = useState(false);
  const [dlError, setDlError] = useState<string | null>(null);

  // Roster filters (sport is fixed to the coach's one sport, so it isn't a filter).
  const [filterProgramme, setFilterProgramme] = useState('');
  const [filterGender, setFilterGender] = useState('');
  const [filterDiscipline, setFilterDiscipline] = useState('');
  // Finds a person in the table; it does not define the squad, so the counts
  // above it ignore it (the medical rail's rule, §169).
  const [rosterQuery, setRosterQuery] = useState('');

  // Selected athlete → read-only detail view. `picked` is a PAST screening the
  // coach chose to view (null = the athlete's latest/live data).
  //
  // In the ADDRESS since §163, for the reasons §161 gave the medical record:
  // opening an athlete pushed no history entry, so the browser's back button
  // left the page — measured, a full reload back onto the squad — and the open
  // athlete could not be bookmarked or reloaded.
  const [selectedId, setSelectedId] = useUrlParam('athlete');
  const [picked, setPicked] = useState<FullScreening | null>(null);

  async function downloadTeamReport() {
    if (!data?.sport) return;
    setDlBusy(true); setDlError(null);
    try {
      await api.downloadGet(`/screening-reports/team.pdf?sport=${encodeURIComponent(data.sport)}`, `SPIRiT-team-${data.sport}.pdf`);
    } catch (e) {
      setDlError(e instanceof Error ? e.message : 'Download failed');
    } finally {
      setDlBusy(false);
    }
  }

  // Individual screening PDF — the same report medical/admin pull; the backend
  // scopes coaches to athletes in their assigned sport.
  async function downloadIndividualReport(athleteId: string) {
    setDlBusy(true); setDlError(null);
    try {
      await api.downloadGet(`/screening-reports/individual/${athleteId}.pdf`, `SPIRiT-${athleteId}.pdf`);
    } catch (e) {
      setDlError(e instanceof Error ? e.message : 'Download failed');
    } finally {
      setDlBusy(false);
    }
  }

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get<ReadinessResponse>('/coach/readiness');
        setData(res);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load squad readiness');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Opening (or leaving) an athlete's detail is a client-side view swap, not a
  // route change, so the browser keeps the roster's scroll position. Jump to the
  // top so the detail opens at the athlete's header instead of mid-page.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    setPicked(null); // reset to the latest screening when switching athletes
  }, [selectedId]);

  const programmes = useMemo(() => {
    const set = new Set<string>();
    (data?.athletes ?? []).forEach((a) => { if (a.program) set.add(a.program); });
    return Array.from(set).sort();
  }, [data]);

  // Events actually on record for this squad (data-driven, so any admin-added
  // event is filterable). Empty → the event filter/column are hidden.
  const disciplineOptions = useMemo(() => {
    const set = new Set<string>();
    (data?.athletes ?? []).forEach((a) => (a.disciplines ?? []).forEach((d) => set.add(d)));
    return Array.from(set).sort();
  }, [data]);
  const squadHasEvents = disciplineOptions.length > 0;

  // Apply filters, then classify + sort worst-first. Unscored athletes sort last.
  const classified = useMemo(() => {
    if (!data) return [];
    const ORDER: Record<Band, number> = { restricted: 0, observation: 1, full: 2 };
    return data.athletes
      .filter((a) => {
        if (filterProgramme && a.program !== filterProgramme) return false;
        if (filterGender && a.gender !== filterGender) return false;
        if (filterDiscipline && !(a.disciplines ?? []).includes(filterDiscipline)) return false;
        return true;
      })
      .map((a) => {
        const screening = computeBodyPartAlerts(a.risks, a.sport);
        const worst = screening.criticalAlerts[0] ?? screening.alerts[0] ?? null;
        return { row: a, band: bandFor(a.screening?.effectiveBand), screening, worst };
      })
      .sort((x, y) => {
        const ox = x.band ? ORDER[x.band] : 3;
        const oy = y.band ? ORDER[y.band] : 3;
        return ox - oy || (x.row.screening?.overallIndicator ?? 101) - (y.row.screening?.overallIndicator ?? 101);
      });
  }, [data, filterProgramme, filterGender, filterDiscipline]);

  // One breakdown, from lib/readiness — counts, the screened denominator and the
  // per-band shares, all tested there against the seeded squad this dashboard
  // actually shows.
  const breakdown = useMemo(
    () => readinessBreakdown(classified.map((x) => x.band)),
    [classified],
  );
  const counts = breakdown.counts;
  const coverage = { scored: breakdown.scored, total: breakdown.total };

  // Whose reading is out of date.
  //
  // AIRMS already emails each coach a monthly list of the athletes in their
  // sport who are overdue or have never been screened — and the dashboard they
  // open showed no trace of it, while rendering every readiness band in the
  // present tense over screenings that may be months old. The data was on this
  // payload the whole time (toIndicator ships recallState and
  // screeningAgeDays); it was simply never drawn. Same argument §33b used to
  // put staleness on the athlete's hero, applied to the reader who acts on it.
  //
  // WHO IS DUE, BY NAME (UAT K4, TSH, §170). Asked "which athletes have not
  // been screened yet, or are due for a new screening — how many?", the coach
  // could not find it: the counts sat in a grey footnote and a card subtitle,
  // and the names only as a tag inside a table that scrolls sideways on a
  // phone. ONE list, and the counts are taken from it, so the "Due for
  // screening" card and the breakdown's subtitle cannot disagree.
  // `never` covers both the recall state the backend assigns and an athlete
  // with no screening row at all — for a coach chasing people in, those are the
  // same errand.
  const dueForScreening = useMemo(() => classified
    .flatMap(({ row }) => {
      const due = DUE[(row.screening ? row.screening.recallState : 'never') as keyof typeof DUE];
      return due ? [{ row, due }] : [];
    })
    .sort((a, b) => a.due.rank - b.due.rank || a.row.name.localeCompare(b.row.name)), [classified]);
  const recall = useMemo(() => {
    const n = (state: (typeof DUE)[keyof typeof DUE]) => dueForScreening.filter((x) => x.due === state).length;
    return { never: n(DUE.never), overdue: n(DUE.overdue), dueSoon: n(DUE['due-soon']) };
  }, [dueForScreening]);

  // The noise floor the arrows judge against. Comes from the server so this view
  // and the institution's change chart cannot disagree about whether a move is
  // real — it was a literal 2 here, which matched the backend only because
  // reliability declines on thin data and falls back to exactly 2.
  const deadBand = data?.deadBand ?? DEFAULT_DEAD_BAND;

  // Squad momentum — change vs each athlete's previous screening.
  const momentum = useMemo(() => {
    const m = { improving: 0, declining: 0, steady: 0 };
    classified.forEach(({ row }) => {
      const d = trendDelta(row);
      if (d === null) return;
      if (d >= deadBand) m.improving++;
      else if (d <= -deadBand) m.declining++;
      else m.steady++;
    });
    return m;
  }, [classified, deadBand]);

  // Squad screening coverage that the suggestion speaks to (athletes with actual
  // screening data — the "of N" denominator below).
  const screenedForAlerts = useMemo(
    () => classified.filter((x) => x.screening.hasData).length,
    [classified],
  );

  // Smart coaching suggestion — the squad's top shared weak spots turned into a
  // "here's the main issue, here's the adjustment" alert. Aggregates each
  // athlete's region alerts by BODY REGION (so it maps onto a training
  // adjustment) and ranks by how many athletes are elevated there, breaking
  // ties toward sport-critical regions. Each region has one shown indicator, so
  // the elevated/watch athlete sets are disjoint and sum to "athletes flagged".
  const squadConcerns = useMemo(() => {
    type Affected = { athleteId: string; name: string; band: 'high' | 'watch' };
    const map = new Map<BodyRegion, { region: BodyRegion; critical: boolean; who: Map<string, Affected> }>();
    classified.forEach(({ row, screening }) => {
      if (!screening.hasData) return;
      screening.alerts.forEach((a) => {
        const e = map.get(a.region) ?? { region: a.region, critical: false, who: new Map<string, Affected>() };
        // One shown indicator per region, so an athlete lands here once; keep
        // their worst band if the data ever double-counts.
        const band: 'high' | 'watch' = a.band === 'high' ? 'high' : 'watch';
        const prev = e.who.get(row.athleteId);
        if (!prev || (band === 'high' && prev.band !== 'high')) e.who.set(row.athleteId, { athleteId: row.athleteId, name: row.name, band });
        if (a.critical) e.critical = true;
        map.set(a.region, e);
      });
    });
    return [...map.values()]
      .map((e) => {
        // Elevated athletes first, then on-watch, each alphabetical — the order
        // the coach should work down. Counts derive from the same list.
        const athletes = [...e.who.values()].sort((a, b) =>
          (a.band === 'high' ? 0 : 1) - (b.band === 'high' ? 0 : 1) || a.name.localeCompare(b.name));
        const high = athletes.filter((a) => a.band === 'high').length;
        return { region: e.region, critical: e.critical, athletes, high, watch: athletes.length - high };
      })
      .filter((e) => e.athletes.length > 0)
      .sort((a, b) => (b.high - a.high) || (Number(b.critical) - Number(a.critical)) || (b.watch - a.watch))
      .slice(0, 3);
  }, [classified]);

  // Muscle hotspots — most-flagged muscles across the squad, counted by athlete.
  const muscleHotspots = useMemo(() => {
    const map = new Map<string, { muscle: string; kind: 'weak' | 'tight'; athletes: Set<string> }>();
    const add = (muscle: string, kind: 'weak' | 'tight', aid: string) => {
      const key = `${muscle}|${kind}`;
      const e = map.get(key) ?? { muscle, kind, athletes: new Set<string>() };
      e.athletes.add(aid);
      map.set(key, e);
    };
    classified.forEach(({ row }) => {
      (row.myodynamia ?? []).forEach((m) => add(m.muscle, 'weak', row.athleteId));
      (row.tension ?? []).forEach((m) => add(m.muscle, 'tight', row.athleteId));
    });
    return [...map.values()]
      .map((e) => ({ muscle: e.muscle, kind: e.kind, count: e.athletes.size }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [classified]);

  // Readiness broken down by event (an athlete counts in each of their events).
  const readinessByEvent = useMemo(() => {
    const map = new Map<string, { discipline: string; full: number; observation: number; restricted: number; unscored: number }>();
    classified.forEach(({ row, band }) => {
      (row.disciplines ?? []).forEach((d) => {
        const e = map.get(d) ?? { discipline: d, full: 0, observation: 0, restricted: 0, unscored: 0 };
        if (band) e[band] += 1; else e.unscored += 1;
        map.set(d, e);
      });
    });
    return [...map.values()].sort((a, b) => a.discipline.localeCompare(b.discipline));
  }, [classified]);

  // Athletes to flag to the medical team — those in the Restricted band.
  const attention = useMemo(
    () => classified
      .filter(({ band }) => band === 'restricted')
      .map(({ row, band, worst }) => {
        const factor = (row.screening?.factors ?? []).find((f) => f.includes('over threshold'));
        const reason = factor ?? (worst ? `${worst.label} ${worst.value.toFixed(0)}` : null);
        return { row, band, reason };
      }),
    [classified],
  );

  const tableRows = useMemo(
    () => narrowBySearch(classified, (x) => x.row, rosterQuery),
    [classified, rosterQuery],
  );


  // ── WHO CAN THE COACH USE, AND WHO NEEDS LOOKING AT (§124) ────────────────
  //
  // The first question a coach has, and the page used to answer it fourth —
  // after two instrument scores, a clinical worklist quoting the rules that
  // fired, and a readiness percentage.
  //
  // THREE GROUPS, AND THE ORDER IS THE POINT. Hold and check come first because
  // they are the exceptions a coach must act on; the available list is last and
  // longest because it is the default.
  //
  // THIS IS NOT A MEDICAL CLEARANCE AND THE COPY NEVER SAYS IT IS. §33 is the
  // governing rule: a screen that cannot predict injury cannot certify its
  // absence, which is why the green band reads "No indicators flagged" and
  // never "Safe". So the third group is headed by what is TRUE — nothing was
  // flagged at the last screening — and the card states plainly that it is not
  // a fitness-to-play decision. Writing "Available" alone would turn a cohort
  // comparison into a clearance, on the one screen whose reader schedules
  // training.
  //
  // `isInjured` OUTRANKS THE BAND, and that is the one ordering here that is
  // clinical rather than editorial. A clinician who has written "injured" has
  // made a judgement about this athlete; the band is a comparison against peers
  // and can be green for somebody who is out. An injured athlete therefore
  // appears under Hold whatever their band says, and never in the available
  // list.
  const availability = useMemo(() => {
    const hold: typeof classified = [];
    const check: typeof classified = [];
    const open: typeof classified = [];
    for (const item of classified) {
      if (item.row.isInjured || item.band === 'restricted') hold.push(item);
      else if (item.band === 'observation') check.push(item);
      else open.push(item);
    }
    return { hold, check, open };
  }, [classified]);

  // The squad's body, in the two shapes BodyMap already reads.
  //
  // Side 'B' because a squad has no single side — the per-muscle counts carry
  // the magnitude, and merging the sides at group level is the decision
  // utils/muscleHotspots.js records. Identical to how the admin dashboard feeds
  // the same component, deliberately: one figure, two audiences.
  // lib/squadFigure.ts, shared with the admin analytics page: the two feed the
  // SAME figure from the same aggregate, and two copies of this reshape is how
  // they could come to disagree about one squad (§130). Side B on every entry is
  // the merged-count decision, explained there.
  const squadFlags = useMemo(
    () => squadFlagsOf(data?.squad?.topMyodynamia, data?.squad?.topTension),
    [data],
  );
  const squadSubitems = useMemo(() => squadSubitemsOf(data?.squad?.subitems), [data]);

  // The compact "where is this squad getting hurt" answer.
  //
  // ONE LIST, NOT TWO. The instrument distinguishes myodynamia deficiency from
  // muscle tension and a clinician acts on that difference; a coach adjusts
  // load, and both read as "this muscle keeps coming up". So the two are merged
  // and the KIND is carried as a plain word rather than a heading — the
  // distinction is still on screen for anyone who wants it, without splitting
  // the answer into two columns a coach has to reconcile.
  //
  // Capped at five. The payload carries eight of each; a ranked list long
  // enough to include a muscle flagged on one athlete invites the coach to act
  // on noise.
  const squadHotspots = useMemo(() => {
    const kinds: Array<[string, Array<{ muscle: string; count: number }>]> = [
      ['weak', data?.squad?.topMyodynamia ?? []],
      ['tight', data?.squad?.topTension ?? []],
    ];
    return kinds
      .flatMap(([kind, list]) => list.map((m) => ({ ...m, kind })))
      .filter((m) => m.count > 1)
      .sort((a, b) => (b.count - a.count) || a.muscle.localeCompare(b.muscle))
      .slice(0, 5);
  }, [data]);

  const squadScreened = data?.squad?.screened ?? 0;

  // Which hotspot the coach is pointing at, lit on the squad figure below (SS129).
  // The count and the location were inches apart with nothing connecting them;
  // BodyMap already answers its own side lists this way, so this is the same
  // gesture rather than a new visual grammar.
  const [hotMuscle, setHotMuscle] = useState<string | null>(null);

  const total = classified.length;
  // Denominated over SCREENED athletes, not the whole squad.
  //
  // Over the squad the three band tiles summed to 88% on the seeded data: two
  // never-screened athletes were 13% that appeared in no tile and in no bar
  // segment, so the bar simply stopped short of its track with nothing on
  // screen saying why. A band is a statement ABOUT a screening — an athlete
  // without one is not "not cleared", they are unknown — so they are counted
  // out of the percentages and stated separately, which is also the thing a
  // coach can act on (book a first assessment).
  //
  // The card below already reads "N of 14 screened athletes"; this is the same
  // denominator, which is why coverage.scored is reused rather than recomputed.
  // Shares come from the breakdown rather than being recomputed here — a second
  // implementation of the same division is how the denominator drifted before.
  const pct = (b: Band) => breakdown.share[b];

  const selected = useMemo(
    () => (selectedId ? data?.athletes.find((a) => a.athleteId === selectedId) ?? null : null),
    [selectedId, data],
  );
  // An address naming nobody in THIS squad — a stale bookmark, another sport's
  // athlete — falls back to the squad. REPLACED rather than pushed: a pushed
  // entry would be one that BACK returns to and immediately bounces off again,
  // a back button that appears to do nothing.
  useEffect(() => {
    if (!data || !selectedId || selected) return;
    window.history.replaceState(null, '', window.location.pathname);
    setSelectedId(null);
  }, [data, selectedId, selected, setSelectedId]);

  // ── Detail view ─────────────────────────────────────────────────────────
  if (selected) {
    // Identity (name/sport/age/…) always comes from the roster row; the
    // screening-derived fields come from `view` — the picked past screening if
    // one is selected, else the athlete's latest live data.
    const view = picked ?? selected;
    const screeningData = {
      name: selected.name,
      sport: selected.sport,
      age: selected.age ?? undefined,
      gender: selected.gender ?? undefined,
      overallActivityScore: view.overallActivityScore,
      injuryRiskIndex: view.injuryRiskIndex,
      mobility: view.mobility,
      stability: view.stability,
      symmetry: view.symmetry,
      risks: view.risks,
      subitems: view.screening?.subitems,
      // Passed whole so the panel can resolve the report's own summary,
      // prescription and lateral symmetry — see ScreeningPanel. This page
      // builds a NARROWED object on purpose, so it does not inherit the
      // resolution automatically the way the spread-based pages do.
      //
      // No new reach: a coach can already download the individual report for
      // an athlete in their own sport, and that PDF has always printed all
      // three. This only removes the need to open it.
      screening: view.screening,
    };
    return (
      <DashboardLayout allowedRoles={['coach']} title="Squad Readiness">
        <BackBar label="Back to squad" onBack={() => setSelectedId(null)} current={selected.name} />

        {dlError && <div role="alert" className="alert alert-error" style={{ marginBottom: 16 }}>{dlError}</div>}

        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--brand-navy)', color: 'white', display: 'grid', placeItems: 'center', fontSize: 'var(--fs-xl)', fontWeight: 600 }}>
              {getInitials(selected.name)}
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <h2 style={{ margin: 0 }}>{selected.name}</h2>
              <div className="text-muted" style={{ fontSize: 'var(--fs-md)' }}>
                {selected.athleteId} · {selected.sport} · {selected.program ?? '—'} · {selected.age ? `${selected.age}y` : '—'} · {selected.gender ?? '—'}
              </div>
              {selected.disciplines.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  {selected.disciplines.map((d) => (<span key={d} className="badge-low">{d}</span>))}
                </div>
              )}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ flexShrink: 0 }}
              onClick={() => downloadIndividualReport(selected.athleteId)}
              disabled={dlBusy}
            >
              {dlBusy ? 'Preparing…' : 'Download PDF'}
            </button>
          </div>
        </div>

        <ScreeningDatePicker athleteId={selected.athleteId} onPick={setPicked} />

        <OverallRiskBadge screening={view.screening} hero audience="staff" historical={!!picked} />
        <ScreeningAlertBanner
          risks={view.risks}
          sport={selected.sport}
          band={view.screening?.effectiveBand}
          audience="staff"
          historical={!!picked}
        />

        <div className="card" style={{ marginTop: 20 }}>
          <CardHead
            title="Risk Indicators"
            sub="Closer to the centre is better"
            info={(
              <InfoTip label="How to read this chart">
                <p>
                  Each spoke is one exercise-risk indicator from {selected.name.split(' ')[0]}&apos;s
                  HoloMotion screening, on a 0–30 scale.
                </p>
                <p>
                  The shaded field is {selected.name.split(' ')[0]}&apos;s <strong>Elevated
                  cutoff</strong> per region, tightened where the region is sport-critical. It is a
                  risk cut-off, <strong>not</strong> a squad average — half a squad is not expected
                  to sit outside it.
                </p>
              </InfoTip>
            )}
          />
          <div style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 420px', minWidth: 'min(300px, 100%)', maxWidth: 520 }}>
              <RiskRadar
                labels={RADAR_LABELS}
                values={riskRadarSeries(view.risks)}
                thresholds={highThresholdsFor(selected.sport)}
              />
            </div>
            <div style={{ flex: '1 1 220px', minWidth: 200 }}>
              {/* CAVEAT, so it stays on the card (§131.2): a coach reading a
                  clinical chart has to be told where the decision lives. */}
              <p className="text-muted" style={{ margin: 0, fontSize: 'var(--fs-sm)', lineHeight: 1.5 }}>
                Read-only — clinical decisions and band overrides remain with medical staff.
              </p>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 20 }}>
          <ScreeningPanel athlete={screeningData} historical={!!picked} />
        </div>

        {/* Report-to-report progress (read-only, backend scopes to the coach's sport). */}
        <div style={{ marginTop: 20 }}>
          <ScreeningHistory athleteId={selected.athleteId} />
        </div>

        <div className="card" style={{ marginTop: 20 }}>
          <div className="card-header">
            <div>
              <h2 className="card-title" style={{ marginBottom: 0 }}>Muscle Assessment Map</h2>
              <span className="card-sub">L = left · R = right · B = both</span>
            </div>
          </div>
          <BodyMap myodynamia={view.myodynamia ?? []} tension={view.tension ?? []} subitems={view.screening?.subitems} historical={!!picked} />
        </div>
      </DashboardLayout>
    );
  }

  // ── Roster view ─────────────────────────────────────────────────────────
  return (
    <DashboardLayout allowedRoles={['coach']} title="Squad Readiness">
      {error && <div role="alert" className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {dlError && <div role="alert" className="alert alert-error" style={{ marginBottom: 16 }}>{dlError}</div>}

      {/* ── 1. WHO NEEDS LOOKING AT, AND WHO IS FREE TO WORK (§124) ────────
          The first question a coach has. It used to be answered fourth, after
          two instrument scores and a clinical worklist quoting the rules that
          fired. What replaced those is on purpose: Total Score and Exercise
          Risks are HoloMotion's numbers and a coach does not act on either, and
          the worklist's reason list is written for a clinician. */}
      {!loading && total > 0 && (
        <div className="card coach-avail">
          <CardHead
            title="Who to hold back, and who can work"
            sub={(
              <>
                {data?.sport ? `${data.sport} · ` : ''}
                {squadScreened} of {total} screened
                {/* UAT K4 (§170): on a phone the list sat ~5,000px down this page.
                    ONE number, which includes the never-screened: printing both
                    beside each other read as two groups to add up. */}
                {dueForScreening.length > 0 && (
                  <>
                    {' · '}
                    <JumpLink to="due-for-screening">{dueForScreening.length} need a screening ↓</JumpLink>
                  </>
                )}
              </>
            )}
            info={(
              <InfoTip label="What this is based on">
                <p>
                  Each athlete&rsquo;s <strong>last HoloMotion screening</strong>, plus any
                  injury a clinician has declared.
                </p>
                <p>
                  A screening cannot rule injury out. &ldquo;Nothing flagged&rdquo; means no
                  indicator was raised — it is not a clean bill of health, and never-screened
                  athletes are counted apart because they need a first assessment rather than
                  a review.
                </p>
              </InfoTip>
            )}
          />

          <div className="coach-avail-groups">
            {/* HOLD — the clinician's injury declaration and the worst band
                together, because both mean "do not load this athlete today"
                and a coach splitting them would read two lists for one action. */}
            <div className="coach-avail-group coach-avail-group--hold">
              <div className="coach-avail-head">
                <span className="coach-avail-n">{availability.hold.length}</span>
                <span>
                  <strong>Hold back</strong>
                  <em>Injured, or flagged for immediate assessment</em>
                </span>
              </div>
              {availability.hold.length === 0
                ? <p className="coach-avail-none">Nobody.</p>
                : (
                  <ul className="coach-avail-list">
                    {availability.hold.map(({ row, worst }) => (
                      <li key={row.athleteId}>
                        <button type="button" onClick={() => setSelectedId(row.athleteId)}>
                          <span className="coach-avail-name">{row.name}</span>
                          <span className="coach-avail-why">
                            {/* The clinician's word first when there is one: it
                                is a decision about this athlete, where the band
                                is a comparison with their peers. */}
                            {row.isInjured
                              ? 'declared injured by the medical team'
                              : (worst ? `${worst.label.toLowerCase()} flagged` : 'flagged for assessment')}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
            </div>

            {/* CHECK — the middle band. Named for what a coach does about it
                (adjust and watch), not for the band's own label. */}
            <div className="coach-avail-group coach-avail-group--check">
              <div className="coach-avail-head">
                <span className="coach-avail-n">{availability.check.length}</span>
                <span>
                  <strong>Work with care</strong>
                  <em>Needs attention — adjust load, keep an eye on them</em>
                </span>
              </div>
              {availability.check.length === 0
                ? <p className="coach-avail-none">Nobody.</p>
                : (
                  <ul className="coach-avail-list">
                    {availability.check.map(({ row, worst }) => (
                      <li key={row.athleteId}>
                        <button type="button" onClick={() => setSelectedId(row.athleteId)}>
                          <span className="coach-avail-name">{row.name}</span>
                          <span className="coach-avail-why">
                            {worst ? `${worst.label.toLowerCase()} ${worst.value.toFixed(0)}` : 'needs attention'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
            </div>

            {/* THE REST. Headed by what is TRUE rather than by a verdict: §33's
                rule is that a screen which cannot predict injury cannot certify
                its absence, which is why the green band reads "No indicators
                flagged" everywhere in this product and never "Safe". The names
                are listed plainly — this is the group a coach picks a session
                from, so it has to be readable at a glance. */}
            <div className="coach-avail-group coach-avail-group--open">
              <div className="coach-avail-head">
                <span className="coach-avail-n">{availability.open.length}</span>
                <span>
                  <strong>Nothing flagged</strong>
                  <em>No indicators raised at their last screening</em>
                </span>
              </div>
              {availability.open.length === 0
                ? <p className="coach-avail-none">Nobody.</p>
                : (
                  <ul className="coach-avail-open">
                    {availability.open.map(({ row, band }) => (
                      <li key={row.athleteId}>
                        <button type="button" onClick={() => setSelectedId(row.athleteId)}>
                          {row.name}
                          {/* An athlete with no screening is not "nothing
                              flagged" — there was nothing to flag. Said on the
                              row rather than hidden in a footnote, because a
                              coach reading this list is choosing a squad. */}
                          {!band && <span className="coach-avail-tag">not screened</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
            </div>
          </div>

          {/* ONE LINE, NOT FOUR SENTENCES (§134). The property §33 needs is that
              the screen never reads as a clearance; it does not need a paragraph
              to say so. The reasoning moved to the header tip — what stayed is
              the part a coach must not miss, and a short line is read where a
              long one is skipped. */}
          <p className="coach-avail-caveat">
            <strong>Not a fitness-to-play decision</strong> — a screening cannot rule
            injury out. Clearance comes from the medical team.
          </p>
        </div>
      )}

      {/* ── 2. WHERE THIS SQUAD KEEPS GETTING FLAGGED (§124) ───────────────
          Compact on purpose: five rows, plain words, a count against a
          denominator. The two flag KINDS the instrument distinguishes are
          merged into one ranked list — a clinician acts on the difference
          between a weak muscle and a tight one, a coach adjusts load either
          way, and splitting it into two columns makes the coach reconcile them. */}
      {!loading && squadHotspots.length > 0 && (
        <div className="card">
          <CardHead
            title="What keeps coming up in this squad"
            sub={<>Across {squadScreened} screened athlete{squadScreened === 1 ? '' : 's'} · most common first</>}
            info={(
              <InfoTip label="How these are counted">
                <p>
                  Counted <strong>per athlete</strong>, so an athlete flagged on both sides counts
                  once. The question is &ldquo;how many of my squad have a problem here&rdquo;, not
                  how many flags the instrument raised.
                </p>
                <p>
                  Muscles flagged on only one athlete are left out — one athlete is a case to open,
                  not a pattern to train around.
                </p>
              </InfoTip>
            )}
          />
          <ul className="coach-hotspots">
            {squadHotspots.map((m) => (
              <li key={`${m.kind}-${m.muscle}`}>
                {/* A BUTTON, so the link works by keyboard as well as by pointer —
                    the same contract FlagItem has inside the figure. The label
                    says what pressing it does rather than repeating the row. */}
                <button
                  type="button"
                  className={`coach-hotspot-row${hotMuscle === m.muscle ? ' is-active' : ''}`}
                  aria-label={`${m.muscle}, ${m.count} of ${squadScreened} athletes. Highlight on the squad diagram.`}
                  onMouseEnter={() => setHotMuscle(m.muscle)}
                  onMouseLeave={() => setHotMuscle(null)}
                  onFocus={() => setHotMuscle(m.muscle)}
                  onBlur={() => setHotMuscle(null)}
                >
                <span className="coach-hotspot-muscle">{m.muscle}</span>
                <span className={`coach-hotspot-kind coach-hotspot-kind--${m.kind}`}>{m.kind}</span>
                <span className="coach-hotspot-bar" aria-hidden>
                  <span style={{ width: `${squadScreened ? Math.round((m.count / squadScreened) * 100) : 0}%` }} />
                </span>
                <span className="coach-hotspot-count">
                  {m.count} of {squadScreened}
                </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ── 3. THE SQUAD AS ONE BODY (§124) ────────────────────────────────
          The coach had this figure for ONE athlete and nothing for the squad,
          in a product whose whole vocabulary is body regions. Same component,
          same two modes, fed the aggregate the admin's analytics page is fed —
          so the two cannot draw different hotspots for the same sport. */}
      {!loading && data?.squad && squadScreened > 0 && (
        <div className="card">
          <CardHead
            title="Squad muscle assessment map"
            sub={<>The whole {data.sport ? `${data.sport} squad` : 'squad'} at once · switch modes on the figure</>}
            info={(
              <InfoTip label="What the figure is showing">
                <p>
                  The same figure a clinician reads for one athlete, fed the whole squad. In
                  <strong> Muscle Flags</strong> mode a muscle is lit if anyone was flagged for it;
                  in <strong>ROM &amp; Stability</strong> mode the region shading is the squad
                  average, banded on HoloMotion&rsquo;s own 60 / 75 / 85 boundaries.
                </p>
                <p>
                  Hover or focus a row in the list above to light that muscle here. Both sides
                  light together, because the counts merge left and right on purpose — a squad has
                  no single left or right. Open any athlete above for their own map.
                </p>
              </InfoTip>
            )}
          />
          <BodyMap
            myodynamia={squadFlags.myodynamia}
            tension={squadFlags.tension}
            subitems={squadSubitems}
            highlightMuscles={hotMuscle ? [hotMuscle] : undefined}
          />
          {/* CAVEAT, so it stays on the card (§131.2): without it the figure is
              read as a description of an athlete, which it is not. */}
          <p className="card-sub" style={{ marginBottom: 0 }}>
            <strong>A squad average, not any one athlete.</strong>
          </p>
        </div>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ marginBottom: 0 }}>Squad Readiness Overview</h2>
            <span className="card-sub">
              {data?.sport ? `Sport: ${data.sport}` : 'No sport assigned to your account yet'}
              {' · '}read-only
            </span>
          </div>
          {data?.sport && (
            <button type="button" className="btn btn-primary btn-sm" onClick={downloadTeamReport} disabled={dlBusy} style={{ flexShrink: 0 }}>
              {dlBusy ? 'Preparing…' : 'Download team report'}
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-muted">Loading squad…</p>
        ) : !data?.sport ? (
          <div className="empty-state">
            No sport assigned to your account. An administrator assigns your sport.
          </div>
        ) : (
          <>
            {/* Filters — programme, gender, and (for sports that have them) event */}
            <div className="medical-rail-filters" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              <select value={filterProgramme} onChange={(e) => setFilterProgramme(e.target.value)} aria-label="Filter by programme">
                <option value="">All Programmes</option>
                {programmes.map((p) => (<option key={p} value={p}>{p}</option>))}
              </select>
              <select value={filterGender} onChange={(e) => setFilterGender(e.target.value)} aria-label="Filter by gender">
                <option value="">All Genders</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
              {squadHasEvents && (
                <select value={filterDiscipline} onChange={(e) => setFilterDiscipline(e.target.value)} aria-label="Filter by event">
                  <option value="">All Events</option>
                  {disciplineOptions.map((d) => (<option key={d} value={d}>{d}</option>))}
                </select>
              )}
              {(filterProgramme || filterGender || filterDiscipline) && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => { setFilterProgramme(''); setFilterGender(''); setFilterDiscipline(''); }}>
                  Clear filters
                </button>
              )}
            </div>
            {/* UAT (TSH, Athletics, §170): the event filter appears only when the
                squad has events on record, so for a squad with none it simply
                was not there and nothing said why. */}
            {!squadHasEvents && (
              <p className="text-muted roster-note">
                No events are recorded for your squad, so it cannot be split by event yet.
                Medical staff add an athlete&rsquo;s events on their record.
              </p>
            )}

            {total === 0 ? (
              <div className="empty-state">
                {filterProgramme || filterGender || filterDiscipline
                  ? 'No athletes match the current filters.'
                  : 'No athletes in your squad yet.'}
              </div>
            ) : (
              <>
                <div className="stat-grid" style={{ marginBottom: 8 }}>
                  {(['full', 'observation', 'restricted'] as Band[]).map((b) => (
                    <div className="stat-tile" key={b} style={{ borderTop: `3px solid ${BAND_META[b].color}` }}>
                      <div className="stat-tile-label">{BAND_META[b].label}</div>
                      <div className="stat-tile-value">{pct(b)}%</div>
                      <div className="stat-tile-delta">
                        {counts[b]} athlete{counts[b] === 1 ? '' : 's'}
                        {b === 'full' ? ' · nothing raised' : b === 'observation' ? ' · adjust load' : ' · see the medical team'}
                      </div>
                    </div>
                  ))}
                </div>
                {/* 999px, not 7 — this is a pill, and 7 was half of the height
                    written out as a literal, which stops being a pill the moment
                    the height changes. It was also the only 7px corner on the
                    page (§29 keeps radii on four steps plus the pill). */}
                <div style={{ display: 'flex', height: 14, borderRadius: '999px', overflow: 'hidden', marginTop: 'var(--sp-xs)' }}>
                  {(['full', 'observation', 'restricted'] as Band[]).map((b) =>
                    counts[b] > 0 ? (
                      <div key={b} style={{ width: `${pct(b)}%`, background: BAND_META[b].color }} title={`${BAND_META[b].label}: ${counts[b]}`} />
                    ) : null,
                  )}
                </div>
                <div className="text-muted" style={{ fontSize: 'var(--fs-xs)', marginTop: 6 }}>
                  {counts.unscored > 0 ? (
                    <>
                      Of {coverage.scored} screened.{' '}
                      <strong>{counts.unscored} never screened</strong>, not counted above.
                    </>
                  ) : (
                    <>All {coverage.scored} athlete{coverage.scored === 1 ? '' : 's'} in this squad have a screening on record.</>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>

      <SectionHeading note="Training adjustments and individuals to look at — informational, never a clearance">
        What to act on
      </SectionHeading>

      {/* Smart coaching suggestion — the squad's main shared issue this
          screening round, phrased as a training adjustment the coach can act
          on. Sits above "Needs attention" because it's the headline takeaway. */}
      {squadConcerns.length > 0 && (
        <div className="card" style={{ marginBottom: 20, borderLeft: '4px solid var(--brand-gold)' }}>
          <CardHead
            title="Suggested focus for the squad"
            sub="Auto-generated from this screening round"
            info={(
              <InfoTip label="Where these suggestions come from">
                <p>
                  Ranked by <strong>how many athletes are flagged in each region</strong> this
                  round. It is a frequency heuristic over the current screenings — not the cohort
                  risk model, and not a reading of any individual.
                </p>
                <p>
                  The adjustments are general strength-and-conditioning principles attached to the
                  region, not individualised prescription. HoloMotion&rsquo;s own two-week
                  programme, where the report carries one, is on the athlete&rsquo;s record.
                </p>
              </InfoTip>
            )}
          />
          <ul className="coach-suggest-list">
            {squadConcerns.map((c, i) => (
              <li key={c.region} className={`coach-suggest-item${i === 0 ? ' is-primary' : ''}`}>
                <div className="coach-suggest-head">
                  <span className="coach-suggest-region">{REGION_LABEL[c.region] ?? c.region}</span>
                  {c.critical && data?.sport && (
                    <span className="badge-high">load-critical for {data.sport}</span>
                  )}
                  {c.high > 0 && <span className="badge-high">{c.high} elevated</span>}
                  {c.watch > 0 && <span className="badge-moderate">{c.watch} on watch</span>}
                </div>
                <p className="coach-suggest-magnitude">
                  {i === 0 ? 'Your squad’s biggest shared concern right now — ' : ''}
                  {c.athletes.length} of {screenedForAlerts} screened athlete{screenedForAlerts === 1 ? '' : 's'} flagged
                  at the {REGION_LABEL[c.region].toLowerCase()}.
                </p>
                <p className="coach-suggest-action">{REGION_ADJUSTMENT[c.region]}</p>
                <div className="coach-suggest-athletes">
                  <span className="coach-suggest-who-label">Who to look at:</span>
                  {c.athletes.map((a) => (
                    <button
                      key={a.athleteId}
                      type="button"
                      className={`coach-athlete-chip${a.band === 'high' ? ' is-high' : ''}`}
                      onClick={() => setSelectedId(a.athleteId)}
                      title={`Open ${a.name}'s screening (${a.band === 'high' ? 'elevated' : 'on watch'})`}
                    >
                      {a.name}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {/* CAVEAT, so it stays on the card (§131.2): this is the sentence that
              stops an auto-generated list reading as a prescription. */}
          <p className="text-muted" style={{ fontSize: 'var(--fs-xs)', marginTop: 12, marginBottom: 0 }}>
            Confirm programming with your medical / S&amp;C lead.
          </p>
        </div>
      )}

      {/* Needs attention — the athletes to flag to the medical team */}
      {attention.length > 0 && (
        <div className="card" style={{ marginBottom: 20, borderLeft: '4px solid var(--risk-high)' }}>
          <div className="card-header">
            <div>
              <h2 className="card-title" style={{ marginBottom: 0 }}>Hold back ({attention.length})</h2>
              <span className="card-sub">Injured, or flagged for immediate assessment — raise these with the medical team.</span>
            </div>
          </div>
          <div>
            {attention.map(({ row, band, reason }) => (
              <button key={row.athleteId} type="button" className="athlete-row" onClick={() => setSelectedId(row.athleteId)} style={{ width: '100%' }}>
                <span className="athlete-row-avatar">{getInitials(row.name)}</span>
                <span className="athlete-row-info">
                  <span className="athlete-row-name">
                    {row.name}
                    {band && <span className={BAND_META[band].badge} style={{ marginLeft: 8 }}>{BAND_META[band].label}</span>}
                  </span>
                  <span className="athlete-row-meta">
                    {reason ?? 'flagged'}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {data?.sport && total > 0 && (
        <div className="card jump-target" id="due-for-screening" style={{ marginBottom: 20 }}>
          <CardHead
            title={`Due for screening (${dueForScreening.length})`}
            sub={`${recall.never} never screened · ${recall.overdue} overdue · ${recall.dueSoon} due soon`}
          />
          {dueForScreening.length === 0 ? (
            <p className="text-muted" style={{ margin: 0 }}>
              Every athlete in this view has a current screening.
            </p>
          ) : (
            <div>
              {dueForScreening.map(({ row, due }) => (
                <button key={row.athleteId} type="button" className="athlete-row" onClick={() => setSelectedId(row.athleteId)} style={{ width: '100%' }}>
                  <span className="athlete-row-avatar">{getInitials(row.name)}</span>
                  <span className="athlete-row-info">
                    <span className="athlete-row-name">
                      {row.name}
                      <span className={`${due.badge} badge-gap`}>{due.label}</span>
                    </span>
                    <span className="athlete-row-meta">
                      {due.rank === 0
                        ? 'Needs a first screening'
                        : typeof row.screening?.screeningAgeDays === 'number'
                          ? `Last screened ${row.screening.screeningAgeDays} days ago`
                          : 'Last screening is out of date'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <SectionHeading note="The squad athlete by athlete, and the detail behind the summary above">
        The roster
      </SectionHeading>

      {/* Squad breakdown — supporting detail behind the suggestion card above:
          muscle hotspots, per-event readiness, and screening momentum. The
          region-level "common weak spots" it used to carry now lives (with an
          adjustment attached) in "Suggested focus for the squad". */}
      {total > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <div>
              <h2 className="card-title" style={{ marginBottom: 0 }}>Squad breakdown</h2>
              <span className="card-sub">
                {coverage.scored}/{coverage.total} screened
                {(recall.overdue > 0 || recall.never > 0) && (
                  <>
                    {' · '}
                    <strong style={{ color: 'var(--risk-high)' }}>
                      {recall.overdue > 0 && `${recall.overdue} overdue`}
                      {recall.overdue > 0 && recall.never > 0 && ', '}
                      {recall.never > 0 && `${recall.never} never screened`}
                    </strong>
                  </>
                )}
                {' · momentum since last screening: '}
                <strong style={{ color: 'var(--risk-low)' }}>{momentum.improving} ↑</strong> improving ·{' '}
                <strong style={{ color: 'var(--risk-high)' }}>{momentum.declining} ↓</strong> declining · {momentum.steady} steady
              </span>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
            <div>
              <strong style={{ fontSize: 'var(--fs-sm)' }}>Muscle hotspots</strong>
              {muscleHotspots.length === 0 ? (
                <div className="text-muted" style={{ fontSize: 'var(--fs-sm)', marginTop: 6 }}>No muscle flags on record.</div>
              ) : (
                <ul className="insight-list" style={{ marginTop: 8 }}>
                  {muscleHotspots.map((m) => (
                    <li key={`${m.muscle}-${m.kind}`}>
                      <strong>{m.muscle}</strong>{' '}
                      <span className={m.kind === 'weak' ? 'badge-moderate' : 'badge-low'}>{m.kind}</span>{' '}
                      <span className="text-muted">×{m.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {squadHasEvents && (
              <div>
                <strong style={{ fontSize: 'var(--fs-sm)' }}>Readiness by event</strong>
                <ul className="insight-list" style={{ marginTop: 8 }}>
                  {readinessByEvent.map((e) => {
                    const parts = [
                      e.full > 0 ? <span key="f" style={{ color: 'var(--risk-low)' }}>{e.full} nothing flagged</span> : null,
                      e.observation > 0 ? <span key="o" style={{ color: 'var(--risk-moderate-ink)' }}>{e.observation} with care</span> : null,
                      e.restricted > 0 ? <span key="r" style={{ color: 'var(--risk-high)' }}>{e.restricted} held back</span> : null,
                      e.unscored > 0 ? <span key="u" className="text-muted">{e.unscored} not screened</span> : null,
                    ].filter(Boolean);
                    return (
                      <li key={e.discipline}>
                        <strong>{e.discipline}</strong>{' '}
                        <span style={{ fontSize: 'var(--fs-sm)' }}>
                          {parts.map((p, i) => (<span key={i}>{i > 0 ? ' · ' : ''}{p}</span>))}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {total > 0 && (
        <div className="card">
          <div className="card-header">
            <div className="card-head-main">
              <h2 className="card-title" style={{ marginBottom: 0 }}>
                Athletes
                <InfoTip label="What each column means">
                  <ul>
                    <li>
                      <strong>Indicator</strong> — SPIRiT&rsquo;s score, 0–100, against the athlete&rsquo;s comparison
                      group, where 50 is the group&rsquo;s average. The mark beside it is the risk
                      band: {RISK_BANDS.map((b: RiskBand, i) => (
                        <span key={b}>
                          {i > 0 && ' · '}
                          <span style={{ color: BAND_RISK_COLOR[b] }}>{BAND_GLYPH[b]}</span>
                          {' '}{BAND_SHORT[b].toLowerCase()}
                        </span>
                      ))}.
                    </li>
                    <li>
                      <strong>Trend</strong> — change against the previous screening.{' '}
                      <span style={{ color: 'var(--risk-low-ink)' }}>↑</span> improving ·{' '}
                      <span style={{ color: 'var(--risk-high)' }}>↓</span> declining · steady
                      within ±{deadBand}.
                    </li>
                    <li>
                      <strong>Readiness</strong> — nothing flagged · work with care (adjust load) ·
                      hold back (see the medical team). Never a clearance.
                    </li>
                    <li>
                      <strong>Worst region</strong> — the athlete&rsquo;s highest exercise-risk
                      reading on this screening.
                    </li>
                  </ul>
                </InfoTip>
              </h2>
              <span className="card-sub">Highest concern first · select one to view their screening</span>
            </div>
          </div>
          <label className="roster-search">
            <span className="sr-only">Find an athlete</span>
            <input
              type="search"
              value={rosterQuery}
              onChange={(e) => setRosterQuery(e.target.value)}
              placeholder="Find an athlete: any part of a name, or IC"
              autoComplete="off"
            />
          </label>
          {rosterQuery.trim() && tableRows.length === 0 && (
            <p className="text-muted roster-note">
              No athlete in this view matches &ldquo;{rosterQuery.trim()}&rdquo;.
            </p>
          )}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Athlete</th>
                  {squadHasEvents && <th>Events</th>}
                  <th style={{ textAlign: 'center' }}>Indicator</th>
                  <th style={{ textAlign: 'center' }}>Trend</th>
                  <th style={{ textAlign: 'center' }}>Readiness</th>
                  <th style={{ textAlign: 'center' }}>Worst region</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map(({ row, band, screening, worst }) => (
                  <tr
                    key={row.athleteId}
                    className="row-link"
                    onClick={() => setSelectedId(row.athleteId)}
                    // It opened on a mouse click only, so the squad's records
                    // were unreachable from the keyboard (2026-11-19).
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(row.athleteId); }
                    }}
                    title="View screening detail"
                  >
                    <td>
                      <strong>{row.name}</strong> <span className="row-link-chevron" aria-hidden>›</span>
                      <div className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>{row.athleteId} · {row.program ?? '—'} · {row.gender ?? '—'}</div>
                      {(row.screening?.recallState === 'overdue' || row.screening?.recallState === 'due-soon') && (
                        <div
                          style={{
                            fontSize: 'var(--fs-2xs)', fontWeight: 700,
                            color: row.screening.recallState === 'overdue' ? 'var(--risk-high)' : 'var(--risk-moderate-ink)',
                          }}
                        >
                          {row.screening.recallState === 'overdue' ? 'Screening overdue' : 'Rescreen due soon'}
                          {typeof row.screening.screeningAgeDays === 'number'
                            && ` · ${row.screening.screeningAgeDays} days old`}
                        </div>
                      )}
                    </td>
                    {squadHasEvents && (
                      <td style={{ fontSize: 'var(--fs-sm)' }}>
                        {row.disciplines.length ? row.disciplines.join(', ') : <span className="text-muted">—</span>}
                      </td>
                    )}
                    <td style={{ textAlign: 'center' }}>
                      <OverallRiskBadge screening={row.screening} compact />
                    </td>
                    <td style={{ textAlign: 'center' }} title={row.screening?.prevAssessedAt ? `vs ${new Date(row.screening.prevAssessedAt).toISOString().slice(0, 10)}` : 'No earlier screening to compare'}>
                      {(() => {
                        const d = trendDelta(row);
                        if (d === null) return <span className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>—</span>;
                        if (d >= 2) return <span style={{ color: 'var(--risk-low)', fontWeight: 600 }}>↑ +{d}</span>;
                        if (d <= -2) return <span style={{ color: 'var(--risk-high)', fontWeight: 600 }}>↓ {d}</span>;
                        return <span className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>steady</span>;
                      })()}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {band
                        ? <span className={BAND_META[band].badge}>{BAND_META[band].label}</span>
                        : <span className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>Not scored</span>}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {!screening.hasData ? (
                        <span className="text-muted" title="No HoloMotion screening ingested for this athlete yet">no data</span>
                      ) : worst ? (
                        <span
                          className={worst.band === 'high' ? 'badge-high' : 'badge-moderate'}
                          title={screening.alerts.map((a) => `${a.label} ${a.value.toFixed(0)}`).join(' · ')}
                        >
                          {worst.label} {worst.value.toFixed(0)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* THESE TWO ARE CAVEATS AND STAY ON THE CARD (§131.2). The column
              DEFINITIONS moved into the header tip — they are reference, read
              once — but the dead band's PROVENANCE did not go with them. "Steady
              within ±2" is a different claim depending on whether the 2 was
              measured or assumed, and a reader who never opens the tip must
              still see which one this is; hiding it would be §33's failure
              wearing a tooltip. The second line is where the decision lives. */}
          {/* The two caveats, on ONE line. Both still say what they have to:
              whether the dead band was earned, and where the decision lives. */}
          <p className="text-muted" style={{ fontSize: 'var(--fs-sm)', marginTop: 8, marginBottom: 0 }}>
            Steady = within ±{deadBand} ({data?.deadBandDerived ? 'measured' : 'assumed'})
            {' · '}
            Readiness is informational; clinical decisions stay with medical staff.
          </p>
        </div>
      )}
    </DashboardLayout>
  );
}
