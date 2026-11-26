import { describe, expect, it } from 'vitest';
import { MinHeap } from '../src/core/heap';
import { ARRAY_SHAPES, makeArray, makeSearchArray, pickTarget } from '../src/core/inputs';
import { makeRng } from '../src/core/rng';
import { arrayDomain, initArrayState, type ArrayStep } from '../src/domains/array';
import { MAX_STEPS, Timeline, record } from '../src/core/timeline';
import { bubbleSort, quickSort } from '../src/algos/sorting';
import { sortedCopy } from './helpers';

describe('rng', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    const a = makeRng(42);
    const b = makeRng(42);
    const c = makeRng(43);
    const seqA = Array.from({ length: 20 }, () => a.next());
    expect(Array.from({ length: 20 }, () => b.next())).toEqual(seqA);
    expect(Array.from({ length: 20 }, () => c.next())).not.toEqual(seqA);
  });

  it('keeps floats in [0,1) and ints in range', () => {
    const r = makeRng(1);
    for (let i = 0; i < 2000; i++) {
      const f = r.next();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const k = r.int(7);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThan(7);
    }
  });

  it('shuffles into a permutation', () => {
    const r = makeRng(5);
    const items = Array.from({ length: 50 }, (_, i) => i);
    const shuffled = r.shuffle([...items]);
    expect(sortedCopy(shuffled)).toEqual(items);
    expect(shuffled).not.toEqual(items);
  });
});

describe('inputs', () => {
  it('generates every shape at the requested size, with values in 1..n', () => {
    for (const shape of ARRAY_SHAPES) {
      for (const n of [1, 2, 5, 24, 200]) {
        const a = makeArray(n, 9, shape);
        expect(a).toHaveLength(n);
        expect(Math.min(...a)).toBeGreaterThanOrEqual(1);
        expect(Math.max(...a)).toBeLessThanOrEqual(n);
      }
    }
  });

  it('shapes mean what they say', () => {
    expect(makeArray(30, 1, 'sorted')).toEqual(sortedCopy(makeArray(30, 1, 'sorted')));
    expect(makeArray(30, 1, 'reversed')).toEqual(
      sortedCopy(makeArray(30, 1, 'reversed')).reverse(),
    );
    expect(new Set(makeArray(60, 1, 'few')).size).toBeLessThanOrEqual(4);
    expect(new Set(makeArray(60, 1, 'random')).size).toBe(60);
  });

  it('is reproducible from the seed', () => {
    expect(makeArray(40, 77, 'random')).toEqual(makeArray(40, 77, 'random'));
    expect(makeArray(40, 77, 'random')).not.toEqual(makeArray(40, 78, 'random'));
  });

  it('search arrays are distinct, optionally sorted, and the target usually exists', () => {
    const sorted = makeSearchArray(40, 3, true);
    expect(sorted).toEqual(sortedCopy(sorted));
    expect(new Set(sorted).size).toBe(40);
    const unsorted = makeSearchArray(40, 3, false);
    expect(sortedCopy(unsorted)).toEqual(sorted);
    expect(sorted).toContain(pickTarget(sorted, 3));
  });
});

describe('MinHeap', () => {
  it('pops in sorted order for random input', () => {
    for (let seed = 0; seed < 40; seed++) {
      const r = makeRng(seed);
      const keys = Array.from({ length: r.int(80) }, () => r.int(30));
      const heap = new MinHeap();
      keys.forEach((k, i) => heap.push(i, k));
      const out: number[] = [];
      for (let e = heap.pop(); e; e = heap.pop()) out.push(e.primary);
      expect(out).toEqual(sortedCopy(keys));
    }
  });

  it('breaks ties by secondary key, then insertion order', () => {
    const heap = new MinHeap();
    heap.push(1, 5, 2);
    heap.push(2, 5, 1);
    heap.push(3, 5, 1);
    expect([heap.pop()?.value, heap.pop()?.value, heap.pop()?.value]).toEqual([2, 3, 1]);
    expect(heap.pop()).toBeUndefined();
  });
});

describe('Timeline (time travel)', () => {
  const values = makeArray(40, 11, 'random');
  const { steps } = record<ArrayStep, number[]>(bubbleSort(values));

  const fresh = (k: number) => {
    const s = initArrayState(values);
    for (let i = 0; i < k; i++) arrayDomain.apply(s, steps[i] as ArrayStep);
    return s;
  };

  it('shows the same state as a from-scratch replay, for any jump order', () => {
    const tl = new Timeline(arrayDomain, initArrayState(values), steps, 16);
    const rng = makeRng(2);
    const targets = [0, steps.length, 1, steps.length - 1, 15, 16, 17, 31, 32, 33];
    for (let i = 0; i < 150; i++) targets.push(rng.int(steps.length + 1));
    for (const k of targets) {
      const got = tl.seek(k);
      const want = fresh(k);
      expect(Array.from(got.arr)).toEqual(Array.from(want.arr));
      expect(got.comparisons).toBe(want.comparisons);
      expect(got.swaps).toBe(want.swaps);
      expect(Array.from(got.done)).toEqual(Array.from(want.done));
      expect(tl.position).toBe(k);
    }
  });

  it('stepping back one step at a time retraces the forward run exactly', () => {
    const tl = new Timeline(arrayDomain, initArrayState(values), steps, 8);
    const forward: number[][] = [];
    for (let k = 0; k <= steps.length; k++) forward.push(Array.from(tl.seek(k).arr));
    for (let k = steps.length; k >= 0; k--) expect(Array.from(tl.seek(k).arr)).toEqual(forward[k]);
  });

  it('clamps out-of-range positions', () => {
    const tl = new Timeline(arrayDomain, initArrayState(values), steps);
    expect(tl.seek(-5)).toBe(tl.seek(0));
    tl.seek(steps.length + 99);
    expect(tl.position).toBe(steps.length);
  });

  it('exposes the last step and handles an empty stream', () => {
    const tl = new Timeline(arrayDomain, initArrayState([]), []);
    expect(tl.length).toBe(0);
    expect(tl.lastStep).toBeUndefined();
    const tl2 = new Timeline(arrayDomain, initArrayState(values), steps);
    tl2.seek(3);
    expect(tl2.lastStep).toBe(steps[2]);
  });

  it('refuses to record a runaway generator', () => {
    function* forever(): Generator<number, void> {
      for (;;) yield 1;
    }
    expect(() => record(forever(), 1000)).toThrow(RangeError);
    expect(MAX_STEPS).toBeGreaterThan(1_000_000);
  });

  it('records the generator return value', () => {
    const { result } = record<ArrayStep, number[]>(quickSort([3, 1, 2]));
    expect(result).toEqual([1, 2, 3]);
  });
});
