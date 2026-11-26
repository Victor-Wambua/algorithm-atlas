/**
 * Colours for the canvas, read from CSS custom properties so the canvas follows the
 * theme (light paper / dark navy) and there is one source of truth: tokens.css.
 */
export interface Palette {
  paper: string;
  ink: string;
  inkSoft: string;
  line: string;
  bar: string;
  barDim: string;
  compare: string;
  swap: string;
  hold: string;
  done: string;
  found: string;
  range: string;
  visited: string;
  frontier: string;
  path: string;
  wall: string;
  cell: string;
  terrain: string;
  accent: string;
  onAccent: string;
  font: string;
  mono: string;
  /** Diagonal hatch used on finished / settled things (pattern redundancy for colour-blind users). */
  hatch: CanvasPattern | string;
}

const NAMES: Record<Exclude<keyof Palette, 'hatch' | 'font' | 'mono'>, string> = {
  paper: '--paper',
  ink: '--ink',
  inkSoft: '--ink-soft',
  line: '--line',
  bar: '--c-bar',
  barDim: '--c-bar-dim',
  compare: '--c-compare',
  swap: '--c-swap',
  hold: '--c-hold',
  done: '--c-done',
  found: '--c-found',
  range: '--c-range',
  visited: '--c-visited',
  frontier: '--c-frontier',
  path: '--c-path',
  wall: '--c-wall',
  cell: '--c-cell',
  terrain: '--c-terrain',
  accent: '--accent',
  onAccent: '--on-accent',
};

export function readPalette(ctx: CanvasRenderingContext2D): Palette {
  const css = getComputedStyle(document.documentElement);
  const get = (name: string): string => css.getPropertyValue(name).trim() || '#888';
  const out = { font: get('--font-ui'), mono: get('--font-mono'), hatch: '#000' } as Palette;
  for (const [key, name] of Object.entries(NAMES)) {
    (out as unknown as Record<string, string>)[key] = get(name);
  }
  out.hatch = makeHatch(ctx, out.ink) ?? out.ink;
  return out;
}

function makeHatch(ctx: CanvasRenderingContext2D, color: string): CanvasPattern | null {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 8;
  const t = tile.getContext('2d');
  if (!t) return null;
  t.strokeStyle = color;
  t.globalAlpha = 0.55;
  t.lineWidth = 1.5;
  t.beginPath();
  t.moveTo(-2, 10);
  t.lineTo(10, -2);
  t.moveTo(-2, 6);
  t.lineTo(6, -2);
  t.moveTo(2, 10);
  t.lineTo(10, 2);
  t.stroke();
  return ctx.createPattern(tile, 'repeat');
}
