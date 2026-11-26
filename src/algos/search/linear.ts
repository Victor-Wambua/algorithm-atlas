import type { ArrayStep } from '../../domains/array';

export const linearPseudo = [
  'for i ← 0 to n − 1',
  '  if a[i] = target then return i',
  'return not found',
];

export function* linearSearch(
  input: readonly number[],
  target: number,
): Generator<ArrayStep, number> {
  for (let i = 0; i < input.length; i++) {
    yield { t: 'probe', i, line: 1 };
    if (input[i] === target) {
      yield { t: 'found', i, line: 1 };
      return i;
    }
  }
  yield { t: 'missing', line: 2 };
  return -1;
}
