import { describe, expect, it } from 'vitest';
import { astar } from '../src/algos/graph/astar';
import { bfs } from '../src/algos/graph/bfs';
import { dfs } from '../src/algos/graph/dfs';
import { dijkstra } from '../src/algos/graph/dijkstra';
import { fromEdgeList, pathCost, type Graph, type SearchFn } from '../src/algos/graph/graph';
import {
  applyTerrain,
  decodeCosts,
  defaultGrid,
  encodeCosts,
  generateMaze,
  gridGraph,
  manhattan,
  rowsFor,
  type GridSpec,
} from '../src/algos/graph/grid';
import { record } from '../src/core/timeline';
import { graphDomain, initGraphState, VISITED, type GraphStep } from '../src/domains/graph';
import { bellmanFord, randomGraph, randomGrid } from './helpers';

const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

function validPath(spec: GridSpec, path: number[]): boolean {
  if (path.length === 0 || path[0] !== spec.start || path.at(-1) !== spec.end) return false;
  const g = gridGraph(spec);
  for (let k = 1; k < path.length; k++) {
    if (!g.edges(path[k - 1] as number).some((e) => e.to === path[k])) return false;
  }
  return new Set(path).size === path.length && path.every((c) => spec.cost[c] !== 0);
}

describe('Dijkstra vs Bellman-Ford on random graphs', () => {
  it('computes identical distances from every source (300 graphs, directed and undirected)', () => {
    for (const seed of SEEDS) {
      const { graph, edges, directed } = randomGraph(seed);
      for (let src = 0; src < Math.min(graph.size, 3); src++) {
        const { result } = record(dijkstra(graph, src));
        const ref = bellmanFord(graph.size, edges, directed, src);
        expect(Array.from(result.dist)).toEqual(Array.from(ref));
      }
    }
  });

  it('stopping early at a goal still reports the exact shortest cost to it', () => {
    for (const seed of SEEDS) {
      const { graph, edges, directed } = randomGraph(seed);
      const goal = graph.size - 1;
      const { result } = record(dijkstra(graph, 0, goal));
      const ref = bellmanFord(graph.size, edges, directed, 0)[goal] as number;
      expect(result.found).toBe(Number.isFinite(ref));
      if (result.found) {
        expect(result.cost).toBe(ref);
        expect(pathCost(graph, result.path)).toBe(ref);
        expect(result.path[0]).toBe(0);
        expect(result.path.at(-1)).toBe(goal);
      }
    }
  });
});

describe('A* on grids', () => {
  const run = (fn: SearchFn, spec: GridSpec) => record(fn(gridGraph(spec), spec.start, spec.end));

  it('finds a path of the same cost as Dijkstra (weighted grids)', () => {
    let reachable = 0;
    for (const seed of SEEDS) {
      const spec = randomGrid(seed, { weighted: true });
      const d = run(dijkstra, spec).result;
      const a = run(astar(manhattan(spec, spec.end)), spec).result;
      expect(a.found).toBe(d.found);
      if (d.found) {
        reachable++;
        expect(a.cost).toBe(d.cost);
        expect(validPath(spec, a.path)).toBe(true);
      }
    }
    expect(reachable).toBeGreaterThan(100); // the property was exercised, not vacuous
  });

  it('matches BFS path length on unweighted grids, and explores no more cells than Dijkstra', () => {
    for (const seed of SEEDS) {
      const spec = randomGrid(seed, { weighted: false });
      const b = run(bfs, spec).result;
      const aRun = run(astar(manhattan(spec, spec.end)), spec);
      const dRun = run(dijkstra, spec);
      expect(aRun.result.found).toBe(b.found);
      if (b.found) {
        expect(aRun.result.cost).toBe(b.path.length - 1);
        expect(aRun.result.cost).toBe(dRun.result.cost);
        const visits = (steps: GraphStep[]) => steps.filter((s) => s.t === 'visit').length;
        expect(visits(aRun.steps)).toBeLessThanOrEqual(visits(dRun.steps));
      }
    }
  });

  it('agrees on every default and maze map too', () => {
    for (const cols of [12, 20, 28, 47, 48]) {
      for (const spec of [
        defaultGrid(cols),
        generateMaze(cols, cols),
        applyTerrain(generateMaze(cols, 3), 9),
      ]) {
        const d = run(dijkstra, spec).result;
        const a = run(astar(manhattan(spec, spec.end)), spec).result;
        expect(d.found).toBe(true);
        expect(a.cost).toBe(d.cost);
      }
    }
  });
});

describe('BFS and DFS', () => {
  const run = (fn: SearchFn, spec: GridSpec) => record(fn(gridGraph(spec), spec.start, spec.end));

  it('BFS finds the fewest-steps path, equal to unit-weight Dijkstra, even on weighted grids', () => {
    for (const seed of SEEDS) {
      const spec = randomGrid(seed, { weighted: true });
      const g = gridGraph(spec);
      const unit: Graph = {
        size: g.size,
        edges: (u) => g.edges(u).map((e) => ({ to: e.to, w: 1 })),
      };
      const b = run(bfs, spec).result;
      const ref = record(dijkstra(unit, spec.start, spec.end)).result;
      expect(b.found).toBe(ref.found);
      if (b.found) {
        expect(b.path.length - 1).toBe(ref.cost);
        expect(validPath(spec, b.path)).toBe(true);
      }
    }
  });

  it('DFS reaches the goal exactly when BFS does, with a valid (not necessarily shortest) path', () => {
    for (const seed of SEEDS) {
      const spec = randomGrid(seed, { weighted: true });
      const b = run(bfs, spec).result;
      const d = run(dfs, spec).result;
      expect(d.found).toBe(b.found);
      if (d.found) {
        expect(validPath(spec, d.path)).toBe(true);
        expect(d.path.length).toBeGreaterThanOrEqual(b.path.length);
      }
    }
  });

  it('reports "no path" when the goal is walled off', () => {
    const spec = defaultGrid(16);
    // Surround the goal with walls.
    const g = gridGraph(spec);
    for (const e of g.edges(spec.end)) spec.cost[e.to] = 0;
    for (const fn of [bfs, dfs, dijkstra, astar(manhattan(spec, spec.end))]) {
      const { steps, result } = run(fn, spec);
      expect(result.found).toBe(false);
      expect(steps.at(-1)?.t).toBe('nopath');
    }
  });

  it('handles start === goal', () => {
    const g = fromEdgeList(3, [[0, 1, 1]]);
    for (const fn of [bfs, dfs, dijkstra]) {
      const { result } = record(fn(g, 1, 1));
      expect(result.found).toBe(true);
      expect(result.path).toEqual([1]);
      expect(result.cost).toBe(0);
    }
  });
});

describe('step-stream invariants (replay reproduces the result)', () => {
  const fns: Array<[string, (spec: GridSpec) => SearchFn]> = [
    ['bfs', () => bfs],
    ['dfs', () => dfs],
    ['dijkstra', () => dijkstra],
    ['astar', (spec) => astar(manhattan(spec, spec.end))],
  ];

  for (const [name, make] of fns) {
    it(`${name}: replayed state matches the returned distances, parents, path and counters`, () => {
      for (const seed of SEEDS.slice(0, 120)) {
        const spec = randomGrid(seed, { weighted: true });
        const graph = gridGraph(spec);
        const { steps, result } = record(make(spec)(graph, spec.start, spec.end));
        const st = initGraphState(graph.size);
        for (const s of steps) graphDomain.apply(st, s);

        expect(st.visited).toBe(steps.filter((s) => s.t === 'visit').length);
        expect(st.path).toEqual(result.path);
        expect(st.noPath).toBe(!result.found);
        // A node is visited at most once, and only after it was discovered.
        const seen = new Set<number>();
        const discovered = new Set<number>();
        for (const s of steps) {
          if (s.t === 'discover') discovered.add(s.node);
          if (s.t === 'visit') {
            expect(discovered.has(s.node)).toBe(true);
            expect(seen.has(s.node)).toBe(false);
            seen.add(s.node);
          }
        }
        for (let i = 0; i < graph.size; i++) {
          if (st.status[i] !== 0) {
            expect(st.dist[i]).toBe(result.dist[i]);
            expect(st.parent[i]).toBe(result.parent[i]);
          }
          if (st.status[i] === VISITED) expect(seen.has(i)).toBe(true);
        }
        // Frontier counter equals (discovered, not yet visited).
        expect(st.frontier).toBe([...discovered].filter((n) => !seen.has(n)).length);
      }
    });
  }

  it('never steps onto a wall', () => {
    for (const seed of SEEDS.slice(0, 80)) {
      const spec = randomGrid(seed, { weighted: true, wallRate: 0.4 });
      for (const [, make] of fns) {
        const { steps } = record(make(spec)(gridGraph(spec), spec.start, spec.end));
        for (const s of steps) if ('node' in s) expect(spec.cost[s.node]).not.toBe(0);
      }
    }
  });
});

describe('grid construction', () => {
  it('mazes are deterministic, keep start and goal open, and are always solvable', () => {
    for (const cols of [12, 13, 28, 29, 48]) {
      for (const seed of [1, 2, 3, 50]) {
        const a = generateMaze(cols, seed);
        const b = generateMaze(cols, seed);
        expect(Array.from(a.cost)).toEqual(Array.from(b.cost));
        expect(a.rows).toBe(rowsFor(cols));
        expect(a.cost[a.start]).toBe(1);
        expect(a.cost[a.end]).toBe(1);
        expect(a.start).not.toBe(a.end);
        expect(record(bfs(gridGraph(a), a.start, a.end)).result.found).toBe(true);
        expect(Array.from(a.cost).some((c) => c === 0)).toBe(true);
      }
    }
    expect(Array.from(generateMaze(28, 1).cost)).not.toEqual(Array.from(generateMaze(28, 2).cost));
  });

  it('terrain only raises open cells and never touches walls, start or goal', () => {
    const base = generateMaze(28, 4);
    const t = applyTerrain(base, 8);
    let raised = 0;
    for (let i = 0; i < base.cost.length; i++) {
      if (base.cost[i] === 0) expect(t.cost[i]).toBe(0);
      else {
        expect(t.cost[i]).toBeGreaterThanOrEqual(1);
        expect(t.cost[i]).toBeLessThanOrEqual(9);
        if ((t.cost[i] as number) > 1) raised++;
      }
    }
    expect(t.cost[base.start]).toBe(1);
    expect(t.cost[base.end]).toBe(1);
    expect(raised).toBeGreaterThan(5);
  });

  it('run-length encoding round-trips and rejects malformed or mis-sized input', () => {
    for (const seed of [1, 2, 3]) {
      const spec = applyTerrain(generateMaze(30, seed), seed);
      const text = encodeCosts(spec.cost);
      expect(Array.from(decodeCosts(text, spec.cost.length) as Uint8Array)).toEqual(
        Array.from(spec.cost),
      );
    }
    expect(decodeCosts('1x5', 6)).toBeNull();
    expect(decodeCosts('1x7', 6)).toBeNull();
    expect(decodeCosts('1x3,zz', 6)).toBeNull();
    expect(decodeCosts('', 6)).toBeNull();
    expect(decodeCosts('1x3,0x3', 6)).not.toBeNull();
  });

  it('the default scene needs a detour and is solvable at every width', () => {
    for (let cols = 12; cols <= 48; cols++) {
      const spec = defaultGrid(cols);
      const { result } = record(bfs(gridGraph(spec), spec.start, spec.end));
      expect(result.found).toBe(true);
      const manhattanDist = manhattan(spec, spec.end)(spec.start);
      expect(result.path.length - 1).toBeGreaterThan(manhattanDist);
    }
  });
});
