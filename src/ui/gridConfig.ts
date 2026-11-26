import {
  applyTerrain,
  decodeCosts,
  defaultGrid,
  encodeCosts,
  generateMaze,
  type GridSpec,
} from '../algos/graph/grid';
import type { GridConfig } from './hash';

/** Turn a URL-derived config into a concrete, valid grid. Anything invalid falls back to a default. */
export function buildGridSpec(cfg: GridConfig): GridSpec {
  let spec = cfg.maze !== undefined ? generateMaze(cfg.cols, cfg.maze) : defaultGrid(cfg.cols);
  if (cfg.terrain !== undefined) spec = applyTerrain(spec, cfg.terrain);
  const size = spec.cols * spec.rows;
  if (cfg.g) {
    const cost = decodeCosts(cfg.g, size);
    if (cost) spec = { ...spec, cost };
  }
  const usable = (i: number | undefined): i is number =>
    i !== undefined && i >= 0 && i < size && spec.cost[i] !== 0;
  let start = usable(cfg.start) ? cfg.start : spec.start;
  let end = usable(cfg.end) ? cfg.end : spec.end;
  if (spec.cost[start] === 0) start = spec.cost.findIndex((c) => c !== 0);
  if (spec.cost[end] === 0 || end === start) {
    end = -1;
    for (let i = size - 1; i >= 0; i--) {
      if (spec.cost[i] !== 0 && i !== start) {
        end = i;
        break;
      }
    }
  }
  if (start < 0 || end < 0) {
    // A map that is all wall cannot be searched; open it up.
    spec = { ...spec, cost: new Uint8Array(size).fill(1) };
    start = 0;
    end = size - 1;
  }
  return { ...spec, start, end };
}

/** The URL parameters that reproduce an edited grid exactly. */
export function gridParams(spec: GridSpec): Record<string, string | number> {
  return { n: spec.cols, g: encodeCosts(spec.cost), s: spec.start, e: spec.end };
}
