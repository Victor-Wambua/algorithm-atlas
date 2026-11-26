import type { ArrayState } from '../../domains/array';
import { drawMarker, type Marker, type Surface } from './surface';

export interface BarsOptions {
  /** Largest value, used to scale heights so they do not jump while sorting. */
  maxValue: number;
  /** Draw a dashed target line (search). */
  showTarget: boolean;
  /** Small caption in the corner, used by Race. */
  label?: string;
}

type Role = 'found' | 'swap' | 'write' | 'compare' | 'hold' | 'probe' | 'done' | 'idle';

export function drawBars(s: Surface, st: ArrayState, opt: BarsOptions): void {
  const { g, w, h, p } = s;
  g.clearRect(0, 0, w, h);
  const n = st.arr.length;
  if (n === 0) return;

  const padX = 12;
  const top = 26;
  const labelRoom = w / n >= 26 ? 20 : 8;
  const bottom = labelRoom;
  const plotW = w - padX * 2;
  const plotH = h - top - bottom;
  const slot = plotW / n;
  const gap = slot > 14 ? 3 : slot > 6 ? 2 : slot > 3 ? 1 : 0;
  const bw = Math.max(1, slot - gap);
  const searching = opt.showTarget;
  const hasRange = st.rangeHi >= st.rangeLo && st.rangeLo >= 0;

  // Baseline, like the neatline of a map.
  g.strokeStyle = p.line;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(padX, h - bottom + 0.5);
  g.lineTo(w - padX, h - bottom + 0.5);
  g.stroke();

  // Soft band behind the active window.
  if (hasRange && !searching) {
    g.fillStyle = p.range;
    g.globalAlpha = 0.5;
    g.fillRect(
      padX + st.rangeLo * slot - gap / 2,
      top - 8,
      (st.rangeHi - st.rangeLo + 1) * slot,
      plotH + 8,
    );
    g.globalAlpha = 1;
  }

  const roleOf = (i: number): Role => {
    if (st.foundAt === i) return 'found';
    if (st.swapA === i || st.swapB === i) return 'swap';
    if (st.writeAt === i) return 'write';
    if (st.cmpA === i || st.cmpB === i) return searching ? 'probe' : 'compare';
    if (st.hold === i) return 'hold';
    if (st.done[i]) return 'done';
    return 'idle';
  };
  const color: Record<Role, string> = {
    found: p.found,
    swap: p.swap,
    write: p.swap,
    compare: p.compare,
    hold: p.hold,
    probe: p.compare,
    done: p.done,
    idle: p.bar,
  };
  const marker: Partial<Record<Role, Marker>> = {
    found: 'star',
    swap: 'diamond',
    write: 'square',
    compare: 'triangle',
    probe: 'triangle',
    hold: 'circle',
  };

  const showValues = slot >= 22;
  const showMarkers = slot >= 7;
  g.font = `600 ${slot >= 30 ? 13 : 11}px ${p.mono}`;
  g.textAlign = 'center';

  for (let i = 0; i < n; i++) {
    const v = st.arr[i] as number;
    const role = roleOf(i);
    const bh = Math.max(2, (v / opt.maxValue) * plotH);
    const x = padX + i * slot + gap / 2;
    const y = h - bottom - bh;

    // For searching, dim everything outside the surviving window and everything not yet reached.
    const outside = searching && hasRange && (i < st.rangeLo || i > st.rangeHi);
    g.globalAlpha = outside && role === 'idle' ? 0.28 : 1;
    g.fillStyle = color[role];
    g.fillRect(x, y, bw, bh);
    if (role === 'done' && bw >= 3) {
      g.fillStyle = p.hatch;
      g.fillRect(x, y, bw, bh);
    }
    g.globalAlpha = 1;

    const kind = marker[role];
    if (kind && showMarkers) {
      const r = Math.min(7, Math.max(3.5, bw * 0.45));
      drawMarker(g, kind, x + bw / 2, y - r - 3, r, color[role], p.ink);
    }
    if (showValues) {
      g.fillStyle = p.ink;
      g.fillText(String(v), x + bw / 2, h - bottom + 14);
    }
  }

  if (opt.showTarget) {
    const ty = h - bottom - (st.target / opt.maxValue) * plotH;
    g.setLineDash([5, 4]);
    g.strokeStyle = p.accent;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(padX, ty);
    g.lineTo(w - padX, ty);
    g.stroke();
    g.setLineDash([]);
    g.font = `600 12px ${p.mono}`;
    g.textAlign = 'right';
    g.fillStyle = p.ink;
    g.fillText(`target ${st.target}`, w - padX - 2, Math.max(12, ty - 5));
  }

  if (opt.label) {
    g.font = `600 12px ${p.font}`;
    g.textAlign = 'left';
    g.fillStyle = p.inkSoft;
    g.fillText(opt.label, padX, 14);
  }
}
