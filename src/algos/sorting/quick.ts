import type { SortFn } from './common';
import { identityKey, markRemaining } from './common';

export const quickPseudo = [
  'quickSort(lo, hi)',
  '  if lo ≥ hi then return',
  '  pivot ← a[hi]; i ← lo',
  '  for j ← lo to hi − 1',
  '    if a[j] < pivot then swap(a[i], a[j]); i ← i + 1',
  '  swap(a[i], a[hi])   // pivot lands in its final place',
  '  quickSort(lo, i − 1); quickSort(i + 1, hi)',
];

/** Quick sort, Lomuto partition, last element as pivot. Iterative, so deep recursion is not a risk. */
export const quickSort: SortFn = function* (input, opts) {
  const key = opts?.key ?? identityKey;
  const a = [...input];
  const n = a.length;
  const marked = new Uint8Array(n);
  const stack: Array<[number, number]> = [[0, n - 1]];
  while (stack.length > 0) {
    const [lo, hi] = stack.pop() as [number, number];
    if (lo > hi) continue;
    yield { t: 'range', lo, hi, line: 0 };
    if (lo === hi) {
      marked[lo] = 1;
      yield { t: 'sorted', i: lo, line: 1 };
      continue;
    }
    yield { t: 'hold', i: hi, line: 2 };
    let i = lo;
    for (let j = lo; j < hi; j++) {
      yield { t: 'compare', i: j, j: hi, line: 4 };
      if (key(a[j] as number) < key(a[hi] as number)) {
        if (i !== j) {
          [a[i], a[j]] = [a[j] as number, a[i] as number];
          yield { t: 'swap', i, j, line: 4 };
        }
        i++;
      }
    }
    if (i !== hi) {
      [a[i], a[hi]] = [a[hi] as number, a[i] as number];
      yield { t: 'swap', i, j: hi, line: 5 };
    }
    yield { t: 'hold', i, line: 5 };
    marked[i] = 1;
    yield { t: 'sorted', i, line: 5 };
    // Push the right half first so the left half is sorted first.
    stack.push([i + 1, hi]);
    stack.push([lo, i - 1]);
  }
  yield { t: 'hold', i: -1, line: 6 };
  yield* markRemaining(marked, 6);
  return a;
};
