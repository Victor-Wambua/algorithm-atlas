import { Timeline, record } from './timeline';
import {
  arrayDomain,
  initArrayState,
  isOperation,
  type ArrayState,
  type ArrayStep,
} from '../domains/array';
import type { SortFn } from '../algos/sorting';

/**
 * A racer is one sort run recorded step by step, plus a prefix count of "operations"
 * (a compare, swap or write each cost one). The race clock counts operations, not steps,
 * so annotation steps (highlights, range markers) are free and neither algorithm is penalised
 * for how chatty its step stream is.
 */
export interface Racer {
  timeline: Timeline<ArrayState, ArrayStep>;
  steps: readonly ArrayStep[];
  /** ops[k] = operations among the first k steps. */
  ops: Uint32Array;
  totalOps: number;
}

export function makeRacer(sort: SortFn, values: readonly number[]): Racer {
  const { steps } = record(sort(values));
  const ops = new Uint32Array(steps.length + 1);
  for (let k = 0; k < steps.length; k++) {
    ops[k + 1] = (ops[k] as number) + (isOperation(steps[k] as ArrayStep) ? 1 : 0);
  }
  return {
    timeline: new Timeline(arrayDomain, initArrayState(values), steps, 128),
    steps,
    ops,
    totalOps: ops[steps.length] as number,
  };
}

/** The step index a racer has reached when the shared clock reads `clock` operations. */
export function stepAtClock(racer: Racer, clock: number): number {
  const { ops } = racer;
  let lo = 0;
  let hi = ops.length - 1;
  // Largest k with ops[k] <= clock.
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((ops[mid] as number) <= clock) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export interface RaceOutcome {
  winner: 'a' | 'b' | 'tie';
  /** How many times more work the loser did (>= 1). */
  ratio: number;
}

export function raceOutcome(a: Racer, b: Racer): RaceOutcome {
  if (a.totalOps === b.totalOps) return { winner: 'tie', ratio: 1 };
  const winner = a.totalOps < b.totalOps ? 'a' : 'b';
  const [fast, slow] = winner === 'a' ? [a, b] : [b, a];
  return { winner, ratio: slow.totalOps / Math.max(1, fast.totalOps) };
}
