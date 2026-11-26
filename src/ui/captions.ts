import type { ArrayState, ArrayStep } from '../domains/array';
import type { GraphState, GraphStep } from '../domains/graph';
import type { TableState, TableStep } from '../domains/table';

/**
 * Plain-language "what is happening now" captions, derived from a step and the state *after* it.
 * Pure functions, so they can be tested without a DOM.
 */

const n = (v: number | undefined): string => String(v ?? '?');

export function describeArray(
  algo: string,
  s: ArrayState,
  step: ArrayStep | undefined,
  atEnd: boolean,
): string {
  const len = s.arr.length;
  const search = algo === 'linear' || algo === 'binary';
  if (!step) {
    return search
      ? `Looking for ${s.target} in ${len} values. Press Play, or step forward with the right arrow.`
      : `${len} values, not yet sorted. Press Play, or step forward with the right arrow.`;
  }
  if (atEnd && !search) {
    return `Sorted. It took ${s.comparisons} comparisons, ${s.swaps} swaps and ${s.writes} writes.`;
  }
  const at = (i: number): number => s.arr[i] as number;
  switch (step.t) {
    case 'compare': {
      const a = at(step.i);
      const b = at(step.j);
      switch (algo) {
        case 'bubble':
          return `Is ${a} bigger than its right-hand neighbour ${b}? If so, swap them.`;
        case 'insertion':
          return `Is ${a} bigger than ${b}? If so, ${b} slides one place left.`;
        case 'selection':
          return `Is ${a} smaller than the smallest seen so far (${b})?`;
        case 'merge':
          return `Merging two sorted runs: which front item is smaller, ${a} or ${b}?`;
        case 'quick':
          return `Is ${a} smaller than the pivot ${b}? Smaller items go to the left side.`;
        case 'heap':
          return `Is the child ${a} bigger than ${b}? The biggest must sit on top.`;
        default:
          return `Comparing ${a} with ${b}.`;
      }
    }
    case 'swap':
      return `Swapped ${at(step.j)} and ${at(step.i)} (positions ${step.i + 1} and ${step.j + 1}).`;
    case 'write':
      return `Copied ${step.v} into position ${step.i + 1}.`;
    case 'hold':
      if (step.i < 0) return 'Nothing is being held any more.';
      switch (algo) {
        case 'quick':
          return `Pivot chosen: ${at(step.i)}.`;
        case 'selection':
          return `Smallest so far: ${at(step.i)} (position ${step.i + 1}).`;
        case 'insertion':
          return `Inserting ${at(step.i)}: it slides left until it fits.`;
        case 'heap':
          return `Checking ${at(step.i)} against its children.`;
        default:
          return `Holding position ${step.i + 1}.`;
      }
    case 'range':
      return step.hi < step.lo
        ? 'Nothing is left to search.'
        : `Working on positions ${step.lo + 1} to ${step.hi + 1}.`;
    case 'sorted':
      return `${at(step.i)} is in its final place (position ${step.i + 1}).`;
    case 'probe':
      return algo === 'binary'
        ? `Look at the middle item, ${at(step.i)} (position ${step.i + 1}). Target is ${s.target}.`
        : `Is ${at(step.i)} (position ${step.i + 1}) equal to ${s.target}?`;
    case 'found':
      return `Found ${s.target} at position ${step.i + 1} after ${s.comparisons} ${s.comparisons === 1 ? 'probe' : 'probes'}.`;
    case 'missing':
      return `${s.target} is not in the list. It took ${s.comparisons} ${s.comparisons === 1 ? 'probe' : 'probes'} to be sure.`;
    case 'note':
      return step.text;
  }
}

export interface GraphCaptionCtx {
  algo: string;
  cols: number;
}

export function describeGraph(
  ctx: GraphCaptionCtx,
  s: GraphState,
  step: GraphStep | undefined,
): string {
  const cell = (node: number): string =>
    `(${(node % ctx.cols) + 1}, ${Math.floor(node / ctx.cols) + 1})`;
  if (!step) {
    return 'Draw walls and hills on the map, drag the start and goal, then press Play.';
  }
  switch (step.t) {
    case 'visit':
      switch (ctx.algo) {
        case 'bfs':
          return `Take the next cell from the front of the queue: ${cell(step.node)}, ${n(step.pri)} steps from the start.`;
        case 'dfs':
          return `Pop ${cell(step.node)} off the stack and go deeper from there.`;
        case 'astar':
          return `Expand the cell with the best guess so far: ${cell(step.node)}, f = ${n(step.pri)} (cost so far plus distance still to go).`;
        default:
          return `Settle the cheapest cell: ${cell(step.node)} at total cost ${n(step.pri)}. No cheaper route to it can exist.`;
      }
    case 'discover':
      if (step.from < 0) return `Start at ${cell(step.node)}.`;
      switch (ctx.algo) {
        case 'bfs':
          return `${cell(step.node)} is new: add it to the back of the queue.`;
        case 'dfs':
          return `Push ${cell(step.node)} onto the stack.`;
        default:
          return `Reached ${cell(step.node)} from ${cell(step.from)} at cost ${n(step.dist)}.`;
      }
    case 'relax':
      return `Found a cheaper way into ${cell(step.node)}: cost ${n(step.dist)}. Update its route.`;
    case 'path':
      return `Goal reached. The route is ${step.nodes.length} cells long and costs ${step.cost}.`;
    case 'nopath':
      return `No route exists: the goal is walled off. ${s.visited} cells were explored to find that out.`;
    case 'note':
      return step.text;
  }
}

export interface TableCaptionCtx {
  kind: 'lcs' | 'knapsack';
  a?: string;
  b?: string;
  items?: ReadonlyArray<{ weight: number; value: number }>;
  capacity?: number;
}

export function describeTable(
  ctx: TableCaptionCtx,
  s: TableState,
  step: TableStep | undefined,
): string {
  if (!step) {
    return ctx.kind === 'lcs'
      ? 'Rows are letters of the first string, columns of the second. Each cell holds the longest common subsequence of the two prefixes.'
      : 'Rows are items considered so far, columns are capacity. Each cell holds the best total value that fits.';
  }
  switch (step.t) {
    case 'focus': {
      if (ctx.kind === 'lcs') {
        const x = ctx.a?.[step.i - 1];
        const y = ctx.b?.[step.j - 1];
        return step.rule === 'match'
          ? `${x} = ${y}: a match. Take the diagonal cell and add 1.`
          : `${x} ≠ ${y}: no match. Take the larger of the cell above and the cell to the left.`;
      }
      const item = ctx.items?.[step.i - 1];
      return step.rule === 'toobig'
        ? `Item ${step.i} (weight ${item?.weight}) does not fit in capacity ${step.j}. Copy the cell above.`
        : `Item ${step.i}: skip it (cell above) or take it (value ${item?.value} plus the best for capacity ${step.j - (item?.weight ?? 0)})?`;
    }
    case 'fill': {
      if (ctx.kind === 'lcs') {
        return step.take
          ? `Cell (${step.i}, ${step.j}) = ${step.v}.`
          : `Cell (${step.i}, ${step.j}) = ${step.v}, the larger neighbour.`;
      }
      return step.take
        ? `Taking item ${step.i} is better: cell = ${step.v}.`
        : `Best here is ${step.v}${s.took[step.i * s.cols + step.j] ? '' : ' without item ' + step.i}.`;
    }
    case 'trace':
      if (ctx.kind === 'lcs') {
        return step.ch
          ? `Walking back: ${step.ch} is part of the answer. Move diagonally.`
          : 'Walking back: no match here, so move toward the larger neighbour.';
      }
      return step.item
        ? `Walking back: this value differs from the cell above, so item ${step.item} was taken. Reduce capacity by its weight.`
        : `Walking back: same as the cell above, so item ${step.i} was skipped.`;
    case 'done':
      return ctx.kind === 'lcs'
        ? s.answer
          ? `Done. A longest common subsequence is "${s.answer}" (length ${s.answer.length}).`
          : 'Done. The two strings share no letters.'
        : `Done. Best value ${s.cells[s.cells.length - 1]} using items ${
            s.chosen
              .slice()
              .sort((p, q) => p - q)
              .join(', ') || 'none'
          }.`;
  }
}
