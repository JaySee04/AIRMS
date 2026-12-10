import { sincePrevious } from './screeningChange';

// UAT C4 (§171): "better or worse since the PREVIOUS screening". Rows arrive
// newest first, and the comparison must be newest vs the one before it — not
// vs the first, which is what the trend panels draw.
const limit = () => 2;

describe('sincePrevious', () => {
  it('declines with a single screening rather than inventing a change', () => {
    expect(sincePrevious([{ totalScore: 70, exerciseRisks: 20 }], limit)).toBeNull();
  });

  it('compares the newest with the one before it, not with the first', () => {
    const rows = [
      { totalScore: 76, exerciseRisks: 15 }, // newest
      { totalScore: 72, exerciseRisks: 18 }, // previous
      { totalScore: 50, exerciseRisks: 40 }, // first
    ];
    const out = sincePrevious(rows, limit)!;
    expect(out.map((c) => [c.key, c.from, c.to])).toEqual([
      ['totalScore', 72, 76],
      ['exerciseRisks', 18, 15],
    ]);
  });

  it('reads Exercise Risks the right way up: falling is better', () => {
    const out = sincePrevious([{ exerciseRisks: 12 }, { exerciseRisks: 20 }], limit)!;
    expect(out[0].word).toBe('better');
    const worse = sincePrevious([{ exerciseRisks: 20 }, { exerciseRisks: 12 }], limit)!;
    expect(worse[0].word).toBe('worse');
  });

  it('calls a move inside the detectable-change limit "no real change"', () => {
    const out = sincePrevious([{ totalScore: 71 }, { totalScore: 70 }], limit)!;
    expect(out[0].word).toBe('no real change');
    expect(sincePrevious([{ totalScore: 72 }, { totalScore: 70 }], limit)![0].word).toBe('better');
  });

  it('skips a score that is missing on either screening rather than reading it as 0', () => {
    const out = sincePrevious([{ totalScore: 70, exerciseRisks: null }, { totalScore: 60, exerciseRisks: 18 }], limit)!;
    expect(out.map((c) => c.key)).toEqual(['totalScore']);
  });
});
