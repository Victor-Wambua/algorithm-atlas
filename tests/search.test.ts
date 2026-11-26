import { describe, expect, it } from 'vitest';
import { makeSearchArray } from '../src/core/inputs';
import { makeRng } from '../src/core/rng';
import { record } from '../src/core/timeline';
import { arrayDomain, initArrayState, type ArrayStep } from '../src/domains/array';
import { binarySearch } from '../src/algos/search/binary';
import { linearSearch } from '../src/algos/search/linear';
import { randomArrays, sortedCopy } from './helpers';

describe('linear search', () => {
  it('returns the first index of the target, or -1, like indexOf', () => {
    for (const arr of randomArrays(200, 3)) {
      for (const target of [0, 1, 2, 5, 999, -1]) {
        expect(record(linearSearch(arr, target)).result).toBe(arr.indexOf(target));
      }
    }
  });

  it('probes every item exactly once when the target is absent', () => {
    const { steps } = record<ArrayStep, number>(linearSearch([4, 5, 6], 9));
    expect(steps.filter((s) => s.t === 'probe')).toHaveLength(3);
    expect(steps.at(-1)?.t).toBe('missing');
  });
});

describe('binary search', () => {
  it('finds a valid index for present targets and -1 for absent ones', () => {
    for (const raw of randomArrays(250, 8)) {
      const arr = sortedCopy(raw);
      for (const target of [...arr, -1, 0, 1000, 5]) {
        const idx = record(binarySearch(arr, target)).result;
        if (arr.includes(target)) expect(arr[idx]).toBe(target);
        else expect(idx).toBe(-1);
      }
    }
  });

  it('never takes more than floor(log2 n) + 1 probes', () => {
    for (let n = 1; n <= 300; n += 7) {
      const arr = makeSearchArray(n, n, true);
      const rng = makeRng(n);
      for (let t = 0; t < 12; t++) {
        const target = rng.next() < 0.5 ? (arr[rng.int(n)] as number) : rng.int(n * 3 + 5);
        const { steps } = record<ArrayStep, number>(binarySearch(arr, target));
        expect(steps.filter((s) => s.t === 'probe').length).toBeLessThanOrEqual(
          Math.floor(Math.log2(n)) + 1,
        );
      }
    }
  });

  it('shrinks the live window every round', () => {
    const arr = makeSearchArray(64, 1, true);
    const { steps } = record<ArrayStep, number>(binarySearch(arr, 100000));
    const widths = steps
      .filter((s) => s.t === 'range' && s.hi >= s.lo)
      .map((s) => (s.t === 'range' ? s.hi - s.lo + 1 : 0));
    for (let i = 1; i < widths.length; i++) expect(widths[i]).toBeLessThan(widths[i - 1] as number);
  });

  it('replay leaves the counters equal to the probe count and marks where it was found', () => {
    const arr = makeSearchArray(50, 4, true);
    const target = arr[31] as number;
    const { steps, result } = record<ArrayStep, number>(binarySearch(arr, target));
    const state = initArrayState(arr, target);
    for (const s of steps) arrayDomain.apply(state, s);
    expect(state.foundAt).toBe(result);
    expect(state.comparisons).toBe(steps.filter((s) => s.t === 'probe').length);
    expect(Array.from(state.arr)).toEqual(arr);
  });
});
