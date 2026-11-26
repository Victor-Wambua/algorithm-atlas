import type { Domain } from '../core/timeline';

/** Step events for graph and grid search. `node` is a node id (grid: y * cols + x). */
export type GraphStep =
  /** `node` leaves the frontier and is processed. `pri` is its priority (distance, or f for A*). */
  | { t: 'visit'; node: number; pri: number; line: number }
  /** `node` is seen for the first time (or pushed again by DFS) via `from` (-1 for the start). */
  | { t: 'discover'; node: number; from: number; dist: number; line: number }
  /** A shorter route to an already-seen node was found. */
  | { t: 'relax'; node: number; from: number; dist: number; line: number }
  | { t: 'path'; nodes: number[]; cost: number; line: number }
  | { t: 'nopath'; line: number }
  | { t: 'note'; text: string; line: number };

export const UNSEEN = 0;
export const FRONTIER = 1;
export const VISITED = 2;

export interface GraphState {
  status: Uint8Array;
  /** Best known distance from the start; -1 while unseen. */
  dist: Float64Array;
  parent: Int32Array;
  current: number;
  path: readonly number[];
  pathCost: number;
  noPath: boolean;
  visited: number;
  frontier: number;
  discovered: number;
  relaxations: number;
  lastPri: number;
}

export function initGraphState(size: number): GraphState {
  return {
    status: new Uint8Array(size),
    dist: new Float64Array(size).fill(-1),
    parent: new Int32Array(size).fill(-1),
    current: -1,
    path: [],
    pathCost: 0,
    noPath: false,
    visited: 0,
    frontier: 0,
    discovered: 0,
    relaxations: 0,
    lastPri: 0,
  };
}

export const graphDomain: Domain<GraphState, GraphStep> = {
  clone(s) {
    return {
      ...s,
      status: s.status.slice(),
      dist: s.dist.slice(),
      parent: s.parent.slice(),
    };
  },
  apply(s, step) {
    switch (step.t) {
      case 'visit':
        s.status[step.node] = VISITED;
        s.current = step.node;
        s.lastPri = step.pri;
        s.visited++;
        s.frontier = Math.max(0, s.frontier - 1);
        break;
      case 'discover':
        if (s.status[step.node] === UNSEEN) {
          s.status[step.node] = FRONTIER;
          s.frontier++;
        }
        s.dist[step.node] = step.dist;
        s.parent[step.node] = step.from;
        s.discovered++;
        break;
      case 'relax':
        s.dist[step.node] = step.dist;
        s.parent[step.node] = step.from;
        s.relaxations++;
        break;
      case 'path':
        s.path = step.nodes;
        s.pathCost = step.cost;
        break;
      case 'nopath':
        s.noPath = true;
        break;
      case 'note':
        break;
    }
  },
};
