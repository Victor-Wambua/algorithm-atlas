import { astar } from './graph/astar';
import { bfs } from './graph/bfs';
import { dfs } from './graph/dfs';
import { dijkstra } from './graph/dijkstra';
import type { SearchFn } from './graph/graph';
import { manhattan, type GridSpec } from './graph/grid';
import { binarySearch } from './search/binary';
import { linearSearch } from './search/linear';
import {
  bubbleSort,
  heapSort,
  insertionSort,
  mergeSort,
  quickSort,
  selectionSort,
  type SortFn,
} from './sorting';
import type { ArrayStep } from '../domains/array';

export const SORT_FNS: Record<string, SortFn> = {
  bubble: bubbleSort,
  insertion: insertionSort,
  selection: selectionSort,
  merge: mergeSort,
  quick: quickSort,
  heap: heapSort,
};

export type SearchFnArray = (
  values: readonly number[],
  target: number,
) => Generator<ArrayStep, number>;

export const ARRAY_SEARCH_FNS: Record<string, SearchFnArray> = {
  linear: linearSearch,
  binary: binarySearch,
};

/** Grid search algorithm for an id. A* gets a Manhattan-distance heuristic for the given grid. */
export function gridAlgorithm(id: string, spec: GridSpec): SearchFn {
  switch (id) {
    case 'bfs':
      return bfs;
    case 'dfs':
      return dfs;
    case 'dijkstra':
      return dijkstra;
    case 'astar':
      return astar(manhattan(spec, spec.end));
    default:
      throw new Error(`Unknown grid algorithm: ${id}`);
  }
}
