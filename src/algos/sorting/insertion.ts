import type { SortFn } from './common';
import { identityKey, markRemaining } from './common';

export const insertionPseudo = [
  'for i ← 1 to n − 1',
  '  j ← i',
  '  while j > 0 and a[j − 1] > a[j]',
  '    swap(a[j − 1], a[j])',
  '    j ← j − 1',
  '// a[0..i] is now sorted',
];

export const insertionSort: SortFn = function* (input, opts) {
  const key = opts?.key ?? identityKey;
  const a = [...input];
  const n = a.length;
  for (let i = 1; i < n; i++) {
    yield { t: 'range', lo: 0, hi: i, line: 0 };
    let j = i;
    yield { t: 'hold', i: j, line: 1 };
    while (j > 0) {
      yield { t: 'compare', i: j - 1, j, line: 2 };
      if (key(a[j - 1] as number) <= key(a[j] as number)) break;
      [a[j - 1], a[j]] = [a[j] as number, a[j - 1] as number];
      yield { t: 'swap', i: j - 1, j, line: 3 };
      j--;
      yield { t: 'hold', i: j, line: 4 };
    }
    yield { t: 'note', text: `The first ${i + 1} items are now in order.`, line: 5 };
  }
  yield { t: 'hold', i: -1, line: 5 };
  yield* markRemaining(new Uint8Array(n), 5);
  return a;
};
