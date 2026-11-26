import type { ArrayStep } from '../../domains/array';

export const binaryPseudo = [
  'lo ← 0; hi ← n − 1',
  'while lo ≤ hi',
  '  mid ← ⌊(lo + hi) / 2⌋',
  '  if a[mid] = target then return mid',
  '  else if a[mid] < target then lo ← mid + 1',
  '  else hi ← mid − 1',
  'return not found',
];

/** Binary search. The input must already be sorted ascending. */
export function* binarySearch(
  input: readonly number[],
  target: number,
): Generator<ArrayStep, number> {
  let lo = 0;
  let hi = input.length - 1;
  while (lo <= hi) {
    yield { t: 'range', lo, hi, line: 1 };
    const mid = (lo + hi) >> 1;
    yield { t: 'probe', i: mid, line: 2 };
    const v = input[mid] as number;
    if (v === target) {
      yield { t: 'found', i: mid, line: 3 };
      return mid;
    }
    if (v < target) {
      lo = mid + 1;
      yield { t: 'note', text: `${v} is smaller than ${target}: discard the left half.`, line: 4 };
    } else {
      hi = mid - 1;
      yield { t: 'note', text: `${v} is bigger than ${target}: discard the right half.`, line: 5 };
    }
  }
  yield { t: 'range', lo: 0, hi: -1, line: 1 };
  yield { t: 'missing', line: 6 };
  return -1;
}
