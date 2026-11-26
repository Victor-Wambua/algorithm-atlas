import type { ArrayStep } from '../../domains/array';
import type { SortFn } from './common';
import { identityKey, markRemaining } from './common';

export const mergePseudo = [
  'mergeSort(lo, hi)',
  '  if lo ≥ hi then return',
  '  mid ← ⌊(lo + hi) / 2⌋',
  '  mergeSort(lo, mid); mergeSort(mid + 1, hi)',
  '  merge: repeatedly move the smaller front item into temp',
  '  copy temp back into a[lo..hi]',
];

/**
 * Top-down merge sort. The merge reads from the untouched array and fills a temp buffer,
 * then copies back, so every compared position still holds the value being compared.
 */
export const mergeSort: SortFn = function* (input, opts) {
  const key = opts?.key ?? identityKey;
  const a = [...input];
  const n = a.length;
  const marked = new Uint8Array(n);

  function* sort(lo: number, hi: number): Generator<ArrayStep> {
    if (lo >= hi) return;
    yield { t: 'range', lo, hi, line: 2 };
    const mid = (lo + hi) >> 1;
    yield* sort(lo, mid);
    yield* sort(mid + 1, hi);
    yield { t: 'range', lo, hi, line: 4 };
    const temp: number[] = [];
    let i = lo;
    let j = mid + 1;
    while (i <= mid && j <= hi) {
      yield { t: 'compare', i, j, line: 4 };
      if (key(a[i] as number) <= key(a[j] as number)) temp.push(a[i++] as number);
      else temp.push(a[j++] as number);
    }
    while (i <= mid) temp.push(a[i++] as number);
    while (j <= hi) temp.push(a[j++] as number);
    const isLast = lo === 0 && hi === n - 1;
    for (let k = 0; k < temp.length; k++) {
      a[lo + k] = temp[k] as number;
      yield { t: 'write', i: lo + k, v: temp[k] as number, line: 5 };
      if (isLast) {
        marked[lo + k] = 1;
        yield { t: 'sorted', i: lo + k, line: 5 };
      }
    }
  }

  yield* sort(0, n - 1);
  yield* markRemaining(marked, 5);
  return a;
};
