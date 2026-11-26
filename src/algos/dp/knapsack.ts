import type { TableStep } from '../../domains/table';

export interface Item {
  weight: number;
  value: number;
}

export const knapsackPseudo = [
  'for item i ← 1 to n, for capacity c ← 0 to W',
  '  skip ← K[i − 1][c]',
  '  if weight[i] ≤ c then take ← K[i − 1][c − weight[i]] + value[i]',
  '  K[i][c] ← max(skip, take)',
  'walk back from K[n][W]: if K[i][c] ≠ K[i − 1][c], item i was taken',
];

export interface KnapsackResult {
  best: number;
  /** 0-based indices of the chosen items, ascending. */
  chosen: number[];
}

/**
 * 0/1 knapsack by table filling. Row i = "first i items considered", column c = "capacity c".
 * Items must have positive integer weights and non-negative integer values.
 */
export function* knapsack(
  items: readonly Item[],
  capacity: number,
): Generator<TableStep, KnapsackResult> {
  const n = items.length;
  const K: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(capacity + 1).fill(0),
  );
  for (let i = 1; i <= n; i++) {
    const { weight, value } = items[i - 1] as Item;
    for (let c = 1; c <= capacity; c++) {
      const skip = (K[i - 1] as number[])[c]!;
      if (weight > c) {
        yield { t: 'focus', i, j: c, deps: [i - 1, c], rule: 'toobig', line: 1 };
        (K[i] as number[])[c] = skip;
        yield { t: 'fill', i, j: c, v: skip, cmp: false, take: false, line: 1 };
      } else {
        yield { t: 'focus', i, j: c, deps: [i - 1, c, i - 1, c - weight], rule: 'choose', line: 2 };
        const take = (K[i - 1] as number[])[c - weight]! + value;
        const v = Math.max(skip, take);
        (K[i] as number[])[c] = v;
        yield { t: 'fill', i, j: c, v, cmp: true, take: take > skip, line: 3 };
      }
    }
  }
  const chosen: number[] = [];
  let c = capacity;
  for (let i = n; i >= 1; i--) {
    const took = (K[i] as number[])[c]! !== (K[i - 1] as number[])[c]!;
    if (took) {
      chosen.push(i - 1);
      yield { t: 'trace', i, j: c, item: i, line: 4 };
      c -= (items[i - 1] as Item).weight;
    } else {
      yield { t: 'trace', i, j: c, line: 4 };
    }
  }
  yield { t: 'done', line: 4 };
  return { best: (K[n] as number[])[capacity]!, chosen: chosen.reverse() };
}
