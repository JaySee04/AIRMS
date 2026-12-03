// Per-sport competition-event SEED SUGGESTIONS ("disciplines"). Events are NOT a
// fixed catalogue — the import combobox lets an operator type any new event or
// pick one already on record (GET /api/athletes/meta/disciplines), and the DB
// stores free strings (athlete_disciplines table). This map only pre-populates
// the autocomplete for sports we ship suggestions for (badminton, ISN's
// showcase) so the first import doesn't start from an empty list. Adding more
// suggestions here is optional polish, never required to record an event.
const RACKET_EVENTS = [
  "Men's Singles",
  "Women's Singles",
  "Men's Doubles",
  "Women's Doubles",
  'Mixed Doubles',
];

export const SPORT_DISCIPLINES: Record<string, string[]> = {
  // The racket/pair sports share the Singles/Doubles/Mixed structure. These are
  // only autocomplete seeds — operators can still add any other event.
  Badminton: RACKET_EVENTS,
  Tennis: RACKET_EVENTS,
  'Table Tennis': RACKET_EVENTS,
  Squash: RACKET_EVENTS,
  // UAT (TSH, Athletics coach, §170): "for athletics sport need to specify with
  // event". ISN's records carry no events for Athletics, so the squad could not
  // be split; these seed the picker medical staff use to add them.
  Athletics: [
    'Sprints', 'Hurdles', 'Middle Distance', 'Long Distance', 'Race Walk',
    'High Jump', 'Pole Vault', 'Long Jump', 'Triple Jump',
    'Shot Put', 'Discus Throw', 'Hammer Throw', 'Javelin Throw', 'Combined Events',
  ],
};

export function disciplinesForSport(sport: string | null | undefined): string[] {
  if (!sport) return [];
  return SPORT_DISCIPLINES[sport] ?? [];
}
