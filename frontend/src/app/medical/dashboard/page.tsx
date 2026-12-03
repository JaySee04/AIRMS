'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import InfoTip from '@/components/ui/InfoTip';
import CardHead from '@/components/layout/CardHead';
import type { RadarReadout } from '@/components/dashboard/RiskRadar';
import type { MuscleEntry } from '@/components/dashboard/BodyMap';
import OverallRiskBadge, { ScreeningIndicator } from '@/components/dashboard/OverallRiskBadge';
import ClinicianBandOverride from '@/components/dashboard/ClinicianBandOverride';
import EscalationResponse from '@/components/dashboard/EscalationResponse';
import type { AthleteRisks } from '@/lib/screeningAlerts';
import { INSTRUMENT_BANDS, RADAR_LABELS, highThresholdsFor, riskBand, riskRadarSeries } from '@/lib/screeningAlerts';
import { paramFromSearch, paramSearch } from '@/lib/urlParam';
import { useUrlParam } from '@/lib/useUrlParam';
import BackBar from '@/components/layout/BackBar';

// Chart.js and the body-map path data are the heaviest client code on this
// page and render nothing on the server anyway — split them out so the
// roster/detail shell paints without them.
const BodyMap = dynamic(() => import('@/components/dashboard/BodyMap'), { ssr: false, loading: () => <div style={{ minHeight: 300 }} /> });
const RiskRadar = dynamic(() => import('@/components/dashboard/RiskRadar'), { ssr: false, loading: () => <div style={{ height: 300 }} /> });
import ScreeningAlertBanner from '@/components/dashboard/ScreeningAlertBanner';
import ScreeningHistory from '@/components/dashboard/ScreeningHistory';
import DecisionPanel from '@/components/dashboard/DecisionPanel';
import ScreeningPanel from '@/components/dashboard/ScreeningPanel';
import SportContext from '@/components/dashboard/SportContext';
import ScreeningDatePicker, { FullScreening } from '@/components/dashboard/ScreeningDatePicker';
import InjuryStatusControl from '@/components/dashboard/InjuryStatusControl';
import { api } from '@/lib/api';
import HeadlineScores from '@/components/dashboard/HeadlineScores';
import { searchAthletes } from '@/lib/athleteSearch';
import MarkedText from '@/components/ui/MarkedText';
import { disciplinesForSport } from '@/lib/disciplines';
import { getInitials } from '@/lib/name';
import TagCombobox from '@/components/ui/TagCombobox';
import JumpLink from '@/components/ui/JumpLink';
// Band vocabulary and colours from the ONE generated source (DD 53/60), so the
// roster summary cannot spell a band differently from the athlete's own page.
import { BAND_BG, BAND_COLOR, BAND_GLYPH, BAND_LABEL, BAND_SHORT } from '@/lib/bands';

interface AthleteListItem {
  athleteId: string;
  name: string;
  sport: string;
  programme?: string;
  program?: string;
  age?: number;
  gender?: string;
  disciplines?: string[];
  isActive?: boolean;
  // Already on the wire from GET /athletes; declared so the landing pane can
  // summarise the roster without a second request. Null on an athlete who has
  // never been screened, which is how "not yet screened" is counted.
  injuryRiskIndex?: number | null;
  overallActivityScore?: number | null;
  isInjured?: boolean;
  // The EFFECTIVE band this athlete is currently in — a clinician's override
  // beats the computed one, decided server-side so this list cannot disagree
  // with the athlete's own dashboard. Null means never screened, which is a
  // distinct state from any band and is counted separately.
  latestBand?: 'green' | 'amber' | 'red' | null;
  lastScreenedAt?: string | null;
}

interface AthleteFull extends AthleteListItem {
  weight?: number;
  height?: number;
  overallActivityScore?: number;
  injuryRiskIndex?: number;
  mobility?: number;
  stability?: number;
  symmetry?: number;
  risks: AthleteRisks;
  myodynamia: MuscleEntry[];
  tension: MuscleEntry[];
  isInjured?: boolean;
  injuryNote?: string | null;
  injuryBy?: string | null;
  injuryAt?: string | null;
  screening?: (ScreeningIndicator & { screeningId?: number; overrideAt?: string | null }) | null;
}

export default function MedicalDashboard() {
  const [athletes, setAthletes] = useState<AthleteListItem[]>([]);
  const [sports, setSports] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [filterSport, setFilterSport] = useState('');
  const [filterProgramme, setFilterProgramme] = useState('');
  const [filterGender, setFilterGender] = useState('');
  const [filterDiscipline, setFilterDiscipline] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useUrlParam('athlete');
  const [selectedAthlete, setSelectedAthlete] = useState<AthleteFull | null>(null);
  // A PAST screening the clinician chose to view (null = the athlete's latest).
  const [picked, setPicked] = useState<FullScreening | null>(null);
  const [loadingSelected, setLoadingSelected] = useState(false);
  const [selectedError, setSelectedError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState<'' | 'ind' | 'team'>('');
  // Download errors get their own state (NOT selectedError) — selectedError is
  // checked before the athlete content in the render, so reusing it would blank
  // the whole pane on a failed download.
  const [pdfError, setPdfError] = useState<string | null>(null);

  // Inline "edit events" on the athlete header — set an athlete's disciplines
  // without a fresh HoloMotion import (PATCH /athletes/:id).
  // The clinician's personal watchlist (Module 6). Ids only in state; the rows
  // for the landing group come from the API, which filters by SCOPE on the way
  // out so a reassigned coach cannot keep reading names they may no longer see.
  const [watchIds, setWatchIds] = useState<string[]>([]);
  const [watchRows, setWatchRows] = useState<Array<{ athleteId: string; name: string; sport: string; isInjured: boolean }>>([]);
  const [watchBusy, setWatchBusy] = useState(false);

  const [editingEvents, setEditingEvents] = useState(false);
  const [eventDraft, setEventDraft] = useState<string[]>([]);
  const [eventsSaving, setEventsSaving] = useState(false);

  // ?athlete=<IC> OPENS THAT RECORD (§123). Sport Assessment's "who to see
  // first" list links here rather than growing a second detail view — this is
  // the audited path (`athlete.view`) and the only place the clinical controls
  // live, so a shortlist that opened its own read-only copy would be a second
  // place to read a record from and only one of them would be in the trail.
  //
  // THE ADDRESS FOLLOWS THE SELECTION (§161): the open record is `?athlete=`,
  // pushed so BACK returns to the worklist, and cleared by "Back to worklist"
  // and by the sidebar so a reload never re-opens a record the clinician left.
  // The mechanics live in useUrlParam since §163 shared them with the coach's
  // squad and Sport Assessment.
  //
  // `from=<sport>` is the one-shot hint Sport Assessment's shortlist adds, read
  // once so the back bar can offer the way back to THAT sport — "Back to
  // worklist" from there lands on a page the clinician never visited.
  const [fromSport, setFromSport] = useState<string | null>(null);
  useEffect(() => { setFromSport(paramFromSearch('from', window.location.search)); }, []);

  // Opening or leaving a record is a view swap, not a route change, so the
  // browser keeps the scroll position of whatever was open before — a record
  // opened from the bottom of the worklist started mid-page. The coach's
  // drill-down has always jumped to the top; this one now agrees (§163).
  //
  // Keyed on an actual CHANGE of selection, not on "not the first run": React's
  // StrictMode runs mount effects twice, and a first-run flag let the second
  // pass clear `from` before the reader had seen it (useUrlParam has the same
  // note). A reload keeps the browser's own scroll restoration.
  const prevSelected = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    setPicked(null);
    const prev = prevSelected.current;
    prevSelected.current = selectedId;
    if (prev === undefined || prev === selectedId) return;
    window.scrollTo({ top: 0 });
    // Back on the worklist, the trip from Sport Assessment is over; the next
    // record opened from here should not offer to return there.
    if (!selectedId) setFromSport(null);
  }, [selectedId]);

  // THE RAIL FOLDS AWAY ONCE AN ATHLETE IS OPEN (2026-10-05, JC).
  //
  // The rail is how a clinician FINDS somebody; the pane is where they read the
  // screening and decide. Those are consecutive, not simultaneous — once the
  // record is open the search box and its four filters are 320px of the widest
  // thing on the page serving a job already done, next to the body map and
  // subitem table that actually need the room. Measured by e2e: the record goes
  // from 840px to 1129px.
  //
  // DERIVED FROM THE SELECTION RATHER THAN A SEPARATE MODE. It folds when an
  // athlete is opened and unfolds when they go back to the worklist, so "which
  // half am I working in" is answered by the thing the clinician already did.
  // Kept as state and not a bare `!selectedId` so the fold can be OVERRIDDEN:
  // comparing two athletes means opening one with the list still up, and a rail
  // that sprang shut again on every render would make that impossible.
  // Re-deciding on each change of selection is what makes the override
  // temporary rather than sticky.
  // The radar's per-spoke comparison, lifted so the page can print it beside the
  // chart. useCallback-free: RiskRadar re-emits only when its data changes.
  const [radarRows, setRadarRows] = useState<RadarReadout[]>([]);
  // Only the breaches, worst first. A list of every spoke would be the chart
  // again in words; the point of the sentence is the exception.
  const radarOver = useMemo(
    () => radarRows.filter((r) => r.over !== null && r.over > 0).sort((a, b) => (b.over ?? 0) - (a.over ?? 0)),
    [radarRows],
  );

  const [railOpen, setRailOpen] = useState(true);
  useEffect(() => { setRailOpen(!selectedId); }, [selectedId]);

  async function loadWatchlist() {
    try {
      const r = await api.get<{ athletes: Array<{ athleteId: string; name: string; sport: string; isInjured: boolean }> }>('/watchlist');
      setWatchRows(r.athletes);
      setWatchIds(r.athletes.map((a) => a.athleteId));
    } catch {
      // A personal shortcut must never be why the dashboard looks broken. An
      // unreachable watchlist is an empty one until the next load.
      setWatchRows([]); setWatchIds([]);
    }
  }

  async function toggleWatch(athleteId: string) {
    const watching = watchIds.includes(athleteId);
    setWatchBusy(true);
    try {
      if (watching) await api.delete(`/watchlist/${athleteId}`);
      else await api.post(`/watchlist/${athleteId}`, {});
      await loadWatchlist();
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : 'Could not update the watchlist');
    } finally {
      setWatchBusy(false);
    }
  }

  async function saveEvents() {
    if (!selectedAthlete) return;
    setEventsSaving(true); setPdfError(null);
    try {
      const updated = await api.patch<{ disciplines?: string[] }>(
        `/athletes/${selectedAthlete.athleteId}`, { disciplines: eventDraft },
      );
      const next = updated.disciplines ?? eventDraft;
      // Merge only the disciplines so screening/risk data on the loaded athlete
      // is preserved (the PATCH response doesn't carry the screening indicator).
      setSelectedAthlete((cur) => (cur ? { ...cur, disciplines: next } : cur));
      setAthletes((cur) => cur.map((a) => (a.athleteId === selectedAthlete.athleteId ? { ...a, disciplines: next } : a)));
      setEditingEvents(false);
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : 'Failed to save events');
    } finally {
      setEventsSaving(false);
    }
  }

  // HoloMotion screening reports — the same PDFs admin can pull from the Reports
  // page. The backend gates both on the viewRecords permission. Individual is
  // keyed by athlete ID; team is scoped to the selected athlete's sport.
  async function downloadIndividualReport() {
    if (!selectedAthlete) return;
    setPdfBusy('ind'); setPdfError(null);
    try {
      await api.downloadGet(
        `/screening-reports/individual/${selectedAthlete.athleteId}.pdf`,
        `SPIRiT-${selectedAthlete.athleteId}.pdf`,
      );
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : 'Download failed');
    } finally {
      setPdfBusy('');
    }
  }

  async function downloadTeamReport() {
    if (!selectedAthlete?.sport) return;
    setPdfBusy('team'); setPdfError(null);
    try {
      await api.downloadGet(
        `/screening-reports/team.pdf?sport=${encodeURIComponent(selectedAthlete.sport)}`,
        `SPIRiT-team-${selectedAthlete.sport}.pdf`,
      );
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : 'Download failed');
    } finally {
      setPdfBusy('');
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoadingList(true);
        const [list, sportsList] = await Promise.all([
          api.get<AthleteListItem[]>('/athletes'),
          api.get<string[]>('/athletes/meta/sports').catch(() => [] as string[]),
          // Not awaited into the destructure: the watchlist is a convenience and
          // must not delay or fail the roster it sits beside.
          loadWatchlist(),
        ]);
        if (!cancelled) {
          setAthletes(list);
          setSports(sportsList);
          setListError(null);
        }
      } catch (e) {
        if (!cancelled) setListError(e instanceof Error ? e.message : 'Failed to load athletes');
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setSelectedAthlete(null);
      return;
    }
    let cancelled = false;
    setPdfError(null);
    setEditingEvents(false);
    (async () => {
      try {
        setLoadingSelected(true);
        const a = await api.get<AthleteFull>(`/athletes/${selectedId}`);
        if (!cancelled) {
          setSelectedAthlete(a);
          setSelectedError(null);
        }
      } catch (e) {
        if (!cancelled) setSelectedError(e instanceof Error ? e.message : 'Failed to load athlete');
      } finally {
        if (!cancelled) setLoadingSelected(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  // Dropdowns narrow the POPULATION; the search box then ranks what is left.
  // In that order, so relevance is judged against the athletes actually on
  // offer and "ambiguous" reflects the rows a clinician can really mis-pick.
  //
  // ONE POPULATION FOR THE WHOLE PAGE (UAT 2026-11-26, DD §169). The dropdowns
  // used to narrow the rail list only, while every landing panel beside it —
  // the worklist, the band split, the shortlist — kept reading the whole
  // roster. A clinician tester filtered to Karate and was shown a Wushu athlete
  // at Immediate assessment, and reasonably took the filter to be broken. The
  // search box still narrows the RAIL only: it finds a person, it does not
  // define a squad.
  const population = useMemo(() => athletes.filter((a) => {
    if (filterSport && a.sport !== filterSport) return false;
    const prog = a.programme ?? a.program;
    if (filterProgramme && prog !== filterProgramme) return false;
    if (filterGender && a.gender !== filterGender) return false;
    if (filterDiscipline && !(a.disciplines ?? []).includes(filterDiscipline)) return false;
    return true;
  }), [athletes, filterSport, filterProgramme, filterGender, filterDiscipline]);
  const hits = useMemo(() => searchAthletes(population, search), [population, search]);

  const activeFilters = [filterSport, filterProgramme, filterGender, filterDiscipline].filter(Boolean).length;
  const filterLabel = [filterSport, filterDiscipline, filterProgramme, filterGender].filter(Boolean).join(' · ');
  const scope = useMemo(
    () => (activeFilters ? { ids: new Set(population.map((a) => a.athleteId)), label: filterLabel } : null),
    [activeFilters, population, filterLabel],
  );
  function clearFilters() {
    setFilterSport(''); setFilterProgramme(''); setFilterGender(''); setFilterDiscipline('');
  }

  // Keyboard cursor into the result list. A clinician typing an IC should not
  // have to leave the keyboard to open the athlete they just identified.
  const [cursor, setCursor] = useState(0);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Any change to the result set invalidates the cursor's position in it.
  useEffect(() => { setCursor(0); }, [search, filterSport, filterProgramme, filterGender, filterDiscipline]);

  // Keep the highlighted row in view when arrowing past the fold.
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${cursor}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  // "/" focuses the search from anywhere on the page — the convention users
  // already know from GitHub, Slack and Gmail — but never while they are typing
  // into something else.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (t?.isContentEditable) return;
      e.preventDefault();
      // The input does not exist while the rail is folded, so opening it has to
      // come first and the focus has to wait a frame for it to mount. Without
      // this, "/" became a silent no-op the moment an athlete was selected —
      // the shortcut would have been broken by the fold on exactly the screen
      // where reaching for the search is most likely. Pinned by e2e section 9.
      setRailOpen(true);
      requestAnimationFrame(() => {
        searchRef.current?.focus();
        searchRef.current?.select();
      });
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  function onSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, hits.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === 'Enter') {
      // Enter opens the highlighted athlete. With one hit that is simply "the
      // one you found"; with several it is the top-ranked one, which is why
      // ranking had to be right before this shortcut could exist.
      const hit = hits[cursor];
      if (hit) { e.preventDefault(); setSelectedId(hit.athlete.athleteId); }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (search) setSearch('');
      else searchRef.current?.blur();
    }
  }

  // Distinct programmes available in the roster (for the filter dropdown)
  const programmes = useMemo(() => {
    const set = new Set<string>();
    athletes.forEach((a) => {
      const p = a.programme ?? a.program;
      if (p) set.add(p);
    });
    return Array.from(set).sort();
  }, [athletes]);

  // Event filter options — the distinct events actually on record for the
  // selected sport (data-driven, so any admin-added event is filterable). The
  // filter only appears once a sport with events is selected.
  const eventOptions = useMemo(() => {
    if (!filterSport) return [];
    const set = new Set<string>();
    athletes.forEach((a) => { if (a.sport === filterSport) (a.disciplines ?? []).forEach((d) => set.add(d)); });
    return Array.from(set).sort();
  }, [athletes, filterSport]);

  // What the landing pane shows before an athlete is chosen. The copy promised
  // "quick-access groups below" and there were none — two stat tiles and then
  // most of a screen of nothing.
  //
  // Everything here is a FACT already on the roster payload. Deliberately no
  // cohort band: that verdict is not on this response, and inventing a second
  // one here is how a landing pane comes to contradict the hero the clinician
  // sees one click later. The one score shown is HoloMotion's printed Exercise
  // Risks, banded by the SAME riskBand/INSTRUMENT_BANDS the screening panel
  // uses for that gauge, so the two cannot disagree.
  const roster = useMemo(() => {
    const screened = population.filter((a) => a.injuryRiskIndex != null);
    const bySport = Array.from(
      athletes.reduce((m, a) => m.set(a.sport, (m.get(a.sport) ?? 0) + 1), new Map<string, number>()),
    ).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    const topRisk = [...screened]
      .sort((a, b) => (b.injuryRiskIndex as number) - (a.injuryRiskIndex as number))
      .slice(0, 6);
    // Institute averages for the headline, over SCREENED athletes only — an
    // athlete with no screening has no score, and counting them as zero would
    // drag both figures toward a number nobody measured.
    const mean = (pick: (a: AthleteListItem) => number | null | undefined) => {
      const vs = screened.map(pick).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      return vs.length ? vs.reduce((x, y) => x + y, 0) / vs.length : null;
    };
    // THE COHORT VERDICT, at roster level.
    //
    // "Highest exercise risk" below ranks by HoloMotion's printed Exercise Risks
    // score and says so — it is the instrument's reading. Until now that was the
    // only roster-wide view, and its own subtitle told the clinician to open an
    // athlete to get the cohort verdict, one at a time. For the role whose job is
    // deciding who to see next, that is the wrong way round.
    //
    // `latestBand` is the EFFECTIVE band from the server, so this cannot disagree
    // with the athlete's own dashboard, the coach's table or the printed report.
    const byBand = { red: [] as AthleteListItem[], amber: [] as AthleteListItem[], green: [] as AthleteListItem[] };
    for (const a of population) {
      if (a.latestBand === 'red' || a.latestBand === 'amber' || a.latestBand === 'green') {
        byBand[a.latestBand].push(a);
      }
    }
    // Worst first, and inside a band the higher instrument reading first, so the
    // order is stable and the top of the list is always the strongest case.
    const rank = (a: AthleteListItem) => (a.injuryRiskIndex ?? -1);
    for (const k of ['red', 'amber', 'green'] as const) {
      byBand[k].sort((x, y) => rank(y) - rank(x) || x.name.localeCompare(y.name));
    }
    const needsClinician = [...byBand.red, ...byBand.amber].slice(0, 6);

    return {
      screened: screened.length,
      unscreened: population.length - screened.length,
      injured: population.filter((a) => a.isInjured).length,
      bySport,
      topRisk,
      bandCounts: { red: byBand.red.length, amber: byBand.amber.length, green: byBand.green.length },
      needsClinician,
      avgTotal: mean((a) => a.overallActivityScore),
      avgRisks: mean((a) => a.injuryRiskIndex),
    };
  }, [athletes, population]);

  // Autocomplete for the events editor: curated seeds for the selected athlete's
  // sport plus every event already used in that sport.
  const eventSuggestions = useMemo(() => {
    if (!selectedAthlete) return [];
    const set = new Set<string>(disciplinesForSport(selectedAthlete.sport));
    athletes.forEach((a) => { if (a.sport === selectedAthlete.sport) (a.disciplines ?? []).forEach((d) => set.add(d)); });
    return Array.from(set).sort();
  }, [selectedAthlete, athletes]);

  // Re-pull the athlete after a clinician sets or clears the risk band, so the
  // hero, the alert banner and the screening history all follow the new
  // effective band in one pass. ClinicianBandOverride owns the PATCH itself.
  async function reloadSelectedAthlete() {
    if (!selectedId) return;
    const a = await api.get<AthleteFull>(`/athletes/${selectedId}`);
    setSelectedAthlete(a);
    // Declaring an athlete injured rebuilds their cohort's norm, which re-scores
    // EVERY athlete in it — so the roster's bands beside us are stale too, not
    // just this one's. Refreshed quietly; a failure here must not surface as if
    // the save failed, because it did not.
    try {
      setAthletes(await api.get<AthleteListItem[]>('/athletes'));
    } catch { /* list keeps its current values until the next load */ }
  }

  // Screening-derived rendering uses `view` — the picked PAST screening if one is
  // selected, else the athlete's latest live data. Identity fields keep using
  // selectedAthlete. `selectedAthlete && view` in the detail guard narrows view.
  const view = picked ?? selectedAthlete;

  // THE WEAKER SIDE, IN THE HERO (UAT C3, CPYH, §170). Asked for the biggest
  // concern and whether one side is weaker, the clinician could not tell where
  // the record answers that until shown the HoloMotion Screening section. The
  // radar list beside this already names the regions; the side lived only in
  // the symmetry table far below. The largest gap is quoted here and the full
  // table is one link away. Below BALANCED_WITHIN (3) the server already calls
  // a region balanced, so nothing is invented for a small gap.
  const sideFinding = useMemo(() => {
    const rows = (view?.screening?.lateralSymmetry ?? []).filter((r) => r.weaker !== 'Balanced' && r.gap !== null);
    return rows.length ? rows.reduce((a, b) => ((b.gap ?? 0) > (a.gap ?? 0) ? b : a)) : null;
  }, [view]);

  return (
    <DashboardLayout allowedRoles={['medical']} requiredPermission="viewRecords" title="Medical Dashboard">
      <div className={`medical-shell${railOpen ? '' : ' medical-shell--folded'}`}>
        {/* ── Left rail ───────────────────────────────────────────────────── */}
        <aside className={`medical-rail${railOpen ? '' : ' medical-rail--folded'}`}>
          {/* The control is rendered in BOTH states and keeps one accessible
              name, so a screen-reader user gets a labelled expand/collapse
              toggle rather than two different buttons appearing and vanishing.
              aria-controls points at the region it governs. */}
          <button
            type="button"
            className="rail-fold"
            onClick={() => {
              const next = !railOpen;
              setRailOpen(next);
              if (next) requestAnimationFrame(() => searchRef.current?.focus());
            }}
            aria-expanded={railOpen}
            aria-controls="medical-rail-body"
            title={railOpen ? 'Hide the athlete list' : 'Search athletes (/)'}
          >
            <span aria-hidden>{railOpen ? '«' : '⌕'}</span>
            <span className={railOpen ? 'sr-only' : 'rail-fold-label'}>
              {railOpen ? 'Hide the athlete list' : 'Search'}
            </span>
          </button>

          {/* Folded, the contents are REMOVED rather than hidden with CSS. A
              display:none search box is unreachable but a visually-hidden one
              is still a tab stop and still announced, which would put four
              filters and sixty athletes in the tab order of a screen the
              clinician folded away. */}
          {!railOpen ? null : (
          <div id="medical-rail-body" className="medical-rail-body">
          <div className="medical-rail-search">
            <div className="rail-search-box">
              <input
                id="med-search"
                ref={searchRef}
                type="search"
                placeholder="Search name or IC…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={onSearchKeyDown}
                autoComplete="off"
                className="medical-rail-search-input"
                aria-label="Search athletes by name or IC number"
                aria-describedby="med-search-help"
                role="combobox"
                aria-expanded={hits.length > 0}
                aria-controls="med-rail-list"
                aria-activedescendant={hits[cursor] ? `athlete-opt-${hits[cursor].athlete.athleteId}` : undefined}
              />
              {search ? (
                <button
                  type="button"
                  className="rail-search-clear"
                  aria-label="Clear search"
                  onClick={() => { setSearch(''); searchRef.current?.focus(); }}
                >
                  ×
                </button>
              ) : (
                // The shortcut is only advertised while it is the thing to do;
                // once there is text in the box the clear button takes the slot.
                <kbd className="rail-search-kbd" aria-hidden>/</kbd>
              )}
            </div>
            <p id="med-search-help" className="sr-only">
              Type a name in any order, or an IC number with or without dashes.
              Use the up and down arrows to move through results and Enter to open one.
            </p>
            <div className="medical-rail-filters">
              <select
                value={filterSport}
                onChange={(e) => { setFilterSport(e.target.value); setFilterDiscipline(''); }}
                aria-label="Filter by sport"
              >
                <option value="">All Sports</option>
                {sports.map((s) => (<option key={s} value={s}>{s}</option>))}
              </select>
              <select
                value={filterProgramme}
                onChange={(e) => setFilterProgramme(e.target.value)}
                aria-label="Filter by programme"
              >
                <option value="">All Programmes</option>
                {programmes.map((p) => (<option key={p} value={p}>{p}</option>))}
              </select>
              <select
                value={filterGender}
                onChange={(e) => setFilterGender(e.target.value)}
                aria-label="Filter by gender"
              >
                <option value="">All Genders</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
              {/* Event filter appears once a sport with events on record is selected. */}
              {eventOptions.length > 0 && (
                <select
                  value={filterDiscipline}
                  onChange={(e) => setFilterDiscipline(e.target.value)}
                  aria-label="Filter by event"
                >
                  <option value="">All Events</option>
                  {eventOptions.map((d) => (<option key={d} value={d}>{d}</option>))}
                </select>
              )}
            </div>
            <div className="medical-rail-count">
              <span>
                {loadingList
                  ? 'Loading…'
                  : `${hits.length} athlete${hits.length === 1 ? '' : 's'}${search ? ' matched' : ''}`}
              </span>
              {/* The dropdowns sit above and read "All Sports" whether or not
                  they are doing anything, so an empty rail looks like an empty
                  roster. This says how many filters are actually narrowing it
                  and undoes them in one click. */}
              {activeFilters > 0 && (
                <button type="button" className="rail-filter-chip" onClick={clearFilters}>
                  {activeFilters} filter{activeFilters === 1 ? '' : 's'} · clear
                </button>
              )}
            </div>
          </div>

          <div className="medical-rail-list" id="med-rail-list" ref={listRef} role="listbox" aria-label="Athletes">
            {loadingList ? (
              <p className="text-muted" style={{ padding: 12 }}>Loading roster…</p>
            ) : listError ? (
              <div role="alert" className="alert alert-error">{listError}</div>
            ) : hits.length === 0 ? (
              // Say which of the two things emptied the list, because the fix
              // differs: retype the name, or drop a filter.
              <div className="rail-empty">
                <p className="text-muted" style={{ margin: 0 }}>
                  {search ? <>No athlete matches <strong>{search}</strong>.</> : 'No athletes match your filters.'}
                </p>
                {search && activeFilters > 0 && (
                  <p className="text-muted" style={{ margin: '6px 0 0', fontSize: 'var(--fs-sm)' }}>
                    {activeFilters} filter{activeFilters === 1 ? ' is' : 's are'} also narrowing the roster.
                  </p>
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  {search && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => { setSearch(''); searchRef.current?.focus(); }}>
                      Clear search
                    </button>
                  )}
                  {activeFilters > 0 && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}>Clear filters</button>
                  )}
                </div>
              </div>
            ) : (
              hits.map((h, i) => {
                const a = h.athlete;
                return (
                  <button
                    key={a.athleteId}
                    id={`athlete-opt-${a.athleteId}`}
                    data-idx={i}
                    type="button"
                    className={`athlete-row${selectedId === a.athleteId ? ' active' : ''}${i === cursor && search ? ' cursor' : ''}`}
                    onClick={() => setSelectedId(a.athleteId)}
                    onMouseEnter={() => setCursor(i)}
                    role="option"
                    aria-selected={selectedId === a.athleteId}
                  >
                    <span className="athlete-row-avatar">{getInitials(a.name)}</span>
                    <span className="athlete-row-info">
                      <span className="athlete-row-name">
                        <MarkedText segments={h.nameSegments} fallback={a.name} />
                        {/* Two athletes on this roster can share a name and not a
                            record. Marking the row is the only thing standing
                            between the clinician and the wrong person's scores. */}
                        {h.ambiguous && (
                          <span className="athlete-row-dupe" title="Another athlete in these results has the same name — check the IC">
                            shared name
                          </span>
                        )}
                      </span>
                      <span className="athlete-row-meta">
                        {a.sport ?? '—'} · <MarkedText segments={h.idSegments} fallback={a.athleteId} />
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
          </div>
          )}
        </aside>

        {/* ── Right pane ──────────────────────────────────────────────────── */}
        <section className="medical-pane">
          {/* BACK TO THE QUEUE (§107, moved to the top in §163). The worklist is
              the page a clinician works FROM: open an athlete, decide, come back
              for the next. Offered whether or not a decision was recorded —
              leaving without one is a legitimate outcome, and a control that
              appeared only after a decision would read as a gate. Rendered from
              the moment a record is SELECTED, not once it has loaded: a record
              that fails to load used to leave no visible way out at all. */}
          {selectedId && (
            <BackBar
              label="Back to worklist"
              onBack={() => setSelectedId(null)}
              current={selectedAthlete?.athleteId === selectedId ? selectedAthlete.name : null}
              secondary={fromSport ? {
                href: `/medical/sport-assessment${paramSearch('sport', fromSport)}`,
                label: `Back to ${fromSport} assessment`,
              } : null}
            />
          )}
          {!selectedId ? (
            /* Empty state — clinician's natural entry points */
            <>
              {scope && (
                <div role="status" className="alert alert-info" style={{ marginBottom: 16 }}>
                  Showing <strong>{scope.label}</strong> only ({scope.ids.size} athlete{scope.ids.size === 1 ? '' : 's'}).{' '}
                  <button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}>Show everyone</button>
                </div>
              )}
              {/* The same two figures the admin and coach dashboards open on, so
                  every role starts from one headline (JC, 2026-09-04). */}
              {!loadingList && roster.screened > 0 && (
                <HeadlineScores
                  subject={scope ? scope.label : 'Institute'}
                  totalScore={roster.avgTotal}
                  exerciseRisks={roster.avgRisks}
                  scope={`averaged over ${roster.screened} screened athlete`
                    + `${roster.screened === 1 ? '' : 's'}`
                    + `${roster.unscreened ? ` · ${roster.unscreened} never screened` : ''}`}
                />
              )}

              {/* The worklist comes FIRST on the landing pane: the clinician's
                  question is "who do I see next", and the roster groups below
                  answer "who is there". Opening an entry selects the athlete,
                  so the panel hands off to the existing detail view rather than
                  becoming a second one. */}
              <DecisionPanel onOpenAthlete={(id) => setSelectedId(id)} onlyIds={scope?.ids ?? null} onlyLabel={scope?.label} />

              <div className="card medical-empty-hero">
                <h2 className="medical-empty-hero-title">Pick an athlete to begin</h2>
                <p className="text-muted medical-empty-hero-hint">
                  Search the rail on the left, or jump in via the quick-access groups below.
                </p>
              </div>

              <div className="stat-grid stat-grid--pairs">
                <div className="stat-tile">
                  <div className="stat-tile-label">{scope ? 'Athletes in this filter' : 'Athletes on roster'}</div>
                  <div className="stat-tile-value">{loadingList ? '…' : population.length}</div>
                  <div className="stat-tile-delta">{loadingList ? '' : scope ? `of ${athletes.length} on the roster` : `across ${sports.length} sports`}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-tile-label">Screened</div>
                  <div className="stat-tile-value">{loadingList ? '…' : roster.screened}</div>
                  <div className="stat-tile-delta">have a HoloMotion report</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-tile-label">Not yet screened</div>
                  <div className="stat-tile-value">{loadingList ? '…' : roster.unscreened}</div>
                  <div className="stat-tile-delta">need a first assessment</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-tile-label">Flagged injured</div>
                  <div className="stat-tile-value">{loadingList ? '…' : roster.injured}</div>
                  <div className="stat-tile-delta">left out of group averages</div>
                </div>
              </div>

              {roster.bySport.length > 0 && (
                <div className="card" style={{ marginBottom: 20 }}>
                  <h3 className="quick-heading">Jump to a squad</h3>
                  <div className="quick-chips">
                    {roster.bySport.map(([sport, n]) => (
                      <button
                        key={sport}
                        type="button"
                        className="quick-chip"
                        onClick={() => { setFilterSport(sport); searchRef.current?.focus(); }}
                      >
                        {sport}<span className="quick-chip-n">{n}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* The clinician's own watchlist. FIRST among the quick groups:
                  everything else on this pane is the system telling the reader
                  who to look at, and this is the reader's own answer to that
                  question. It is only rendered when they have starred somebody —
                  an empty card explaining a feature nobody is using is clutter
                  on the screen a clinician opens every day. */}
              {watchRows.length > 0 && (
                <div className="card">
                  <h3 className="quick-heading">Your watchlist</h3>
                  <p className="text-muted quick-sub">
                    Private to your account — not part of anyone&rsquo;s record.
                  </p>
                  <ul className="quick-list">
                    {watchRows.map((a) => (
                      <li key={a.athleteId}>
                        <button type="button" onClick={() => setSelectedId(a.athleteId)}>
                          <span className="quick-list-name">{a.name}</span>
                          <span className="quick-list-meta">
                            {a.sport}
                            {a.isInjured ? ' · flagged injured' : ''}
                          </span>
                          <span className="quick-list-score" aria-hidden="true">{'★'}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* The cohort verdict for the whole roster. Above "Highest
                  exercise risk" deliberately: that card is the instrument's
                  reading, this is the system's answer, and the answer is what a
                  clinician acts on. */}
              {!loadingList && (roster.bandCounts.red + roster.bandCounts.amber + roster.bandCounts.green) > 0 && (
                <div className="card">
                  <h3 className="quick-heading">Who SPIRiT&rsquo;s verdict flags</h3>
                  <p className="text-muted quick-sub">
                    Against their own comparison group, overrides applied.
                    Never-screened counted apart, above.
                  </p>
                  <div className="band-summary">
                    {(['red', 'amber', 'green'] as const).map((b) => (
                      <span key={b} className="band-summary-item">
                        <span aria-hidden="true" className="band-summary-glyph" style={{ color: BAND_COLOR[b] }}>
                          {BAND_GLYPH[b]}
                        </span>
                        <strong>{roster.bandCounts[b]}</strong>
                        {' '}
                        {BAND_LABEL[b]}
                      </span>
                    ))}
                  </div>
                  {roster.needsClinician.length > 0 ? (
                    <ul className="quick-list" style={{ marginTop: 12 }}>
                      {roster.needsClinician.map((a) => (
                        <li key={a.athleteId}>
                          <button type="button" onClick={() => setSelectedId(a.athleteId)}>
                            <span className="quick-list-name">{a.name}</span>
                            <span className="quick-list-meta">
                              {a.sport}
                              {a.isInjured ? ' · flagged injured' : ''}
                            </span>
                            <span
                              className="quick-list-score"
                              style={{ background: BAND_BG[a.latestBand as 'red' | 'amber'], color: BAND_COLOR[a.latestBand as 'red' | 'amber'] }}
                            >
                              {BAND_SHORT[a.latestBand as 'red' | 'amber']}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted" style={{ margin: '12px 0 0', fontSize: 'var(--fs-sm)' }}>
                      {/* Not "all clear": §33 — a screening cannot certify the absence
                          of injury, so the wording reports the finding, not the athlete. */}
                      No athlete is currently above the low band. This says nothing was
                      flagged, not that nobody is at risk.
                    </p>
                  )}
                </div>
              )}

              {roster.topRisk.length > 0 && (
                <div className="card">
                  <h3 className="quick-heading">Highest exercise risk</h3>
                  <p className="text-muted quick-sub">
                    HoloMotion&rsquo;s printed score, highest first —
                    <strong> the instrument&rsquo;s reading, not SPIRiT&rsquo;s verdict</strong>.
                  </p>
                  <ul className="quick-list">
                    {roster.topRisk.map((a) => {
                      const band = riskBand(a.injuryRiskIndex as number, INSTRUMENT_BANDS);
                      return (
                        <li key={a.athleteId}>
                          <button type="button" onClick={() => setSelectedId(a.athleteId)}>
                            <span className="quick-list-name">{a.name}</span>
                            <span className="quick-list-meta">{a.sport}</span>
                            <span
                              className="quick-list-score"
                              style={{ background: band.color, color: band.ink }}
                            >
                              {a.injuryRiskIndex} · {band.label}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </>
          ) : loadingSelected ? (
            <p className="text-muted">Loading athlete details…</p>
          ) : selectedError ? (
            <div role="alert" className="alert alert-error">{selectedError}</div>
          ) : selectedAthlete && view ? (
            <>
              {/* Athlete header card */}
              {/* ── IDENTITY, VERDICT AND THE RADAR IN ONE GLANCE (§128) ──────
                  Three cards became one row. The name hero and the status hero
                  were stacked and said overlapping things — who this is, then
                  what their band is — so the first screenful was two headers.
                  The band now TINTS the identity card and the rating sits
                  inside it, and the radar moves alongside rather than below,
                  which it can do because §127 put its explanation behind a
                  toggle and freed the column. */}
              <div className={`medical-hero-row medical-hero-row--${view.screening?.effectiveBand ?? 'none'}`}>
              {/* THE LEFT COLUMN IS A STACK, NOT ONE CARD (2026-10-08, JC, §143).
                  Measured: the identity card is 236px and the radar beside it is
                  525px, so the row carried 289px of dead space — the gap JC
                  pointed at. §137 already tried closing it by STRETCHING the
                  identity card and that was worse (a 230px wash of empty tint
                  reads as a panel that failed to load), so the answer is to put
                  something real there instead.

                  Injury status is the right something: it is a clinician-set
                  fact about WHO THIS ATHLETE CURRENTLY IS — roster identity, not
                  screening analysis — so it belongs beside the identity card
                  rather than below the whole hero. It already rendered
                  immediately after this row, so reading order barely moves, and
                  §128's rule is untouched because this is not the band decision. */}
              <div className="medical-hero-left">
              <div className="card medical-id-card" style={{ marginBottom: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <div style={{
                    width: 64, height: 64, borderRadius: '50%',
                    background: 'var(--brand-navy)', color: 'white',
                    display: 'grid', placeItems: 'center',
                    fontSize: 'var(--fs-xl)', fontWeight: 600,
                  }}>
                    {getInitials(selectedAthlete.name)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <h2 style={{ margin: 0 }}>{selectedAthlete.name}</h2>
                    <div className="text-muted" style={{ fontSize: 'var(--fs-md)' }}>
                      {selectedAthlete.athleteId} · {selectedAthlete.sport} ·{' '}
                      {selectedAthlete.programme ?? selectedAthlete.program} ·{' '}
                      {selectedAthlete.age ? `${selectedAthlete.age}y` : '—'}{' '}·{' '}
                      {selectedAthlete.gender ?? '—'}
                    </div>
                    {/* THE VERDICT, INSIDE THE IDENTITY CARD (§128). This was a
                        separate hero card directly beneath, so the first screenful
                        was two headers saying overlapping things. Compact rather
                        than the hero form: the card is already headed by the
                        athlete's name, and a second large heading inside it would
                        be the stacking problem again at one level down.
                         is explicit and pinned by
                        app/pageWiring.test.ts — the prop DEFAULTS to staff, so an
                        omission here reads as correct English addressed to the
                        wrong person. */}
                    <div className="medical-id-verdict">
                      <OverallRiskBadge
                        screening={view.screening}
                        compact
                        labelled
                        audience="staff"
                        historical={!!picked}
                      />
                    </div>
                    <div style={{ marginTop: 8 }}>
                      {!editingEvents ? (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          {(selectedAthlete.disciplines ?? []).map((d) => (<span key={d} className="badge-low">{d}</span>))}
                          {(selectedAthlete.disciplines?.length ?? 0) === 0 && (
                            <span className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>No events</span>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => { setEventDraft(selectedAthlete.disciplines ?? []); setEditingEvents(true); }}
                          >
                            Edit events
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 480 }}>
                          <TagCombobox
                            values={eventDraft}
                            suggestions={eventSuggestions}
                            onChange={setEventDraft}
                            placeholder="Choose an existing event or type a new one"
                            ariaLabel="Events"
                          />
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn-gold btn-sm" onClick={saveEvents} disabled={eventsSaving}>
                              {eventsSaving ? 'Saving…' : 'Save events'}
                            </button>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingEvents(false)} disabled={eventsSaving}>Cancel</button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                {/* THE ACTIONS MOVED OUT OF THE IDENTITY ROW (JC, §137).
                      Beside the name they took roughly half the card's width, so
                      "Adam Karim" wrapped to two lines and the IC/sport/programme
                      line to four — in a card with empty space below it. They are
                      a footer row now: full width, one line, and the identity
                      block gets the width it needed all along.
                      `.medical-id-actions` is in globals.css; the self-
                      contradictory flexShrink:0-with-flexWrap that used to be
                      here is gone with the inline style. */}
                  <div className="medical-id-actions">
                    {selectedAthlete.screening && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={downloadIndividualReport}
                        disabled={pdfBusy !== ''}
                      >
                        {pdfBusy === 'ind' ? 'Preparing…' : 'Download PDF'}
                      </button>
                    )}
                    {selectedAthlete.sport && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={downloadTeamReport}
                        disabled={pdfBusy !== ''}
                        title={`Team screening report for ${selectedAthlete.sport}`}
                      >
                        {pdfBusy === 'team' ? 'Preparing…' : 'Team PDF'}
                      </button>
                    )}
                </div>
                {pdfError && <div role="alert" className="alert alert-error" style={{ marginTop: 12, marginBottom: 0 }}>{pdfError}</div>}
              </div>

              <InjuryStatusControl
                athleteId={selectedAthlete.athleteId}
                isInjured={selectedAthlete.isInjured}
                injuryNote={selectedAthlete.injuryNote}
                injuryBy={selectedAthlete.injuryBy}
                injuryAt={selectedAthlete.injuryAt}
                onSaved={reloadSelectedAthlete}
              />
              </div>

              {/* The sport-aware screening detail sits BELOW the hero now — it
                  explains the band rather than competing with it. See the
                  rationale in ScreeningAlertBanner.tsx. */}

              {/* PRIMARY risk signal — cohort-normed HoloMotion indicator (a
                  full-width verdict banner) with the clinician override beneath
                  it, then the risk radar below (mirrors the athlete dashboard;
                  a full-width hero avoids the dead gap a "Safe" athlete's short
                  hero left beside the taller radar). This is the only risk
                  verdict on the dashboard: the ACWR / composite training-load
                  hero was removed 2026-07-16, and Activity Tracking (Module 1
                  — sRPE logging, the sole training-load input) plus the
                  recovery-baseline card and prevention-insight card that
                  depended on it were fully retired 2026-07-20. `lib/risk.ts`
                  is kept (locked decision, MASTER_CLARIFICATIONS §12) but has
                  no live callers left on this page — see
                  docs/fyp/ACWR_REBUILD.md for the model's own history. */}
              <div className="card" style={{ marginTop: 0 }}>
                <CardHead
                  title="Risk Indicators"
                  sub="Closer to the centre is better"
                  info={(
                    <InfoTip label="How to read this chart">
                      <p>
                        Each spoke is one exercise-risk indicator from the athlete&apos;s
                        HoloMotion screening. <strong>Closer to the centre is better.</strong>
                      </p>
                      <p>
                        The shaded field is the athlete&apos;s <strong>Elevated cutoff</strong>
                        {' '}per region, tightened where the region is sport-critical. It is a
                        risk cut-off and <strong>not</strong> the group average — half a squad
                        is not expected to sit outside it. The gold line is this athlete; where
                        the line leaves the field, that spoke is over and its point is drawn
                        larger and red.
                      </p>
                      <p>
                        The field is deliberately neutral rather than green: the Watch band sits
                        inside this boundary, so a coloured &ldquo;safe zone&rdquo; would read as
                        a clearance for athletes who need attention. Exact values are on the
                        screening panel below.
                      </p>
                    </InfoTip>
                  )}
                />
                <div style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 420px', minWidth: 'min(300px, 100%)', maxWidth: 520 }}>
                    {/* 250, not the 320 default (JC, §137). This chart shares a
                        row with the identity card and the breach list; at 320 it
                        set the height of the whole hero and left white space
                        beside both. Still well above the point where the eight
                        spoke labels stop being readable — checked on screen. */}
                    <RiskRadar
                      labels={RADAR_LABELS}
                      values={riskRadarSeries(view.risks)}
                      thresholds={highThresholdsFor(selectedAthlete.sport)}
                      onReadout={setRadarRows}
                      height={215}
                    />
                  </div>
                  <div style={{ flex: '1 1 260px', minWidth: 240 }}>
                    {/* WHICH SPOKES ARE OVER, AS A SENTENCE (§127). The chart is a
                        shape; "Shoulder is 4 over" is a sentence, and a clinician
                        deciding who to assess needs the sentence. It existed only
                        inside a hover tooltip — invisible on a touch screen and
                        invisible in a screenshot pasted into a case note. */}
                    {radarOver.length > 0 ? (
                      <div className="radar-breach">
                        <h3 className="radar-breach-head">
                          {radarOver.length} over the Elevated cutoff
                        </h3>
                        <ul>
                          {radarOver.map((r) => (
                            <li key={r.label}>
                              <span className="radar-breach-name">{r.label}</span>
                              <span className="radar-breach-gap">
                                {r.value} vs {r.threshold}
                                {' '}
                                <strong>+{r.over}</strong>
                              </span>
                            </li>
                          ))}
                        </ul>
                        <p className="radar-breach-note">
                          Over the cutoff is a reason to examine, not a diagnosis.
                        </p>
                      </div>
                    ) : (
                      <p className="radar-breach-none">
                        {/* The §33 wording, not "all clear": a screening that cannot
                            predict injury cannot certify its absence. */}
                        <strong>No indicator is over its Elevated cutoff.</strong> That is the
                        absence of a flag on this screening, not a clearance.
                      </p>
                    )}
                    {sideFinding && (
                      <p className="radar-side">
                        <strong>Weaker side:</strong> {sideFinding.label},{' '}
                        {sideFinding.weaker.toLowerCase()} side ({sideFinding.gap} points lower)
                      </p>
                    )}
                    <p className="radar-more">
                      <JumpLink to="holomotion-screening">Full detail in HoloMotion Screening ↓</JumpLink>
                    </p>
                    {picked ? (
                      <p className="radar-note text-muted">
                        This is the screening selected above, not the athlete&apos;s current
                        position — switch back to the latest to record an assessment.
                      </p>
                    ) : selectedAthlete.screening?.screeningId ? (
                      <p className="radar-note text-muted">
                        {/* UAT C5 (NMJ, §170): this named "Clinical assessment" while the
                            first card beneath it was headed "Clinical response". Both now
                            sit together at the end, and each is named by its heading — the
                            response only on amber/red, the only bands that render it. */}
                        Once you have examined the athlete, set their status in{' '}
                        <strong>Clinical assessment</strong>
                        {['red', 'amber'].includes(selectedAthlete.screening.effectiveBand ?? '')
                          ? <> and record what you did in <strong>Clinical response</strong>.</>
                          : '.'}{' '}
                        <JumpLink to="clinical-decision">Go to the decision ↓</JumpLink>
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
              </div>

              <ScreeningDatePicker athleteId={selectedAthlete.athleteId} onPick={setPicked} />

              {/* Watch toggle. Sits with the clinician's other affordances rather
                  than in the athlete rail, because a row there is itself a
                  <button> and nesting one inside it is invalid markup and
                  unreachable by keyboard. */}
              <div className="watch-toggle-row">
                <button
                  type="button"
                  className={`btn btn-sm ${watchIds.includes(selectedAthlete.athleteId) ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => toggleWatch(selectedAthlete.athleteId)}
                  disabled={watchBusy}
                  aria-pressed={watchIds.includes(selectedAthlete.athleteId)}
                >
                  <span aria-hidden="true">{watchIds.includes(selectedAthlete.athleteId) ? '★' : '☆'}</span>
                  {' '}
                  {watchIds.includes(selectedAthlete.athleteId) ? 'On your watchlist' : 'Add to watchlist'}
                </button>
                <span className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>
                  {/* Says what it is NOT, because a star on a clinical record
                      invites the reading that it means something about the
                      athlete. It is a private note about the reader. */}
                  Your own shortcut list — private to you, and not part of the athlete&rsquo;s record.
                </span>
              </div>

              {/* Injury status MOVED into the hero row's left column (§143) —
                  it fills the 289px of dead space measured beside the radar, and
                  it belongs with identity rather than after the analysis. */}
              {/* Which regions sit behind an amber/red band. Renders nothing
                  when the athlete is green overall. Sits between the verdict and
                  the radar overview: verdict → why → overview → detail. */}
              <ScreeningAlertBanner
                risks={view.risks}
                sport={selectedAthlete.sport}
                band={view.screening?.effectiveBand}
                audience="staff"
                historical={!!picked}
              />


              {/* HoloMotion screening — the athlete's latest report read
                  against its thresholds (gauges + indicator strips + muscle
                  flags), embedded here instead of a separate screening page. */}
              <div style={{ marginTop: 20 }} id="holomotion-screening" className="jump-target">
                {/* subitems live only on `.screening` (never duplicated onto
                    the flat athlete row), so they're merged in here. */}
                <ScreeningPanel athlete={{ ...selectedAthlete, ...view, subitems: view.screening?.subitems }} showTrainingFocus={false} historical={!!picked} />
              </div>

              {/* The athlete against their own squad. Restores the sport-level
                  comparison the medical view lost with the injury log, from
                  screening data instead (Dr Thung 2026-04-24, 13:00). */}
              <div style={{ marginTop: 20 }}>
                <SportContext athleteId={selectedAthlete.athleteId} />
              </div>

              {/* Report-to-report progress — the on-screen counterpart of the
                  individual PDF's progress section. */}
              <div style={{ marginTop: 20 }}>
                {/* Medical/admin only — the athlete and coach views mount the
                    same component without this, so they read history but
                    cannot change which screening counts as current. */}
                <ScreeningHistory athleteId={selectedAthlete.athleteId} canReinstate />
              </div>

              <div className="card" style={{ marginTop: 20, marginBottom: 20 }}>
                <div className="card-header">
                  <div>
                    <h2 className="card-title" style={{ marginBottom: 0 }}>Muscle Assessment Map</h2>
                    <span className="card-sub">L = left · R = right · B = both</span>
                  </div>
                </div>
                <BodyMap
                  myodynamia={view.myodynamia ?? []}
                  tension={view.tension ?? []}
                  subitems={view.screening?.subitems}
                  historical={!!picked}
                />
              </div>

              {/* ── THE DECISION COMES AFTER THE ANALYSIS (§128) ───────────────
                  These two sat directly under the hero, ABOVE the screening
                  panel and the muscle map — so the page offered a verdict
                  before showing the evidence for it. JC: a decision is
                  completed "after their assessment of the athlete's HoloMotion
                  analysis". Reading order is now read → examine → decide, and
                  the override is the only control that moves an athlete
                  between bands. */}
              {/* Clinical override acts on the LATEST screening only — hidden
                  while viewing a past screening (you can't re-band history). */}
              {/* NO EYEBROW ON THE DECISION ZONE, and that was tried first
                  (§137). A SectionHeading reading "Clinical assessment" sat
                  directly above a card titled "Clinical assessment" — the same
                  words twice, which is noise rather than emphasis. The gold rule
                  and the lifted surface carry it; the card's own title is the
                  heading. */}
              {!picked && selectedAthlete.screening?.screeningId && (
                <div className="decision-zone" id="clinical-decision">
                <ClinicianBandOverride
                  screeningId={selectedAthlete.screening.screeningId}
                  systemBand={selectedAthlete.screening.overallBand}
                  effectiveBand={selectedAthlete.screening.effectiveBand}
                  overrideBand={selectedAthlete.screening.overrideBand}
                  overrideNote={selectedAthlete.screening.overrideNote}
                  overrideBy={selectedAthlete.screening.overrideBy}
                  overrideAt={selectedAthlete.screening.overrideAt}
                  onSaved={reloadSelectedAthlete}
                />
                {/* The AUDITED response, beneath the override (§107). It had been
                    left near the top when §128 moved the override to the end, so the
                    page asked "what did you do?" before showing the screening. */}
                <EscalationResponse
                  screeningId={selectedAthlete.screening.screeningId}
                  band={selectedAthlete.screening.effectiveBand}
                  outcome={selectedAthlete.screening.responseOutcome ?? null}
                  by={selectedAthlete.screening.responseBy ?? null}
                  at={selectedAthlete.screening.responseAt ?? null}
                  onSaved={reloadSelectedAthlete}
                />
                </div>
              )}
            </>
          ) : null}
        </section>
      </div>
    </DashboardLayout>
  );
}
