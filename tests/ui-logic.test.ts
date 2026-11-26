import { describe, expect, it } from 'vitest';
import { ALGOS, GROUPS, SORTERS, findAlgo } from '../src/catalog';
import { ARRAY_SEARCH_FNS, SORT_FNS, gridAlgorithm } from '../src/algos/registry';
import {
  defaultGrid,
  generateMaze,
  applyTerrain,
  gridGraph,
  encodeCosts,
} from '../src/algos/graph/grid';
import { makeArray, makeSearchArray, pickTarget } from '../src/core/inputs';
import { makeItems, makeStrings } from '../src/core/dpInputs';
import { record } from '../src/core/timeline';
import { arrayDomain, initArrayState, type ArrayStep } from '../src/domains/array';
import { graphDomain, initGraphState } from '../src/domains/graph';
import { initTableState, tableDomain } from '../src/domains/table';
import { knapsack } from '../src/algos/dp/knapsack';
import { lcs } from '../src/algos/dp/lcs';
import { describeArray, describeGraph, describeTable } from '../src/ui/captions';
import { buildGridSpec, gridParams } from '../src/ui/gridConfig';
import {
  buildHash,
  parseHash,
  readArrayConfig,
  readGridConfig,
  readKnapsackConfig,
  readLcsConfig,
  N_LIMITS,
  DEFAULT_ROUTE_ID,
} from '../src/ui/hash';
import { speedToRate, SPEED_MAX, SPEED_MIN } from '../src/ui/player';

describe('URL hash (shareable state)', () => {
  it('round-trips an algorithm and its parameters', () => {
    const hash = buildHash('quick', { n: 40, seed: 7, shape: 'reversed', spd: undefined });
    expect(hash).toBe('#/quick?n=40&seed=7&shape=reversed');
    expect(parseHash(hash)).toEqual({
      id: 'quick',
      params: { n: '40', seed: '7', shape: 'reversed' },
    });
  });

  it('defaults to the first algorithm and survives junk', () => {
    expect(parseHash('').id).toBe(DEFAULT_ROUTE_ID);
    expect(parseHash('#/').id).toBe(DEFAULT_ROUTE_ID);
    expect(parseHash('#/<script>alert(1)</script>').id).toBe('scriptalert1script');
    expect(parseHash('#/bubble?n=%E0%A4%A&seed=3').params).toEqual({ seed: '3' });
    expect(parseHash('#/bubble?flag&x=1').params).toEqual({ flag: '', x: '1' });
  });

  it('encodes awkward characters', () => {
    const h = buildHash('lcs', { a: 'A B&C', b: 'x' });
    expect(parseHash(h).params['a']).toBe('A B&C');
  });

  it('clamps and defaults every numeric parameter', () => {
    const limits = N_LIMITS.sort;
    expect(
      readArrayConfig({ n: '9999', seed: '-5', shape: 'bogus', spd: '0' }, limits),
    ).toMatchObject({
      n: limits.max,
      seed: 0,
      shape: 'random',
      speed: SPEED_MIN,
    });
    expect(readArrayConfig({ n: 'abc' }, limits).n).toBe(limits.fallback);
    expect(readArrayConfig({ n: '1' }, limits).n).toBe(limits.min);
    expect(readArrayConfig({ spd: '500' }, limits).speed).toBe(SPEED_MAX);
    expect(readArrayConfig({ x: '42' }, limits).target).toBe(42);
    expect(readArrayConfig({}, limits).target).toBeUndefined();
  });

  it('reads grid, LCS and knapsack configs defensively', () => {
    expect(readGridConfig({ n: '2' }).cols).toBe(12);
    expect(readGridConfig({ n: '99' }).cols).toBe(48);
    expect(readGridConfig({ m: '5', t: '6' })).toMatchObject({ maze: 5, terrain: 6 });
    expect(readGridConfig({ g: 'x'.repeat(7000) }).g).toBeUndefined();
    expect(readLcsConfig({ a: 'ab<c>d!', b: '' })).toMatchObject({ a: 'ABCD', b: undefined });
    expect(readKnapsackConfig({ n: '50' }).n).toBe(N_LIMITS.knapsack.max);
  });

  it('maps the speed slider to an exponential rate between ~1 and ~1000 per second', () => {
    expect(speedToRate(SPEED_MIN)).toBeCloseTo(1, 5);
    expect(speedToRate(SPEED_MAX)).toBeCloseTo(1000, 3);
    expect(speedToRate(50)).toBeGreaterThan(speedToRate(49));
  });
});

describe('grid config from the URL', () => {
  it('rebuilds a hand-edited map exactly from its parameters', () => {
    const spec = applyTerrain(generateMaze(28, 5), 2);
    spec.cost[40] = 0;
    spec.cost[41] = 7;
    const p = gridParams(spec);
    const cfg = readGridConfig(
      Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])),
    );
    const rebuilt = buildGridSpec(cfg);
    expect(Array.from(rebuilt.cost)).toEqual(Array.from(spec.cost));
    expect([rebuilt.start, rebuilt.end]).toEqual([spec.start, spec.end]);
  });

  it('falls back to a valid map for corrupt or hostile parameters', () => {
    const size = defaultGrid(28).cost.length;
    // wrong-size cost string, start on a wall, start === end
    const bad = buildGridSpec(readGridConfig({ n: '28', g: '1x5', s: '99999', e: '99999' }));
    expect(bad.cost.length).toBe(size);
    expect(bad.start).not.toBe(bad.end);
    expect(bad.cost[bad.start]).not.toBe(0);
    expect(bad.cost[bad.end]).not.toBe(0);
    const allWalls = buildGridSpec(
      readGridConfig({ n: '12', g: encodeCosts(new Uint8Array(12 * 8)) }),
    );
    expect(allWalls.cost[allWalls.start]).not.toBe(0);
    expect(allWalls.start).not.toBe(allWalls.end);
  });

  it('generated maps need only seeds in the URL', () => {
    const a = buildGridSpec(readGridConfig({ n: '30', m: '9', t: '3' }));
    const b = applyTerrain(generateMaze(30, 9), 3);
    expect(Array.from(a.cost)).toEqual(Array.from(b.cost));
  });
});

describe('catalogue', () => {
  it('every algorithm has pseudo-code, complexity facts, and a runnable implementation', () => {
    expect(ALGOS).toHaveLength(14);
    for (const a of ALGOS) {
      expect(a.pseudo.length).toBeGreaterThan(2);
      expect(a.facts.length).toBeGreaterThan(1);
      expect(a.blurb.length).toBeGreaterThan(30);
      expect(GROUPS).toContain(a.group);
      if (a.kind === 'sort') expect(SORT_FNS[a.id]).toBeTypeOf('function');
      if (a.kind === 'search') expect(ARRAY_SEARCH_FNS[a.id]).toBeTypeOf('function');
      if (a.kind === 'grid') expect(gridAlgorithm(a.id, defaultGrid(20))).toBeTypeOf('function');
    }
    expect(new Set(ALGOS.map((a) => a.id)).size).toBe(ALGOS.length);
    expect(SORTERS).toHaveLength(6);
    expect(findAlgo('nope')).toBeUndefined();
  });

  it('every step of every algorithm points at a real pseudo-code line', () => {
    const arr = makeArray(20, 1, 'random');
    const sorted = makeSearchArray(20, 1, true);
    const spec = generateMaze(20, 3);
    const [sa, sb] = makeStrings(7, 2);
    const { items, capacity } = makeItems(5, 2);
    for (const a of ALGOS) {
      let lines: number[] = [];
      if (a.kind === 'sort')
        lines = record<ArrayStep, unknown>(
          (SORT_FNS[a.id] as NonNullable<(typeof SORT_FNS)[string]>)(arr),
        ).steps.map((s) => s.line);
      if (a.kind === 'search')
        lines = record<ArrayStep, unknown>(
          (ARRAY_SEARCH_FNS[a.id] as NonNullable<(typeof ARRAY_SEARCH_FNS)[string]>)(
            sorted,
            sorted[7] as number,
          ),
        ).steps.map((s) => s.line);
      if (a.kind === 'grid')
        lines = record(gridAlgorithm(a.id, spec)(gridGraph(spec), spec.start, spec.end)).steps.map(
          (s) => s.line,
        );
      if (a.id === 'lcs') lines = record(lcs(sa, sb)).steps.map((s) => s.line);
      if (a.id === 'knapsack') lines = record(knapsack(items, capacity)).steps.map((s) => s.line);
      expect(lines.length).toBeGreaterThan(0);
      for (const l of lines) {
        expect(l).toBeGreaterThanOrEqual(0);
        expect(l).toBeLessThan(a.pseudo.length);
      }
    }
  });
});

describe('plain-language captions', () => {
  const clean = (text: string): void => {
    expect(text.length).toBeGreaterThan(3);
    expect(text).not.toMatch(/undefined|NaN|\[object/);
  };

  it('array algorithms describe every step sensibly', () => {
    const values = makeArray(18, 4, 'random');
    const sorted = makeSearchArray(18, 4, true);
    const runs: Array<[string, number[], ArrayStep[], number]> = [];
    for (const id of Object.keys(SORT_FNS)) {
      runs.push([
        id,
        values,
        record<ArrayStep, unknown>((SORT_FNS[id] as NonNullable<(typeof SORT_FNS)[string]>)(values))
          .steps,
        0,
      ]);
    }
    for (const id of Object.keys(ARRAY_SEARCH_FNS)) {
      const target = id === 'binary' ? (sorted[3] as number) : 12345;
      const list = id === 'binary' ? sorted : values;
      runs.push([
        id,
        list,
        record<ArrayStep, unknown>(
          (ARRAY_SEARCH_FNS[id] as NonNullable<(typeof ARRAY_SEARCH_FNS)[string]>)(list, target),
        ).steps,
        target,
      ]);
    }
    for (const [id, list, steps, target] of runs) {
      const st = initArrayState(list, target);
      clean(describeArray(id, st, undefined, false));
      steps.forEach((step, k) => {
        arrayDomain.apply(st, step);
        clean(describeArray(id, st, step, k === steps.length - 1));
      });
    }
  });

  it('graph and table algorithms describe every step sensibly', () => {
    const spec = applyTerrain(generateMaze(20, 3), 4);
    for (const id of ['bfs', 'dfs', 'dijkstra', 'astar']) {
      const { steps } = record(gridAlgorithm(id, spec)(gridGraph(spec), spec.start, spec.end));
      const st = initGraphState(spec.cols * spec.rows);
      clean(describeGraph({ algo: id, cols: spec.cols }, st, undefined));
      for (const step of steps) {
        graphDomain.apply(st, step);
        clean(describeGraph({ algo: id, cols: spec.cols }, st, step));
      }
    }
    const [a, b] = makeStrings(6, 1);
    const l = record(lcs(a, b));
    const st = initTableState(a.length + 1, b.length + 1);
    for (const step of l.steps) {
      tableDomain.apply(st, step);
      clean(describeTable({ kind: 'lcs', a, b }, st, step));
    }
    expect(describeTable({ kind: 'lcs', a, b }, st, l.steps.at(-1))).toContain(l.result.text);
    const { items, capacity } = makeItems(5, 1);
    const k = record(knapsack(items, capacity));
    const st2 = initTableState(items.length + 1, capacity + 1);
    for (const step of k.steps) {
      tableDomain.apply(st2, step);
      clean(describeTable({ kind: 'knapsack', items, capacity }, st2, step));
    }
    expect(describeTable({ kind: 'knapsack', items, capacity }, st2, k.steps.at(-1))).toContain(
      String(k.result.best),
    );
  });

  it('sorted caption reports the final counters', () => {
    const arr = makeArray(10, 1, 'random');
    const { steps } = record<ArrayStep, unknown>(SORT_FNS['bubble']!(arr));
    const st = initArrayState(arr);
    for (const s of steps) arrayDomain.apply(st, s);
    const text = describeArray('bubble', st, steps.at(-1), true);
    expect(text).toContain(`${st.comparisons} comparisons`);
    expect(pickTarget(arr, 1)).toBeGreaterThan(0);
  });
});
