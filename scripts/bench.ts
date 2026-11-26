/**
 * Measures how the generator + recorder design behaves on large inputs.
 * Run with `npm run bench`. Numbers depend on the machine; the point is the shape of the cost.
 */
import { performance } from 'node:perf_hooks';
import { makeArray } from '../src/core/inputs';
import { Timeline, record } from '../src/core/timeline';
import { arrayDomain, initArrayState, type ArrayStep } from '../src/domains/array';
import { SORT_FNS } from '../src/algos/registry';
import { gridGraph, generateMaze, applyTerrain, manhattan } from '../src/algos/graph/grid';
import { astar } from '../src/algos/graph/astar';
import { dijkstra } from '../src/algos/graph/dijkstra';
import { graphDomain, initGraphState } from '../src/domains/graph';

const ms = (t: number): string => `${t.toFixed(1)} ms`;
const median = (xs: number[]): number =>
  [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] as number;

function timeIt<T>(fn: () => T, runs = 5): { value: T; median: number } {
  let value!: T;
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const t = performance.now();
    value = fn();
    times.push(performance.now() - t);
  }
  return { value, median: median(times) };
}

console.log(`node ${process.version}\n`);
console.log('Sorting: record every step, build keyframes, then time-travel');
console.log('algo       n     steps      record    keyframes   seek (avg of 2000 random jumps)');
for (const n of [200, 1000, 5000]) {
  for (const id of ['bubble', 'quick', 'merge']) {
    if (id === 'bubble' && n > 1000) continue;
    const values = makeArray(n, 1, 'random');
    const sort = SORT_FNS[id]!;
    const rec = timeIt(() => record<ArrayStep, number[]>(sort(values)), 3);
    const steps = rec.value.steps;
    const tl = timeIt(() => new Timeline(arrayDomain, initArrayState(values), steps, 128), 3);
    const timeline = tl.value;
    let rng = 12345;
    const t0 = performance.now();
    for (let i = 0; i < 2000; i++) {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      timeline.seek(rng % (steps.length + 1));
    }
    const seek = (performance.now() - t0) / 2000;
    console.log(
      `${id.padEnd(9)} ${String(n).padStart(5)} ${String(steps.length).padStart(9)}  ${ms(rec.median).padStart(9)}  ${ms(tl.median).padStart(9)}   ${(seek * 1000).toFixed(0)} us`,
    );
  }
}

console.log('\nGrid search on the largest map the UI allows (48 x 29), maze + hills');
const spec = applyTerrain(generateMaze(48, 3), 5);
const graph = gridGraph(spec);
for (const [name, fn] of [
  ['dijkstra', dijkstra],
  ['astar', astar(manhattan(spec, spec.end))],
] as const) {
  const r = timeIt(() => record(fn(graph, spec.start, spec.end)), 5);
  const t = timeIt(
    () => new Timeline(graphDomain, initGraphState(graph.size), r.value.steps, 64),
    5,
  );
  console.log(
    `${name.padEnd(9)} steps ${String(r.value.steps.length).padStart(5)}  record ${ms(r.median)}  keyframes ${ms(t.median)}`,
  );
}
