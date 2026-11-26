import { makeRng } from '../src/core/rng';
import { fromEdgeList, type Graph } from '../src/algos/graph/graph';
import { rowsFor, type GridSpec } from '../src/algos/graph/grid';

/** Random integer arrays, deliberately including empty, tiny and duplicate-heavy ones. */
export function randomArrays(count: number, seed: number, maxLen = 60): number[][] {
  const rng = makeRng(seed);
  const out: number[][] = [[], [1], [2, 1], [1, 1], [3, 3, 3]];
  for (let k = 0; k < count; k++) {
    const len = rng.int(maxLen + 1);
    const range = [3, 10, 1000][rng.int(3)] as number;
    out.push(Array.from({ length: len }, () => rng.int(range)));
  }
  return out;
}

export const sortedCopy = (a: readonly number[]): number[] => [...a].sort((x, y) => x - y);

/** Random weighted graph; may be disconnected, directed, and contain parallel edges and self-loops. */
export function randomGraph(seed: number): {
  graph: Graph;
  edges: Array<[number, number, number]>;
  directed: boolean;
} {
  const rng = makeRng(seed);
  const size = 2 + rng.int(14);
  const m = rng.int(size * 3);
  const directed = rng.next() < 0.5;
  const edges: Array<[number, number, number]> = [];
  for (let i = 0; i < m; i++) edges.push([rng.int(size), rng.int(size), rng.int(12)]);
  return { graph: fromEdgeList(size, edges, directed), edges, directed };
}

/** Bellman-Ford: the slow, obviously-correct reference for single-source shortest paths. */
export function bellmanFord(
  size: number,
  edges: ReadonlyArray<readonly [number, number, number]>,
  directed: boolean,
  src: number,
): Float64Array {
  const dist = new Float64Array(size).fill(Infinity);
  dist[src] = 0;
  const all = directed
    ? edges
    : edges.flatMap(([u, v, w]) => [[u, v, w] as const, [v, u, w] as const]);
  for (let pass = 0; pass < size; pass++) {
    let changed = false;
    for (const [u, v, w] of all) {
      if ((dist[u] as number) + w < (dist[v] as number)) {
        dist[v] = (dist[u] as number) + w;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return dist;
}

/** Random grid with walls and weights; start and end are always open and distinct. */
export function randomGrid(seed: number, opts: { weighted: boolean; wallRate?: number }): GridSpec {
  const rng = makeRng(seed);
  const cols = 4 + rng.int(14);
  const rows = Math.max(4, rowsFor(cols) - 2 + rng.int(3));
  const wallRate = opts.wallRate ?? 0.28;
  const cost = new Uint8Array(cols * rows);
  for (let i = 0; i < cost.length; i++) {
    cost[i] = rng.next() < wallRate ? 0 : opts.weighted ? 1 + rng.int(9) : 1;
  }
  const start = rng.int(cost.length);
  let end = rng.int(cost.length);
  if (end === start) end = (start + 1) % cost.length;
  cost[start] = 1;
  cost[end] = 1;
  return { cols, rows, cost, start, end };
}
