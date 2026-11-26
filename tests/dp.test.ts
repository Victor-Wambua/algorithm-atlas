import { describe, expect, it } from 'vitest';
import { knapsack, type Item } from '../src/algos/dp/knapsack';
import { lcs } from '../src/algos/dp/lcs';
import { makeItems, makeStrings, sanitiseWord } from '../src/core/dpInputs';
import { makeRng } from '../src/core/rng';
import { record } from '../src/core/timeline';
import { initTableState, tableDomain, type TableStep } from '../src/domains/table';

const isSubsequence = (sub: string, of: string): boolean => {
  let k = 0;
  for (const ch of of) if (k < sub.length && sub[k] === ch) k++;
  return k === sub.length;
};

/** Brute force: try every subsequence of `a` (longest first) and test it against `b`. */
function bruteLcsLength(a: string, b: string): number {
  let best = 0;
  for (let mask = 0; mask < 1 << a.length; mask++) {
    let sub = '';
    for (let i = 0; i < a.length; i++) if (mask & (1 << i)) sub += a[i];
    if (sub.length > best && isSubsequence(sub, b)) best = sub.length;
  }
  return best;
}

function bruteKnapsack(items: readonly Item[], cap: number): number {
  let best = 0;
  for (let mask = 0; mask < 1 << items.length; mask++) {
    let w = 0;
    let v = 0;
    for (let i = 0; i < items.length; i++) {
      if (mask & (1 << i)) {
        w += (items[i] as Item).weight;
        v += (items[i] as Item).value;
      }
    }
    if (w <= cap && v > best) best = v;
  }
  return best;
}

const randomWord = (rng: ReturnType<typeof makeRng>, max: number, alphabet: string): string =>
  Array.from({ length: rng.int(max + 1) }, () => alphabet[rng.int(alphabet.length)]).join('');

describe('LCS', () => {
  it('equals brute force on 400 random small string pairs', () => {
    const rng = makeRng(21);
    for (let i = 0; i < 400; i++) {
      const a = randomWord(rng, 9, 'ACGT');
      const b = randomWord(rng, 10, 'ACGT');
      const { result } = record(lcs(a, b));
      expect(result.length).toBe(bruteLcsLength(a, b));
      expect(result.text).toHaveLength(result.length);
      expect(isSubsequence(result.text, a)).toBe(true);
      expect(isSubsequence(result.text, b)).toBe(true);
    }
  });

  it('handles empty and identical strings and known textbook cases', () => {
    expect(record(lcs('', 'ABC')).result).toEqual({ length: 0, text: '' });
    expect(record(lcs('ABC', '')).result.length).toBe(0);
    expect(record(lcs('HELLO', 'HELLO')).result.text).toBe('HELLO');
    expect(record(lcs('ABCBDAB', 'BDCABA')).result.length).toBe(4);
    expect(record(lcs('AAA', 'BBB')).result.length).toBe(0);
  });

  it('replaying the steps rebuilds the DP table and the answer', () => {
    const rng = makeRng(5);
    for (let i = 0; i < 60; i++) {
      const a = randomWord(rng, 8, 'ACG') || 'A';
      const b = randomWord(rng, 8, 'ACG') || 'C';
      const { steps, result } = record<TableStep, { length: number; text: string }>(lcs(a, b));
      const st = initTableState(a.length + 1, b.length + 1);
      for (const s of steps) tableDomain.apply(st, s);
      expect(st.cells[st.cells.length - 1]).toBe(result.length);
      expect(st.answer).toBe(result.text);
      expect(st.finished).toBe(true);
      expect(st.cellsFilled).toBe(a.length * b.length);
      expect(st.filled.every((f) => f === 1)).toBe(true);
      // Each cell obeys the recurrence.
      for (let r = 1; r <= a.length; r++) {
        for (let c = 1; c <= b.length; c++) {
          const at = (x: number, y: number): number => st.cells[x * st.cols + y] as number;
          const want =
            a[r - 1] === b[c - 1] ? at(r - 1, c - 1) + 1 : Math.max(at(r - 1, c), at(r, c - 1));
          expect(at(r, c)).toBe(want);
        }
      }
    }
  });

  it('highlights exactly the cells each value depends on, all already filled', () => {
    const { steps } = record(lcs('AGGTAB', 'GXTXAYB'));
    const st = initTableState(7, 8);
    for (const s of steps) {
      if (s.t === 'focus') {
        const expected = s.rule === 'match' ? 1 : 2;
        expect(s.deps).toHaveLength(expected * 2);
        for (let k = 0; k < s.deps.length; k += 2) {
          expect(st.filled[(s.deps[k] as number) * st.cols + (s.deps[k + 1] as number)]).toBe(1);
        }
      }
      tableDomain.apply(st, s);
    }
  });
});

describe('0/1 knapsack', () => {
  it('equals brute force over all subsets on 400 random instances', () => {
    const rng = makeRng(77);
    for (let i = 0; i < 400; i++) {
      const items: Item[] = Array.from({ length: 1 + rng.int(9) }, () => ({
        weight: 1 + rng.int(9),
        value: rng.int(40),
      }));
      const cap = 1 + rng.int(25);
      const { result } = record(knapsack(items, cap));
      expect(result.best).toBe(bruteKnapsack(items, cap));
      const w = result.chosen.reduce((s, k) => s + (items[k] as Item).weight, 0);
      const v = result.chosen.reduce((s, k) => s + (items[k] as Item).value, 0);
      expect(w).toBeLessThanOrEqual(cap);
      expect(v).toBe(result.best);
      expect(new Set(result.chosen).size).toBe(result.chosen.length);
    }
  });

  it('greedy by value density can lose, and the DP gets it right', () => {
    const items: Item[] = [
      { weight: 1, value: 1 },
      { weight: 3, value: 4 },
      { weight: 4, value: 5 },
      { weight: 5, value: 7 },
    ];
    expect(record(knapsack(items, 7)).result.best).toBe(9);
  });

  it('handles nothing fitting and capacity larger than everything', () => {
    expect(record(knapsack([{ weight: 5, value: 9 }], 3)).result).toEqual({ best: 0, chosen: [] });
    expect(
      record(
        knapsack(
          [
            { weight: 1, value: 2 },
            { weight: 2, value: 3 },
          ],
          50,
        ),
      ).result.best,
    ).toBe(5);
  });

  it('replaying the steps rebuilds the table, the chosen set and the counters', () => {
    const rng = makeRng(9);
    for (let i = 0; i < 60; i++) {
      const { items, capacity } = makeItems(3 + rng.int(6), rng.int(1000));
      const { steps, result } = record<TableStep, { best: number; chosen: number[] }>(
        knapsack(items, capacity),
      );
      const st = initTableState(items.length + 1, capacity + 1);
      for (const s of steps) tableDomain.apply(st, s);
      expect(st.cells[st.cells.length - 1]).toBe(result.best);
      expect(st.chosen.map((k) => k - 1).sort((a, b) => a - b)).toEqual(result.chosen);
      expect(st.cellsFilled).toBe(items.length * capacity);
      expect(st.comparisons).toBe(steps.filter((s) => s.t === 'fill' && s.cmp).length);
    }
  });
});

describe('DP input helpers', () => {
  it('are deterministic and within bounds', () => {
    expect(makeStrings(9, 4)).toEqual(makeStrings(9, 4));
    const [a, b] = makeStrings(12, 8);
    expect(a).toHaveLength(12);
    expect(b.length).toBeGreaterThanOrEqual(2);
    expect(/^[ACGT]+$/.test(a + b)).toBe(true);
    const { items, capacity } = makeItems(8, 3);
    expect(items).toHaveLength(8);
    expect(capacity).toBeGreaterThanOrEqual(5);
    for (const it of items) {
      expect(it.weight).toBeGreaterThanOrEqual(1);
      expect(it.weight).toBeLessThanOrEqual(9);
    }
  });

  it('sanitises user-typed strings', () => {
    expect(sanitiseWord('ab-c!<script>')).toBe('ABCSCRIPT');
    expect(sanitiseWord('x'.repeat(40))).toHaveLength(14);
    expect(sanitiseWord('   ')).toBe('');
  });
});
