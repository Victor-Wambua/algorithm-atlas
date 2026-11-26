import type { GraphStep } from '../../domains/graph';

export interface Edge {
  to: number;
  w: number;
}

/** Minimal weighted-graph interface. Grids, and the random graphs used in tests, both implement it. */
export interface Graph {
  readonly size: number;
  edges(u: number): readonly Edge[];
}

export interface SearchResult {
  found: boolean;
  /** Shortest-known distance per node; Infinity if never reached. */
  dist: Float64Array;
  parent: Int32Array;
  /** Node ids from start to goal; empty when not found (or no goal was given). */
  path: number[];
  /** Total cost of `path` (sum of edge weights); 0 when empty. */
  cost: number;
}

export type SearchGenerator = Generator<GraphStep, SearchResult>;
export type SearchFn = (graph: Graph, start: number, goal?: number) => SearchGenerator;

export function fromEdgeList(
  size: number,
  list: ReadonlyArray<readonly [number, number, number]>,
  directed = false,
): Graph {
  const adj: Edge[][] = Array.from({ length: size }, () => []);
  for (const [u, v, w] of list) {
    adj[u]?.push({ to: v, w });
    if (!directed) adj[v]?.push({ to: u, w });
  }
  return { size, edges: (u) => adj[u] ?? [] };
}

/** Cost of walking `nodes`, using the cheapest parallel edge at each hop. */
export function pathCost(graph: Graph, nodes: readonly number[]): number {
  let total = 0;
  for (let k = 1; k < nodes.length; k++) {
    const u = nodes[k - 1] as number;
    const v = nodes[k] as number;
    let best = Infinity;
    for (const e of graph.edges(u)) if (e.to === v && e.w < best) best = e.w;
    total += best;
  }
  return total;
}

/** Follow parent links from `goal` back to `start`. */
export function walkBack(parent: Int32Array, start: number, goal: number): number[] {
  const out: number[] = [];
  for (let at = goal; at !== -1; at = parent[at] as number) {
    out.push(at);
    if (at === start) break;
  }
  return out.reverse();
}
