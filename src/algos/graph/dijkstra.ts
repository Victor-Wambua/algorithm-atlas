import type { SearchFn } from './graph';
import { bestFirst } from './bestFirst';

export const dijkstraPseudo = [
  'dist[start] ← 0; push start with priority 0',
  'while the queue is not empty',
  '  u ← pop the node with the smallest dist',
  '  if u is already settled then skip it   // stale entry',
  '  settle u; if u = goal then stop',
  '  for each edge (u, v, w):',
  '    if dist[u] + w < dist[v] then dist[v] ← dist[u] + w; parent[v] ← u; push v',
  'walk parent links back from the goal',
];

/** Dijkstra's algorithm. Weights must be non-negative. */
export const dijkstra: SearchFn = (graph, start, goal = -1) =>
  bestFirst(graph, start, goal, () => 0);
