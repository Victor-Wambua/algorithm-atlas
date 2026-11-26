import type { Domain } from '../core/timeline';

/**
 * Step events for array algorithms (sorting and searching).
 * `line` is the zero-based index of the pseudo-code line that is executing.
 * Index fields refer to array positions.
 */
export type ArrayStep =
  | { t: 'compare'; i: number; j: number; line: number }
  | { t: 'swap'; i: number; j: number; line: number }
  | { t: 'write'; i: number; v: number; line: number }
  /** Highlight a "held" position: pivot, current minimum, key being inserted. -1 clears. */
  | { t: 'hold'; i: number; line: number }
  /** The active window [lo, hi] that the algorithm is currently working inside. */
  | { t: 'range'; lo: number; hi: number; line: number }
  /** Position i now holds its final value. */
  | { t: 'sorted'; i: number; line: number }
  /** Search: look at a[i] and compare it with the target. */
  | { t: 'probe'; i: number; line: number }
  | { t: 'found'; i: number; line: number }
  | { t: 'missing'; line: number }
  /** A phase change with a short plain-language label ("Build the heap"). */
  | { t: 'note'; text: string; line: number };

export interface ArrayState {
  arr: Int32Array;
  /** 1 where the position holds its final value. */
  done: Uint8Array;
  /** Last compared / swapped / probed positions, or -1. Cleared by the next step of another kind. */
  cmpA: number;
  cmpB: number;
  swapA: number;
  swapB: number;
  writeAt: number;
  hold: number;
  probe: number;
  foundAt: number;
  missing: boolean;
  rangeLo: number;
  rangeHi: number;
  /** Search target (shared, not changed by steps). */
  target: number;
  comparisons: number;
  swaps: number;
  writes: number;
}

export function initArrayState(values: readonly number[], target = 0): ArrayState {
  return {
    arr: Int32Array.from(values),
    done: new Uint8Array(values.length),
    cmpA: -1,
    cmpB: -1,
    swapA: -1,
    swapB: -1,
    writeAt: -1,
    hold: -1,
    probe: -1,
    foundAt: -1,
    missing: false,
    rangeLo: -1,
    rangeHi: -1,
    target,
    comparisons: 0,
    swaps: 0,
    writes: 0,
  };
}

export const arrayDomain: Domain<ArrayState, ArrayStep> = {
  clone(s) {
    return { ...s, arr: s.arr.slice(), done: s.done.slice() };
  },
  apply(s, step) {
    // Transient highlights live for exactly one step.
    s.cmpA = s.cmpB = s.swapA = s.swapB = s.writeAt = -1;
    switch (step.t) {
      case 'compare':
        s.cmpA = step.i;
        s.cmpB = step.j;
        s.comparisons++;
        break;
      case 'swap': {
        const tmp = s.arr[step.i] as number;
        s.arr[step.i] = s.arr[step.j] as number;
        s.arr[step.j] = tmp;
        s.swapA = step.i;
        s.swapB = step.j;
        s.swaps++;
        break;
      }
      case 'write':
        s.arr[step.i] = step.v;
        s.writeAt = step.i;
        s.writes++;
        break;
      case 'hold':
        s.hold = step.i;
        break;
      case 'range':
        s.rangeLo = step.lo;
        s.rangeHi = step.hi;
        break;
      case 'sorted':
        s.done[step.i] = 1;
        break;
      case 'probe':
        s.probe = step.i;
        s.cmpA = step.i;
        s.comparisons++;
        break;
      case 'found':
        s.foundAt = step.i;
        s.probe = step.i;
        break;
      case 'missing':
        s.missing = true;
        s.probe = -1;
        break;
      case 'note':
        break;
    }
  },
};

/** Steps that cost one unit of work. Used by Race mode to keep the two clocks fair. */
export function isOperation(step: ArrayStep): boolean {
  return step.t === 'compare' || step.t === 'swap' || step.t === 'write' || step.t === 'probe';
}
