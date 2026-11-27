import type { TableState } from '../../domains/table';
import { drawMarker, type Surface } from './surface';

export interface TableLabels {
  rows: string[];
  cols: string[];
  rowTitle: string;
  colTitle: string;
}

export interface TableLayout {
  cs: number;
  ox: number;
  oy: number;
  labelW: number;
  labelH: number;
}

/** Choose a cell size so the whole table fits; used both to draw and to size the canvas. */
export function tableLayout(
  w: number,
  h: number,
  st: TableState,
  labels: TableLabels,
): TableLayout {
  const longest = labels.rows.reduce((m, r) => Math.max(m, r.length), 1);
  const labelW = Math.min(150, Math.max(34, longest * 7.5 + 14));
  const labelH = 34;
  const cs = Math.max(14, Math.min(46, (w - labelW - 8) / st.cols, (h - labelH - 8) / st.rows));
  const ox = Math.max(4, (w - labelW - cs * st.cols) / 2) + labelW;
  return { cs, ox, oy: labelH, labelW, labelH };
}

export function drawTable(s: Surface, st: TableState, labels: TableLabels): void {
  const { g, w, h, p } = s;
  g.clearRect(0, 0, w, h);
  const L = tableLayout(w, h, st, labels);
  const { cs, ox, oy } = L;
  const cell = (i: number, j: number): { x: number; y: number } => ({
    x: ox + j * cs,
    y: oy + i * cs,
  });
  const depSet = new Set<number>();
  for (let k = 0; k < st.deps.length; k += 2) {
    depSet.add((st.deps[k] as number) * st.cols + (st.deps[k + 1] as number));
  }
  const traceSet = new Set(st.trace);

  g.font = `600 ${Math.min(13, cs * 0.4)}px ${p.mono}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  // Axis labels.
  g.fillStyle = p.inkSoft;
  g.font = `600 11px ${p.font}`;
  g.textAlign = 'left';
  g.fillText(labels.colTitle, ox, 10);
  g.save();
  g.translate(10, oy + (cs * st.rows) / 2);
  g.rotate(-Math.PI / 2);
  g.textAlign = 'center';
  g.fillText(labels.rowTitle, 0, 0);
  g.restore();

  g.font = `700 ${Math.min(13, Math.max(10, cs * 0.4))}px ${p.mono}`;
  g.textAlign = 'center';
  g.fillStyle = p.ink;
  for (let j = 0; j < st.cols; j++) {
    g.fillText(labels.cols[j] ?? '', ox + j * cs + cs / 2, oy - 10);
  }
  g.textAlign = 'right';
  for (let i = 0; i < st.rows; i++) {
    g.fillText(labels.rows[i] ?? '', ox - 8, oy + i * cs + cs / 2);
  }

  for (let i = 0; i < st.rows; i++) {
    for (let j = 0; j < st.cols; j++) {
      const at = i * st.cols + j;
      const { x, y } = cell(i, j);
      const isBase = i === 0 || j === 0;
      const filled = st.filled[at] === 1;
      g.fillStyle = isBase ? p.line : filled ? p.cell : p.paper;
      g.globalAlpha = isBase ? 0.5 : 1;
      g.fillRect(x + 1, y + 1, cs - 2, cs - 2);
      g.globalAlpha = 1;

      if (depSet.has(at)) {
        g.fillStyle = p.visited;
        g.globalAlpha = 0.9;
        g.fillRect(x + 1, y + 1, cs - 2, cs - 2);
        g.globalAlpha = 1;
        g.strokeStyle = p.ink;
        g.lineWidth = 1.5;
        g.setLineDash([3, 2]);
        g.strokeRect(x + 2, y + 2, cs - 4, cs - 4);
        g.setLineDash([]);
      }
      if (traceSet.has(at)) {
        g.fillStyle = p.done;
        g.fillRect(x + 1, y + 1, cs - 2, cs - 2);
        g.fillStyle = p.hatch;
        g.fillRect(x + 1, y + 1, cs - 2, cs - 2);
      }
      if (st.focusI === i && st.focusJ === j) {
        g.fillStyle = p.accent;
        g.globalAlpha = 0.9;
        g.fillRect(x + 1, y + 1, cs - 2, cs - 2);
        g.globalAlpha = 1;
        g.strokeStyle = p.ink;
        g.lineWidth = 2.5;
        g.strokeRect(x + 1.5, y + 1.5, cs - 3, cs - 3);
      }
      if (filled) {
        g.fillStyle = p.ink;
        g.textAlign = 'center';
        g.font = `${traceSet.has(at) ? 700 : 600} ${Math.min(13, Math.max(10, cs * 0.4))}px ${p.mono}`;
        g.fillText(String(st.cells[at]), x + cs / 2, y + cs / 2 + 0.5);
      }
      if (st.took[at] === 1 && !isBase && cs >= 18) {
        // Corner tick: this cell was reached by a match / by taking the item.
        drawMarker(g, 'triangle', x + cs - 6, y + 6, 3, p.compare, p.ink);
      }
    }
  }

  // Arrows from dependency cells to the focused cell.
  if (st.focusI >= 0) {
    const f = cell(st.focusI, st.focusJ);
    g.strokeStyle = p.ink;
    g.lineWidth = 1.5;
    for (let k = 0; k < st.deps.length; k += 2) {
      const d = cell(st.deps[k] as number, st.deps[k + 1] as number);
      arrow(g, d.x + cs / 2, d.y + cs / 2, f.x + cs / 2, f.y + cs / 2, cs * 0.3);
    }
  }
  g.textBaseline = 'alphabetic';
}

function arrow(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  trim: number,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len;
  const uy = dy / len;
  const sx = x0 + ux * trim;
  const sy = y0 + uy * trim;
  const ex = x1 - ux * trim;
  const ey = y1 - uy * trim;
  g.beginPath();
  g.moveTo(sx, sy);
  g.lineTo(ex, ey);
  g.stroke();
  const head = 5;
  g.beginPath();
  g.moveTo(ex, ey);
  g.lineTo(ex - ux * head - uy * head * 0.6, ey - uy * head + ux * head * 0.6);
  g.lineTo(ex - ux * head + uy * head * 0.6, ey - uy * head - ux * head * 0.6);
  g.closePath();
  g.fillStyle = g.strokeStyle;
  g.fill();
}
