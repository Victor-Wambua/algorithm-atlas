import { describe, expect, it } from 'vitest';
import { makeArray } from '../src/core/inputs';
import { makeRacer, raceOutcome, stepAtClock } from '../src/core/race';
import { bubbleSort, mergeSort, quickSort, heapSort } from '../src/algos/sorting';
import { isOperation } from '../src/domains/array';

describe('race clock', () => {
  const values = makeArray(60, 3, 'random');
  const a = makeRacer(quickSort, values);
  const b = makeRacer(bubbleSort, values);

  it('counts operations as compares + swaps + writes and ignores annotation steps', () => {
    const counted = a.steps.filter(isOperation).length;
    expect(a.totalOps).toBe(counted);
    const st = a.timeline.seek(a.steps.length);
    expect(st.comparisons + st.swaps + st.writes).toBe(a.totalOps);
  });

  it('maps clock readings to monotonically increasing steps, and the state has done exactly that much work', () => {
    let prev = -1;
    for (let t = 0; t <= b.totalOps; t += 7) {
      const k = stepAtClock(b, t);
      expect(k).toBeGreaterThanOrEqual(prev);
      prev = k;
      const st = b.timeline.seek(k);
      expect(st.comparisons + st.swaps + st.writes).toBe(t);
    }
  });

  it('stays at the final step once the clock passes the end', () => {
    expect(stepAtClock(a, a.totalOps + 1000)).toBe(a.steps.length);
    expect(stepAtClock(a, 0)).toBeLessThanOrEqual(a.steps.length);
  });

  it('both racers sort the same input correctly', () => {
    for (const r of [a, b]) {
      const final = Array.from(r.timeline.seek(r.steps.length).arr);
      expect(final).toEqual([...values].sort((x, y) => x - y));
    }
  });

  it('declares the right winner and ratio', () => {
    const out = raceOutcome(a, b);
    expect(out.winner).toBe('a');
    expect(out.ratio).toBeCloseTo(b.totalOps / a.totalOps, 10);
    expect(raceOutcome(b, a).winner).toBe('b');
    expect(raceOutcome(a, a)).toEqual({ winner: 'tie', ratio: 1 });
  });

  it('shows quick sort losing to merge on sorted input (last-element pivot)', () => {
    const sorted = makeArray(80, 1, 'sorted');
    expect(raceOutcome(makeRacer(quickSort, sorted), makeRacer(mergeSort, sorted)).winner).toBe(
      'b',
    );
    expect(raceOutcome(makeRacer(heapSort, sorted), makeRacer(bubbleSort, sorted)).winner).toBe(
      'b',
    );
  });
});
