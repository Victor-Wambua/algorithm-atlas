import { MinHeap } from '../../core/heap';
import type { Graph, SearchGenerator, SearchResult } from './graph';
import { pathCost, walkBack } from './graph';

/**
 * Shared engine for Dijkstra and A*: pop the cheapest node, settle it, relax its edges.
 * With `h` = 0 it is Dijkstra. With an admissible, consistent `h` it is A*:
 * the heuristic only changes the order in which nodes are popped, never the answer.
 * Edge weights must be non-negative.
 */
export function* bestFirst(
  graph: Graph,
  start: number,
  goal: number,
  h: (node: number) => number,
): SearchGenerator {
  const n = graph.size;
  const dist = new Float64Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  const settled = new Uint8Array(n);
  const heap = new MinHeap();
  dist[start] = 0;
  heap.push(start, h(start), h(start));
  yield { t: 'discover', node: start, from: -1, dist: 0, line: 0 };
  let found = false;
  for (let top = heap.pop(); top !== undefined; top = heap.pop()) {
    const u = top.value;
    if (settled[u]) continue; // stale heap entry (lazy deletion)
    settled[u] = 1;
    yield { t: 'visit', node: u, pri: top.primary, line: 4 };
    if (u === goal) {
      found = true;
      break;
    }
    const du = dist[u] as number;
    for (const { to: v, w } of graph.edges(u)) {
      if (settled[v]) continue;
      const alt = du + w;
      if (alt < (dist[v] as number)) {
        const firstTime = dist[v] === Infinity;
        dist[v] = alt;
        parent[v] = u;
        heap.push(v, alt + h(v), h(v));
        yield firstTime
          ? { t: 'discover', node: v, from: u, dist: alt, line: 6 }
          : { t: 'relax', node: v, from: u, dist: alt, line: 6 };
      }
    }
  }
  const result: SearchResult = { found, dist, parent, path: [], cost: 0 };
  if (goal >= 0) {
    if (found) {
      result.path = walkBack(parent, start, goal);
      result.cost = pathCost(graph, result.path);
      yield { t: 'path', nodes: result.path, cost: result.cost, line: 7 };
    } else {
      yield { t: 'nopath', line: 7 };
    }
  }
  return result;
}
