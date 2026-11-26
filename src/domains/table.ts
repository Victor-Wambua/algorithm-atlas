import type { Domain } from '../core/timeline';

export type TableRule = 'base' | 'match' | 'skip' | 'toobig' | 'choose';

/**
 * Step events for dynamic-programming tables. Cells are addressed by (i, j) = (row, column).
 * `deps` is a flat list [i0, j0, i1, j1, ...] of the cells the current one is computed from.
 */
export type TableStep =
  | { t: 'focus'; i: number; j: number; deps: number[]; rule: TableRule; line: number }
  | { t: 'fill'; i: number; j: number; v: number; cmp: boolean; take: boolean; line: number }
  /** Walk-back: cell (i, j) is on the solution path. `ch` extends an LCS; `item` is a chosen item (1-based). */
  | { t: 'trace'; i: number; j: number; ch?: string; item?: number; line: number }
  | { t: 'done'; line: number };

export interface TableState {
  rows: number;
  cols: number;
  cells: Int32Array;
  filled: Uint8Array;
  /** 1 where the cell was filled by "take" (knapsack) or by a match (LCS). */
  took: Uint8Array;
  focusI: number;
  focusJ: number;
  deps: readonly number[];
  rule: TableRule | null;
  trace: number[];
  answer: string;
  chosen: number[];
  cellsFilled: number;
  comparisons: number;
  finished: boolean;
}

/** Row 0 and column 0 are base cases: already filled with 0. */
export function initTableState(rows: number, cols: number): TableState {
  const filled = new Uint8Array(rows * cols);
  for (let j = 0; j < cols; j++) filled[j] = 1;
  for (let i = 0; i < rows; i++) filled[i * cols] = 1;
  return {
    rows,
    cols,
    cells: new Int32Array(rows * cols),
    filled,
    took: new Uint8Array(rows * cols),
    focusI: -1,
    focusJ: -1,
    deps: [],
    rule: null,
    trace: [],
    answer: '',
    chosen: [],
    cellsFilled: 0,
    comparisons: 0,
    finished: false,
  };
}

export const tableDomain: Domain<TableState, TableStep> = {
  clone(s) {
    return {
      ...s,
      cells: s.cells.slice(),
      filled: s.filled.slice(),
      took: s.took.slice(),
      trace: s.trace.slice(),
      chosen: s.chosen.slice(),
    };
  },
  apply(s, step) {
    switch (step.t) {
      case 'focus':
        s.focusI = step.i;
        s.focusJ = step.j;
        s.deps = step.deps;
        s.rule = step.rule;
        break;
      case 'fill': {
        const at = step.i * s.cols + step.j;
        s.cells[at] = step.v;
        s.filled[at] = 1;
        s.took[at] = step.take ? 1 : 0;
        s.cellsFilled++;
        if (step.cmp) s.comparisons++;
        break;
      }
      case 'trace':
        s.focusI = s.focusJ = -1;
        s.deps = [];
        s.rule = null;
        s.trace.push(step.i * s.cols + step.j);
        if (step.ch !== undefined) s.answer = step.ch + s.answer;
        if (step.item !== undefined) s.chosen.push(step.item);
        break;
      case 'done':
        s.focusI = s.focusJ = -1;
        s.deps = [];
        s.rule = null;
        s.finished = true;
        break;
    }
  },
};
