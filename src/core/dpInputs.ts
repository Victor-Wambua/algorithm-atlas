import type { Item } from '../algos/dp/knapsack';
import { makeRng } from './rng';

/** Two related DNA-style strings of length ~n; reproducible from the seed. */
export function makeStrings(n: number, seed: number): [string, string] {
  const rng = makeRng(seed);
  const alphabet = 'ACGT';
  const gen = (len: number): string =>
    Array.from({ length: len }, () => alphabet[rng.int(alphabet.length)]).join('');
  const a = gen(n);
  // B shares part of A (so the answer is interesting) plus noise.
  const b = Array.from(a)
    .map((ch) => (rng.next() < 0.35 ? alphabet[rng.int(alphabet.length)]! : ch))
    .filter(() => rng.next() > 0.12)
    .join('');
  return [a, b.length >= 2 ? b : gen(Math.max(2, n - 1))];
}

export const sanitiseWord = (raw: string, max = 14): string =>
  raw
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, max);

/** Items with weights 1..9 and values 5..60; capacity is about 45% of the total weight. */
export function makeItems(n: number, seed: number): { items: Item[]; capacity: number } {
  const rng = makeRng(seed);
  const items: Item[] = Array.from({ length: n }, () => ({
    weight: 1 + rng.int(9),
    value: 5 + rng.int(56),
  }));
  const total = items.reduce((sum, it) => sum + it.weight, 0);
  return { items, capacity: Math.max(5, Math.floor(total * 0.45)) };
}
