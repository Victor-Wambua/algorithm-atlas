import type { GridSpec } from '../../algos/graph/grid';
import { FRONTIER, VISITED, type GraphState } from '../../domains/graph';
import { drawMarker, type Surface } from './surface';

export interface GridLayout {
  cs: number;
  ox: number;
  oy: number;
}

export function gridLayout(w: number, h: number, spec: GridSpec): GridLayout {
  const cs = Math.max(4, Math.min((w - 4) / spec.cols, (h - 4) / spec.rows));
  return { cs, ox: (w - cs * spec.cols) / 2, oy: (h - cs * spec.rows) / 2 };
}

/** Cell under a pointer position, or -1. */
export function cellAt(layout: GridLayout, spec: GridSpec, px: number, py: number): number {
  const x = Math.floor((px - layout.ox) / layout.cs);
  const y = Math.floor((py - layout.oy) / layout.cs);
  if (x < 0 || y < 0 || x >= spec.cols || y >= spec.rows) return -1;
  return y * spec.cols + x;
}

export interface GridDrawOptions {
  /** Keyboard / hover edit cursor cell, or -1. */
  cursor: number;
  showDist: boolean;
}

export function drawGrid(
  s: Surface,
  spec: GridSpec,
  st: GraphState,
  opt: GridDrawOptions,
): GridLayout {
  const { g, w, h, p } = s;
  g.clearRect(0, 0, w, h);
  const L = gridLayout(w, h, spec);
  const { cs, ox, oy } = L;
  const inset = cs >= 10 ? 1 : 0;
  const cx = (i: number): number => ox + (i % spec.cols) * cs + cs / 2;
  const cy = (i: number): number => oy + Math.floor(i / spec.cols) * cs + cs / 2;

  for (let i = 0; i < spec.cols * spec.rows; i++) {
    const x = ox + (i % spec.cols) * cs;
    const y = oy + Math.floor(i / spec.cols) * cs;
    const c = spec.cost[i] as number;
    const status = st.status[i];

    if (c === 0) {
      g.fillStyle = p.wall;
      g.fillRect(x + inset, y + inset, cs - inset * 2, cs - inset * 2);
      if (cs >= 8) {
        g.globalAlpha = 0.7;
        g.fillStyle = p.hatch;
        g.fillRect(x + inset, y + inset, cs - inset * 2, cs - inset * 2);
      }
      g.globalAlpha = 1;
      continue;
    }
    g.fillStyle = p.cell;
    g.fillRect(x + inset, y + inset, cs - inset * 2, cs - inset * 2);

    if (c > 1) {
      g.globalAlpha = 0.14 + 0.075 * c;
      g.fillStyle = p.terrain;
      g.fillRect(x + inset, y + inset, cs - inset * 2, cs - inset * 2);
      g.globalAlpha = 1;
      if (c >= 5 && cs >= 8) {
        // Contour ring on high ground: a shape cue in addition to the darker tint.
        g.strokeStyle = p.terrain;
        g.lineWidth = 1;
        g.strokeRect(x + cs * 0.22, y + cs * 0.22, cs * 0.56, cs * 0.56);
      }
    }

    if (status === VISITED) {
      g.fillStyle = p.visited;
      g.globalAlpha = 0.85;
      g.fillRect(x + inset, y + inset, cs - inset * 2, cs - inset * 2);
      if (c > 1) {
        // Keep the terrain visible under the "visited" wash.
        g.fillStyle = p.terrain;
        g.globalAlpha = 0.18 + 0.05 * c;
        g.fillRect(x + inset, y + inset, cs - inset * 2, cs - inset * 2);
      }
      g.globalAlpha = 1;
      if (cs >= 10) {
        g.fillStyle = p.ink;
        g.globalAlpha = 0.5;
        g.beginPath();
        g.arc(x + cs / 2, y + cs / 2, Math.max(1.2, cs * 0.09), 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
      }
    } else if (status === FRONTIER) {
      g.strokeStyle = p.frontier;
      g.lineWidth = Math.max(1.5, cs * 0.12);
      g.setLineDash([Math.max(2, cs * 0.22), Math.max(2, cs * 0.16)]);
      g.strokeRect(x + cs * 0.16, y + cs * 0.16, cs * 0.68, cs * 0.68);
      g.setLineDash([]);
      g.fillStyle = p.frontier;
      g.globalAlpha = 0.28;
      g.fillRect(x + inset, y + inset, cs - inset * 2, cs - inset * 2);
      g.globalAlpha = 1;
    }
  }

  if (cs >= 22) {
    g.textBaseline = 'middle';
    for (let i = 0; i < spec.cols * spec.rows; i++) {
      const c = spec.cost[i] as number;
      if (c === 0 || i === spec.start || i === spec.end) continue;
      if (c > 1) {
        // Cost sits in the top-left corner so it never collides with the distance below it.
        g.font = `700 ${Math.min(10, cs * 0.28)}px ${p.mono}`;
        g.textAlign = 'left';
        g.fillStyle = p.ink;
        g.fillText(
          `×${c}`,
          ox + (i % spec.cols) * cs + 3,
          oy + Math.floor(i / spec.cols) * cs + cs * 0.24,
        );
      }
      const known = opt.showDist && (st.status[i] as number) > 0 && (st.dist[i] as number) >= 0;
      if (known) {
        g.font = `500 ${Math.min(12, cs * 0.36)}px ${p.mono}`;
        g.textAlign = 'center';
        g.fillStyle = p.ink;
        g.fillText(String(st.dist[i]), cx(i), cy(i) + (c > 1 ? cs * 0.16 : 0));
      }
    }
    g.textBaseline = 'alphabetic';
  }

  if (st.current >= 0 && st.path.length === 0) {
    g.fillStyle = p.accent;
    g.strokeStyle = p.ink;
    g.lineWidth = 2;
    const x = ox + (st.current % spec.cols) * cs;
    const y = oy + Math.floor(st.current / spec.cols) * cs;
    g.fillRect(x + inset, y + inset, cs - inset * 2, cs - inset * 2);
    g.strokeRect(x + 1, y + 1, cs - 2, cs - 2);
  }

  if (st.path.length > 1) {
    g.lineWidth = Math.max(2.5, cs * 0.3);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = p.ink;
    g.beginPath();
    st.path.forEach((node, k) =>
      k === 0 ? g.moveTo(cx(node), cy(node)) : g.lineTo(cx(node), cy(node)),
    );
    g.stroke();
    g.lineWidth = Math.max(1.5, cs * 0.16);
    g.strokeStyle = p.path;
    g.stroke();
    g.lineCap = 'butt';
  }

  const r = Math.max(4, cs * 0.36);
  drawMarker(g, 'circle', cx(spec.start), cy(spec.start), r, p.accent, p.ink);
  drawMarker(g, 'star', cx(spec.end), cy(spec.end), r, p.found, p.ink);
  if (cs >= 16) {
    g.font = `700 ${Math.min(12, cs * 0.4)}px ${p.font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = p.ink;
    g.fillText('S', cx(spec.start), cy(spec.start) + 0.5);
    g.textBaseline = 'alphabetic';
  }

  if (opt.cursor >= 0) {
    g.strokeStyle = p.ink;
    g.lineWidth = 2;
    g.setLineDash([4, 3]);
    g.strokeRect(
      ox + (opt.cursor % spec.cols) * cs + 1,
      oy + Math.floor(opt.cursor / spec.cols) * cs + 1,
      cs - 2,
      cs - 2,
    );
    g.setLineDash([]);
  }

  // Neatline around the map.
  g.strokeStyle = p.line;
  g.lineWidth = 1;
  g.strokeRect(ox - 0.5, oy - 0.5, cs * spec.cols + 1, cs * spec.rows + 1);
  return L;
}
