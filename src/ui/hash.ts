import { ARRAY_SHAPES, type ArrayShape } from '../core/inputs';
import { sanitiseWord } from '../core/dpInputs';
import { DEFAULT_COLS, MAX_COLS, MIN_COLS } from '../algos/graph/grid';
import { DEFAULT_SPEED, SPEED_MAX, SPEED_MIN } from './player';

/**
 * Shareable state lives in the URL hash: `#/quick?n=40&seed=7&shape=reversed`.
 * Everything read back from the hash is untrusted text, so each value is parsed,
 * clamped and defaulted here, in one place, and nowhere else.
 */
export interface Route {
  id: string;
  params: Record<string, string>;
}

export const DEFAULT_ROUTE_ID = 'bubble';
export const DEFAULT_SEED = 7;

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [path = '', query = ''] = raw.split('?', 2);
  const id = decodeURIComponent(path)
    .replace(/[^a-z0-9-]/gi, '')
    .toLowerCase();
  const params: Record<string, string> = {};
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const key = eq < 0 ? pair : pair.slice(0, eq);
    const value = eq < 0 ? '' : pair.slice(eq + 1);
    try {
      params[decodeURIComponent(key)] = decodeURIComponent(value);
    } catch {
      // Ignore malformed percent-encoding rather than throwing on a hand-edited URL.
    }
  }
  return { id: id || DEFAULT_ROUTE_ID, params };
}

export function buildHash(id: string, params: Record<string, string | number | undefined>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return `#/${id}${parts.length ? `?${parts.join('&')}` : ''}`;
}

export function int(raw: string | undefined, min: number, max: number, fallback: number): number {
  if (raw === undefined || !/^-?\d{1,9}$/.test(raw)) return fallback;
  return Math.max(min, Math.min(max, Number(raw)));
}

export const N_LIMITS = {
  sort: { min: 5, max: 200, fallback: 24 },
  search: { min: 5, max: 200, fallback: 24 },
  lcs: { min: 3, max: 14, fallback: 8 },
  knapsack: { min: 3, max: 10, fallback: 6 },
  race: { min: 5, max: 200, fallback: 48 },
} as const;

export interface ArrayConfig {
  n: number;
  seed: number;
  shape: ArrayShape;
  /** Search target; undefined means "pick one from the seed". */
  target: number | undefined;
  speed: number;
}

export function readArrayConfig(
  params: Record<string, string>,
  limits: { min: number; max: number; fallback: number },
): ArrayConfig {
  const shape = ARRAY_SHAPES.find((s) => s === params['shape']) ?? 'random';
  const x = params['x'];
  return {
    n: int(params['n'], limits.min, limits.max, limits.fallback),
    seed: int(params['seed'], 0, 999_999, DEFAULT_SEED),
    shape,
    target: x === undefined ? undefined : int(x, 0, 9999, 0),
    speed: readSpeed(params),
  };
}

export function readSpeed(params: Record<string, string>): number {
  return int(params['spd'], SPEED_MIN, SPEED_MAX, DEFAULT_SPEED);
}

export interface GridConfig {
  cols: number;
  /** Maze seed when the maze generator should run. */
  maze: number | undefined;
  /** Terrain seed when weighted hills should be laid down. */
  terrain: number | undefined;
  /** Explicit run-length-encoded costs from hand edits; overrides maze and terrain. */
  g: string | undefined;
  start: number | undefined;
  end: number | undefined;
  speed: number;
}

export function readGridConfig(params: Record<string, string>): GridConfig {
  const opt = (key: string, max: number): number | undefined =>
    params[key] === undefined ? undefined : int(params[key], 0, max, 0);
  return {
    cols: int(params['n'], MIN_COLS, MAX_COLS, DEFAULT_COLS),
    maze: opt('m', 999_999),
    terrain: opt('t', 999_999),
    g: params['g'] && params['g'].length < 6000 ? params['g'] : undefined,
    start: opt('s', 99_999),
    end: opt('e', 99_999),
    speed: readSpeed(params),
  };
}

export interface LcsConfig {
  n: number;
  seed: number;
  a: string | undefined;
  b: string | undefined;
  speed: number;
}

export function readLcsConfig(params: Record<string, string>): LcsConfig {
  const word = (key: string): string | undefined => {
    const w = sanitiseWord(params[key] ?? '');
    return w.length >= 1 ? w : undefined;
  };
  return {
    n: int(params['n'], N_LIMITS.lcs.min, N_LIMITS.lcs.max, N_LIMITS.lcs.fallback),
    seed: int(params['seed'], 0, 999_999, DEFAULT_SEED),
    a: word('a'),
    b: word('b'),
    speed: readSpeed(params),
  };
}

export interface KnapsackConfig {
  n: number;
  seed: number;
  speed: number;
}

export function readKnapsackConfig(params: Record<string, string>): KnapsackConfig {
  return {
    n: int(params['n'], N_LIMITS.knapsack.min, N_LIMITS.knapsack.max, N_LIMITS.knapsack.fallback),
    seed: int(params['seed'], 0, 999_999, DEFAULT_SEED),
    speed: readSpeed(params),
  };
}
