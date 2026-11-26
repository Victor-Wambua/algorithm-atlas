import type { SortFn } from './common';
import { identityKey, markRemaining } from './common';

export const bubblePseudo = [
  'for pass ← 0 to n − 2',
  '  swapped ← false',
  '  for i ← 0 to n − 2 − pass',
  '    if a[i] > a[i + 1] then',
  '      swap(a[i], a[i + 1]); swapped ← true',
  '  a[n − 1 − pass] is now in its final place',
  '  if not swapped then stop   // already sorted',
];

export const bubbleSort: SortFn = function* (input, opts) {
  const key = opts?.key ?? identityKey;
  const a = [...input];
  const n = a.length;
  const marked = new Uint8Array(n);
  for (let pass = 0; pass < n - 1; pass++) {
    const last = n - 1 - pass;
    yield { t: 'range', lo: 0, hi: last, line: 0 };
    let swapped = false;
    for (let i = 0; i < last; i++) {
      yield { t: 'compare', i, j: i + 1, line: 3 };
      if (key(a[i] as number) > key(a[i + 1] as number)) {
        [a[i], a[i + 1]] = [a[i + 1] as number, a[i] as number];
        swapped = true;
        yield { t: 'swap', i, j: i + 1, line: 4 };
      }
    }
    marked[last] = 1;
    yield { t: 'sorted', i: last, line: 5 };
    if (!swapped) {
      yield* markRemaining(marked, 6);
      break;
    }
  }
  yield* markRemaining(marked, 6);
  return a;
};
