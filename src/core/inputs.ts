import { makeRng } from './rng';

export type ArrayShape = 'random' | 'nearly' | 'reversed' | 'few' | 'sorted';
export const ARRAY_SHAPES: readonly ArrayShape[] = [
  'random',
  'nearly',
  'reversed',
  'few',
  'sorted',
];

export const SHAPE_LABELS: Record<ArrayShape, string> = {
  random: 'Random',
  nearly: 'Nearly sorted',
  reversed: 'Reversed',
  few: 'Few unique values',
  sorted: 'Already sorted',
};

/** A reproducible input of `n` values in 1..n, shaped to show best and worst cases. */
export function makeArray(n: number, seed: number, shape: ArrayShape = 'random'): number[] {
  const rng = makeRng(seed);
  const base = Array.from({ length: n }, (_, i) => i + 1);
  switch (shape) {
    case 'sorted':
      return base;
    case 'reversed':
      return base.reverse();
    case 'nearly': {
      const swaps = Math.max(1, Math.round(n * 0.08));
      for (let k = 0; k < swaps; k++) {
        const i = rng.int(n);
        const j = Math.min(n - 1, i + 1 + rng.int(3));
        [base[i], base[j]] = [base[j] as number, base[i] as number];
      }
      return base;
    }
    case 'few': {
      const levels = 4;
      return base.map(() => Math.max(1, Math.round(((1 + rng.int(levels)) * n) / levels)));
    }
    default:
      return rng.shuffle(base);
  }
}

/** Pick a search target: usually present in the array, sometimes absent (seeded, so shareable). */
export function pickTarget(values: readonly number[], seed: number): number {
  const rng = makeRng(seed ^ 0x5bd1e995);
  if (values.length === 0) return 1;
  return values[rng.int(values.length)] as number;
}

/**
 * Distinct values for search demos, drawn from 1..3n so there are visible gaps
 * (a target can be genuinely absent). Ascending when `sorted`.
 */
export function makeSearchArray(n: number, seed: number, sorted: boolean): number[] {
  const rng = makeRng(seed);
  const pool = rng.shuffle(Array.from({ length: n * 3 }, (_, i) => i + 1)).slice(0, n);
  return sorted ? pool.sort((a, b) => a - b) : pool;
}
