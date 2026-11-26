import type { SearchFn, SearchResult } from './graph';
import { pathCost, walkBack } from './graph';

export const bfsPseudo = [
  'queue ← [start]; mark start as seen',
  'while the queue is not empty',
  '  u ← queue.dequeue()',
  '  if u = goal then stop',
  '  for each neighbour v of u that is not seen',
  '    mark v; parent[v] ← u; queue.enqueue(v)',
  'walk parent links back from the goal',
];

/** Breadth-first search. Treats every step as cost 1, so it ignores edge weights. */
export const bfs: SearchFn = function* (graph, start, goal = -1) {
  const n = graph.size;
  const dist = new Float64Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const queue: number[] = [start];
  let head = 0;
  seen[start] = 1;
  dist[start] = 0;
  yield { t: 'discover', node: start, from: -1, dist: 0, line: 0 };
  let found = false;
  while (head < queue.length) {
    const u = queue[head++] as number;
    yield { t: 'visit', node: u, pri: dist[u] as number, line: 2 };
    if (u === goal) {
      found = true;
      break;
    }
    for (const { to: v } of graph.edges(u)) {
      if (seen[v]) continue;
      seen[v] = 1;
      parent[v] = u;
      dist[v] = (dist[u] as number) + 1;
      queue.push(v);
      yield { t: 'discover', node: v, from: u, dist: dist[v] as number, line: 5 };
    }
  }
  const result: SearchResult = { found, dist, parent, path: [], cost: 0 };
  if (goal >= 0) {
    if (found) {
      result.path = walkBack(parent, start, goal);
      result.cost = pathCost(graph, result.path);
      yield { t: 'path', nodes: result.path, cost: result.cost, line: 6 };
    } else {
      yield { t: 'nopath', line: 6 };
    }
  }
  return result;
};
