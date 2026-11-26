import type { SortFn } from './common';
import { identityKey, markRemaining } from './common';

export const selectionPseudo = [
  'for i ← 0 to n − 2',
  '  min ← i',
  '  for j ← i + 1 to n − 1',
  '    if a[j] < a[min] then min ← j',
  '  swap(a[i], a[min])   // a[i] is now final',
];

export const selectionSort: SortFn = function* (input, opts) {
  const key = opts?.key ?? identityKey;
  const a = [...input];
  const n = a.length;
  const marked = new Uint8Array(n);
  for (let i = 0; i < n - 1; i++) {
    yield { t: 'range', lo: i, hi: n - 1, line: 0 };
    let min = i;
    yield { t: 'hold', i: min, line: 1 };
    for (let j = i + 1; j < n; j++) {
      yield { t: 'compare', i: j, j: min, line: 3 };
      if (key(a[j] as number) < key(a[min] as number)) {
        min = j;
        yield { t: 'hold', i: min, line: 3 };
      }
    }
    if (min !== i) {
      [a[i], a[min]] = [a[min] as number, a[i] as number];
      yield { t: 'swap', i, j: min, line: 4 };
    }
    marked[i] = 1;
    yield { t: 'sorted', i, line: 4 };
  }
  yield { t: 'hold', i: -1, line: 4 };
  yield* markRemaining(marked, 4);
  return a;
};
