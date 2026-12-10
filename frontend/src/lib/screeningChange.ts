// "Is this athlete better or worse since the previous screening?" — UAT task C4,
// answered in words (DESIGN_DECISIONS §171).
//
// The history card answered a different question. Its trend panels and its
// "Change since first" row both compare the NEWEST screening with the FIRST, so a
// tester asked about the previous one had to work it out from the table. And with
// a single screening the card said so only in small print at the bottom.
//
// Two scores, because they are the two printed on the report in the clinician's
// hand (§21): Total Score (higher is better) and Exercise Risks (lower is better).
// A move smaller than the detectable-change limit is "no real change", never a
// small improvement — the same rule the panels use.
import { toNum } from './num';

export type ChangeWord = 'better' | 'worse' | 'no real change';

export interface ScoreChange {
  key: 'totalScore' | 'exerciseRisks';
  label: string;
  from: number;
  to: number;
  delta: number;
  word: ChangeWord;
}

const SCORES = [
  { key: 'totalScore', label: 'Total Score', higherBetter: true },
  { key: 'exerciseRisks', label: 'Exercise Risks', higherBetter: false },
] as const;

/**
 * `rows` newest first, as the API returns them. Returns null when there is no
 * previous screening to compare with. `limitFor` gives the detectable-change
 * limit per score key; the caller supplies the programme's (measured or assumed).
 */
export function sincePrevious(
  rows: Array<Record<string, unknown>>,
  limitFor: (key: string) => number,
): ScoreChange[] | null {
  if (rows.length < 2) return null;
  const [now, prev] = rows;
  const out: ScoreChange[] = [];
  for (const s of SCORES) {
    const from = toNum(prev[s.key]);
    const to = toNum(now[s.key]);
    if (from === null || to === null) continue;
    const delta = +(to - from).toFixed(1);
    const gain = s.higherBetter ? delta : -delta;
    const limit = limitFor(s.key);
    const word: ChangeWord = gain >= limit ? 'better' : gain <= -limit ? 'worse' : 'no real change';
    out.push({ key: s.key, label: s.label, from, to, delta, word });
  }
  return out;
}
