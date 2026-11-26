import type { Graph, SearchFn } from './graph';
import { bestFirst } from './bestFirst';

export const astarPseudo = [
  'g[start] ← 0; push start with f = h(start)',
  'while the open set is not empty',
  '  u ← pop the node with the smallest f = g + h',
  '  if u is already settled then skip it',
  '  settle u; if u = goal then stop',
  '  for each edge (u, v, w):',
  '    if g[u] + w < g[v] then g[v] ← g[u] + w; parent[v] ← u; push v with f = g[v] + h(v)',
  'walk parent links back from the goal',
];

/**
 * A* with a caller-supplied heuristic. `h` must be admissible and consistent
 * (never overestimates, and obeys the triangle inequality) or optimality is lost.
 */
export function astar(h: (node: number) => number): SearchFn {
  return (graph: Graph, start: number, goal = -1) => bestFirst(graph, start, goal, h);
}
