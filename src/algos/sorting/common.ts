import type { ArrayStep } from '../../domains/array';

export interface SortOptions {
  /**
   * Sort key of a value. Defaults to the value itself. Tests use it to give equal keys
   * distinct identities so that stability can be checked.
   */
  key?: (value: number) => number;
}

export type SortGenerator = Generator<ArrayStep, number[]>;
export type SortFn = (input: readonly number[], opts?: SortOptions) => SortGenerator;

export const identityKey = (v: number): number => v;

/** Yield a `sorted` step for every position that has not been marked yet. */
export function* markRemaining(marked: Uint8Array, line: number): Generator<ArrayStep> {
  for (let i = 0; i < marked.length; i++) {
    if (!marked[i]) {
      marked[i] = 1;
      yield { t: 'sorted', i, line };
    }
  }
}
