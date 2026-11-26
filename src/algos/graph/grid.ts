import { makeRng } from '../../core/rng';
import type { Edge, Graph } from './graph';

/**
 * A drawable grid. `cost[i]` is 0 for a wall, otherwise 1..9: the price of stepping onto that cell.
 * Moves are 4-directional. Node id = y * cols + x.
 */
export interface GridSpec {
  cols: number;
  rows: number;
  cost: Uint8Array;
  start: number;
  end: number;
}

export const MAX_COST = 9;
export const MIN_COLS = 12;
export const MAX_COLS = 48;
export const DEFAULT_COLS = 28;

export const rowsFor = (cols: number): number => Math.max(8, Math.round(cols * 0.6));
export const idx = (spec: { cols: number }, x: number, y: number): number => y * spec.cols + x;
export const xOf = (spec: { cols: number }, i: number): number => i % spec.cols;
export const yOf = (spec: { cols: number }, i: number): number => Math.floor(i / spec.cols);

export function cloneGrid(spec: GridSpec): GridSpec {
  return { ...spec, cost: spec.cost.slice() };
}

/**
 * The default scene: two staggered walls with gaps at opposite ends,
 * so a search has to find its way round. Start and goal sit on the middle row.
 */
export function defaultGrid(cols: number): GridSpec {
  const rows = rowsFor(cols);
  const cost = new Uint8Array(cols * rows).fill(1);
  const spec: GridSpec = { cols, rows, cost, start: 0, end: 0 };
  const x1 = Math.floor(cols / 3);
  const x2 = Math.floor((2 * cols) / 3);
  for (let y = 0; y < rows - 3; y++) cost[idx(spec, x1, y)] = 0;
  for (let y = 3; y < rows; y++) cost[idx(spec, x2, y)] = 0;
  const midY = Math.floor(rows / 2);
  spec.start = idx(spec, Math.max(1, Math.floor(cols / 6)), midY);
  spec.end = idx(spec, Math.min(cols - 2, cols - Math.floor(cols / 6) - 1), midY);
  return spec;
}

export function gridGraph(spec: GridSpec): Graph {
  const { cols, rows, cost } = spec;
  const DIRS: ReadonlyArray<readonly [number, number]> = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  return {
    size: cols * rows,
    edges(u: number): readonly Edge[] {
      const x = u % cols;
      const y = Math.floor(u / cols);
      const out: Edge[] = [];
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const v = ny * cols + nx;
        const c = cost[v] as number;
        if (c > 0) out.push({ to: v, w: c });
      }
      return out;
    },
  };
}

/** Manhattan distance to the goal. Consistent for 4-way moves where every step costs at least 1. */
export function manhattan(spec: GridSpec, goal: number): (node: number) => number {
  const gx = xOf(spec, goal);
  const gy = yOf(spec, goal);
  return (node) => Math.abs(xOf(spec, node) - gx) + Math.abs(yOf(spec, node) - gy);
}

/**
 * Random maze by recursive backtracking on the odd-coordinate lattice, then "braided":
 * a share of interior walls is knocked down so there are several routes and the
 * shortest-path algorithms have something to disagree about. Deterministic for a seed.
 */
export function generateMaze(cols: number, seed: number): GridSpec {
  const rows = rowsFor(cols);
  const spec: GridSpec = { cols, rows, cost: new Uint8Array(cols * rows), start: 0, end: 0 };
  const rng = makeRng(seed);
  const lastX = cols % 2 === 0 ? cols - 3 : cols - 2;
  const lastY = rows % 2 === 0 ? rows - 3 : rows - 2;
  const visited = new Uint8Array(cols * rows);
  const stack: Array<[number, number]> = [[1, 1]];
  spec.cost[idx(spec, 1, 1)] = 1;
  visited[idx(spec, 1, 1)] = 1;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1] as [number, number];
    const options: Array<[number, number]> = [];
    for (const [dx, dy] of [
      [0, -2],
      [2, 0],
      [0, 2],
      [-2, 0],
    ] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 1 && ny >= 1 && nx <= lastX && ny <= lastY && !visited[idx(spec, nx, ny)]) {
        options.push([nx, ny]);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [nx, ny] = options[rng.int(options.length)] as [number, number];
    spec.cost[idx(spec, (x + nx) / 2, (y + ny) / 2)] = 1;
    spec.cost[idx(spec, nx, ny)] = 1;
    visited[idx(spec, nx, ny)] = 1;
    stack.push([nx, ny]);
  }
  // Braid: remove some walls that sit between two open cells.
  const candidates: number[] = [];
  for (let y = 1; y < lastY; y++) {
    for (let x = 1; x < lastX; x++) {
      if (spec.cost[idx(spec, x, y)] !== 0) continue;
      const horizontal = spec.cost[idx(spec, x - 1, y)] && spec.cost[idx(spec, x + 1, y)];
      const vertical = spec.cost[idx(spec, x, y - 1)] && spec.cost[idx(spec, x, y + 1)];
      if (horizontal || vertical) candidates.push(idx(spec, x, y));
    }
  }
  rng.shuffle(candidates);
  const removals = Math.floor(candidates.length * 0.18);
  for (let k = 0; k < removals; k++) spec.cost[candidates[k] as number] = 1;
  spec.start = idx(spec, 1, 1);
  spec.end = idx(spec, lastX, lastY);
  return spec;
}

/** Lay "hills" of heavier cells (cost 2..9) over open ground, like contour lines. Walls stay walls. */
export function applyTerrain(spec: GridSpec, seed: number): GridSpec {
  const out = cloneGrid(spec);
  const rng = makeRng(seed ^ 0x2545f491);
  const hills = 4 + rng.int(3);
  for (let h = 0; h < hills; h++) {
    const cx = rng.int(spec.cols);
    const cy = rng.int(spec.rows);
    const radius = 3 + rng.next() * Math.max(3, spec.cols / 7);
    for (let y = 0; y < spec.rows; y++) {
      for (let x = 0; x < spec.cols; x++) {
        const i = idx(spec, x, y);
        if (out.cost[i] === 0 || i === spec.start || i === spec.end) continue;
        const d = Math.hypot(x - cx, (y - cy) * 1.15);
        if (d >= radius) continue;
        const w = 2 + Math.round((1 - d / radius) * (MAX_COST - 2));
        out.cost[i] = Math.max(out.cost[i] as number, Math.min(MAX_COST, w));
      }
    }
  }
  return out;
}

/** Run-length encode the cost array as `digit x count` runs: "1x40,0x3,1x10". */
export function encodeCosts(cost: Uint8Array): string {
  const runs: string[] = [];
  let i = 0;
  while (i < cost.length) {
    const v = cost[i] as number;
    let j = i;
    while (j < cost.length && cost[j] === v) j++;
    runs.push(`${v}x${j - i}`);
    i = j;
  }
  return runs.join(',');
}

/** Inverse of encodeCosts. Returns null for anything malformed or of the wrong size. */
export function decodeCosts(text: string, length: number): Uint8Array | null {
  const out = new Uint8Array(length);
  let at = 0;
  for (const run of text.split(',')) {
    const m = /^([0-9])x([0-9]{1,5})$/.exec(run);
    if (!m) return null;
    const v = Number(m[1]);
    const count = Number(m[2]);
    if (at + count > length) return null;
    out.fill(v, at, at + count);
    at += count;
  }
  return at === length ? out : null;
}
