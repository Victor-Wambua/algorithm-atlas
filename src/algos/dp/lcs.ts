import type { TableStep } from '../../domains/table';

export const lcsPseudo = [
  'for i ← 1 to m, for j ← 1 to n',
  '  if A[i] = B[j] then L[i][j] ← L[i − 1][j − 1] + 1',
  '  else L[i][j] ← max(L[i − 1][j], L[i][j − 1])',
  'walk back from L[m][n]: a match joins the answer and moves diagonally',
  'otherwise move toward the larger neighbour',
];

export interface LcsResult {
  length: number;
  text: string;
}

/** Longest common subsequence by table filling, then a walk back to recover one answer. */
export function* lcs(a: string, b: string): Generator<TableStep, LcsResult> {
  const m = a.length;
  const n = b.length;
  const L: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        yield { t: 'focus', i, j, deps: [i - 1, j - 1], rule: 'match', line: 1 };
        const v = (L[i - 1] as number[])[j - 1]! + 1;
        (L[i] as number[])[j] = v;
        yield { t: 'fill', i, j, v, cmp: false, take: true, line: 1 };
      } else {
        yield { t: 'focus', i, j, deps: [i - 1, j, i, j - 1], rule: 'skip', line: 2 };
        const v = Math.max((L[i - 1] as number[])[j]!, (L[i] as number[])[j - 1]!);
        (L[i] as number[])[j] = v;
        yield { t: 'fill', i, j, v, cmp: true, take: false, line: 2 };
      }
    }
  }
  let i = m;
  let j = n;
  let text = '';
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) {
      const ch = a[i - 1] as string;
      text = ch + text;
      yield { t: 'trace', i, j, ch, line: 3 };
      i--;
      j--;
    } else {
      yield { t: 'trace', i, j, line: 4 };
      if ((L[i - 1] as number[])[j]! >= (L[i] as number[])[j - 1]!) i--;
      else j--;
    }
  }
  yield { t: 'done', line: 3 };
  return { length: (L[m] as number[])[n]!, text };
}
