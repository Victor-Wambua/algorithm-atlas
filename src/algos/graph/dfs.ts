import type { SearchFn, SearchResult } from './graph';
import { pathCost, walkBack } from './graph';

export const dfsPseudo = [
  'stack ← [start]',
  'while the stack is not empty',
  '  u ← stack.pop()',
  '  if u was already visited then skip it',
  '  visit u; if u = goal then stop',
  '  for each neighbour v not yet visited: parent[v] ← u; push v',
  'walk parent links back from the goal',
];

/** Depth-first search with an explicit stack. Finds a path, not necessarily a short one. */
export const dfs: SearchFn = function* (graph, start, goal = -1) {
  const n = graph.size;
  const dist = new Float64Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  const visited = new Uint8Array(n);
  const stack: number[] = [start];
  dist[start] = 0;
  yield { t: 'discover', node: start, from: -1, dist: 0, line: 0 };
  let found = false;
  while (stack.length > 0) {
    const u = stack.pop() as number;
    if (visited[u]) continue;
    visited[u] = 1;
    yield { t: 'visit', node: u, pri: dist[u] as number, line: 4 };
    if (u === goal) {
      found = true;
      break;
    }
    const next = graph.edges(u).filter((e) => !visited[e.to]);
    // Push in reverse so the first neighbour is explored first.
    for (let k = next.length - 1; k >= 0; k--) {
      const v = (next[k] as { to: number }).to;
      parent[v] = u;
      dist[v] = (dist[u] as number) + 1;
      stack.push(v);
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
