import { describe, expect, it } from 'vitest';
import { makeArray, ARRAY_SHAPES } from '../src/core/inputs';
import { record } from '../src/core/timeline';
import { arrayDomain, initArrayState, type ArrayStep } from '../src/domains/array';
import { SORT_FNS } from '../src/algos/registry';
import { ALGOS } from '../src/catalog';
import { randomArrays, sortedCopy } from './helpers';

const ids = Object.keys(SORT_FNS);

describe.each(ids)('%s sort', (id) => {
  const sort = SORT_FNS[id] as NonNullable<(typeof SORT_FNS)[string]>;
  const info = ALGOS.find((a) => a.id === id);

  it('equals Array.prototype.sort on randomised inputs (incl. empty, tiny, duplicates)', () => {
    const inputs = randomArrays(250, 1000 + id.length);
    for (const input of inputs) {
      const { result } = record(sort(input));
      expect(result).toEqual(sortedCopy(input));
    }
  });

  it('sorts every input shape at several sizes', () => {
    for (const shape of ARRAY_SHAPES) {
      for (const n of [1, 2, 3, 17, 64, 150]) {
        const input = makeArray(n, n, shape);
        expect(record(sort(input)).result).toEqual(sortedCopy(input));
      }
    }
  });

  it('does not mutate its input', () => {
    const input = makeArray(30, 4, 'random');
    const copy = [...input];
    record(sort(input));
    expect(input).toEqual(copy);
  });

  it('replaying the step stream reproduces the final array, flags and counters', () => {
    for (const input of randomArrays(120, 7 + id.length, 40)) {
      const { steps, result } = record<ArrayStep, number[]>(sort(input));
      const state = initArrayState(input);
      for (const step of steps) arrayDomain.apply(state, step);
      expect(Array.from(state.arr)).toEqual(result);
      // Every position is reported as final exactly when the run is over.
      expect(Array.from(state.done).every((d) => d === 1)).toBe(true);
      // Counters are derived from the stream, so they must match a direct count.
      expect(state.comparisons).toBe(steps.filter((s) => s.t === 'compare').length);
      expect(state.swaps).toBe(steps.filter((s) => s.t === 'swap').length);
      expect(state.writes).toBe(steps.filter((s) => s.t === 'write').length);
    }
  });

  it('only ever refers to valid positions and valid pseudo-code lines', () => {
    const input = makeArray(33, 2, 'random');
    const { steps } = record<ArrayStep, number[]>(sort(input));
    const lines = info?.pseudo.length ?? 0;
    for (const s of steps) {
      expect(s.line).toBeGreaterThanOrEqual(0);
      expect(s.line).toBeLessThan(lines);
      for (const key of ['i', 'j'] as const) {
        if (key in s && s.t !== 'hold') {
          const v = (s as unknown as Record<string, number>)[key] as number;
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThan(input.length);
        }
      }
    }
  });

  it('swap-only steps preserve the multiset of values at every point', () => {
    if (id === 'merge') return; // merge sort uses writes into a temp-then-copy-back scheme
    const input = makeArray(40, 6, 'few');
    const { steps } = record<ArrayStep, number[]>(sort(input));
    const state = initArrayState(input);
    const want = sortedCopy(input);
    for (const step of steps) {
      arrayDomain.apply(state, step);
      expect(sortedCopy(Array.from(state.arr))).toEqual(want);
    }
  });
});

describe('stability claims in the catalogue are true', () => {
  // Give equal keys distinct identities: value = key * 1000 + original index.
  const KEY = (v: number): number => Math.floor(v / 1000);
  const tagged = (keys: number[]): number[] => keys.map((k, i) => k * 1000 + i);
  const isStable = (out: number[]): boolean => {
    for (let i = 1; i < out.length; i++) {
      const a = out[i - 1] as number;
      const b = out[i] as number;
      if (KEY(a) === KEY(b) && a > b) return false;
    }
    return true;
  };

  for (const id of ids) {
    const claimed = ALGOS.find((a) => a.id === id)?.facts.some((f) => f.label === 'Stable');
    it(`${id}: ${claimed ? 'is stable on 300 inputs' : 'is shown unstable by a counter-example'}`, () => {
      const sort = SORT_FNS[id] as NonNullable<(typeof SORT_FNS)[string]>;
      let everUnstable = false;
      for (const keys of randomArrays(300, 31, 30)) {
        const { result } = record(sort(tagged(keys), { key: KEY }));
        expect(result.map(KEY)).toEqual(sortedCopy(keys));
        if (!isStable(result)) everUnstable = true;
      }
      expect(everUnstable).toBe(!claimed);
    });
  }
});

describe('complexity shows up in the counters', () => {
  const ops = (id: string, shape: 'sorted' | 'reversed' | 'random', n: number): number => {
    const { steps } = record(
      (SORT_FNS[id] as NonNullable<(typeof SORT_FNS)[string]>)(makeArray(n, 5, shape)),
    );
    return steps.filter((s) => s.t === 'compare').length;
  };

  it('bubble and insertion are linear on sorted input, quadratic on reversed', () => {
    for (const id of ['bubble', 'insertion']) {
      expect(ops(id, 'sorted', 100)).toBe(99);
      expect(ops(id, 'reversed', 100)).toBe((100 * 99) / 2);
    }
  });

  it('selection always does n(n-1)/2 comparisons', () => {
    for (const shape of ['sorted', 'reversed', 'random'] as const) {
      expect(ops('selection', shape, 80)).toBe((80 * 79) / 2);
    }
  });

  it('quick sort degrades to quadratic on sorted input with a last-element pivot', () => {
    expect(ops('quick', 'sorted', 100)).toBe((100 * 99) / 2);
    expect(ops('quick', 'random', 100)).toBeLessThan(1200);
  });

  it('merge and heap stay near n log n even on adversarial input', () => {
    for (const id of ['merge', 'heap']) {
      for (const shape of ['sorted', 'reversed', 'random'] as const) {
        expect(ops(id, shape, 256)).toBeLessThan(256 * 8 * 2);
      }
    }
  });
});
