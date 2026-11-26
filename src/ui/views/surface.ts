import type { Palette } from '../palette';

/** Everything a renderer needs to draw one frame. Sizes are CSS pixels (the context is pre-scaled). */
export interface Surface {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  p: Palette;
}

/** Marker shapes: each role has a shape as well as a colour, so meaning survives colour-blindness. */
export type Marker = 'triangle' | 'diamond' | 'square' | 'circle' | 'star';

export function drawMarker(
  g: CanvasRenderingContext2D,
  kind: Marker,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke: string,
): void {
  g.beginPath();
  switch (kind) {
    case 'triangle':
      g.moveTo(cx - r, cy - r * 0.8);
      g.lineTo(cx + r, cy - r * 0.8);
      g.lineTo(cx, cy + r * 0.9);
      g.closePath();
      break;
    case 'diamond':
      g.moveTo(cx, cy - r);
      g.lineTo(cx + r, cy);
      g.lineTo(cx, cy + r);
      g.lineTo(cx - r, cy);
      g.closePath();
      break;
    case 'square':
      g.rect(cx - r * 0.8, cy - r * 0.8, r * 1.6, r * 1.6);
      break;
    case 'circle':
      g.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
      break;
    case 'star': {
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const rad = k % 2 === 0 ? r * 1.15 : r * 0.5;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (k === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      break;
    }
  }
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 1.25;
  g.strokeStyle = stroke;
  g.stroke();
}

export function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}
