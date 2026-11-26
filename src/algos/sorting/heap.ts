import type { ArrayStep } from '../../domains/array';
import type { SortFn } from './common';
import { identityKey, markRemaining } from './common';

export const heapPseudo = [
  'build a max-heap from the array',
  'for end ← n − 1 down to 1',
  '  swap(a[0], a[end])   // the maximum goes to its final place',
  '  heap size ← end',
  '  sift a[0] down: swap with the larger child while a child is bigger',
];

export const heapSort: SortFn = function* (input, opts) {
  const key = opts?.key ?? identityKey;
  const a = [...input];
  const n = a.length;
  const marked = new Uint8Array(n);

  function* siftDown(start: number, size: number): Generator<ArrayStep> {
    let root = start;
    for (;;) {
      yield { t: 'hold', i: root, line: 4 };
      const l = 2 * root + 1;
      const r = l + 1;
      let largest = root;
      if (l < size) {
        yield { t: 'compare', i: l, j: largest, line: 4 };
        if (key(a[l] as number) > key(a[largest] as number)) largest = l;
      }
      if (r < size) {
        yield { t: 'compare', i: r, j: largest, line: 4 };
        if (key(a[r] as number) > key(a[largest] as number)) largest = r;
      }
      if (largest === root) return;
      [a[root], a[largest]] = [a[largest] as number, a[root] as number];
      yield { t: 'swap', i: root, j: largest, line: 4 };
      root = largest;
    }
  }

  if (n > 1) {
    yield {
      t: 'note',
      text: 'Build a max-heap: every parent must be at least as big as its children.',
      line: 0,
    };
    yield { t: 'range', lo: 0, hi: n - 1, line: 0 };
    for (let s = (n >> 1) - 1; s >= 0; s--) yield* siftDown(s, n);
    for (let end = n - 1; end >= 1; end--) {
      yield { t: 'hold', i: 0, line: 2 };
      [a[0], a[end]] = [a[end] as number, a[0] as number];
      yield { t: 'swap', i: 0, j: end, line: 2 };
      marked[end] = 1;
      yield { t: 'sorted', i: end, line: 2 };
      yield { t: 'range', lo: 0, hi: end - 1, line: 3 };
      yield* siftDown(0, end);
    }
  }
  yield { t: 'hold', i: -1, line: 4 };
  yield* markRemaining(marked, 4);
  return a;
};
