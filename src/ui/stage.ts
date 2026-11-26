import { h } from './dom';
import { readPalette, type Palette } from './palette';
import type { Surface } from './views/surface';

/** A responsive, hi-DPI canvas that redraws when resized or when the theme changes. */
export class Stage {
  readonly el: HTMLDivElement;
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private palette: Palette | null = null;
  private w = 0;
  private h = 0;
  private readonly observer: ResizeObserver;
  private readonly onTheme = (): void => {
    this.palette = null;
    this.onResize();
  };

  constructor(
    private readonly onResize: () => void,
    label: string,
  ) {
    this.canvas = h('canvas', { role: 'img', 'aria-label': label, class: 'stage-canvas' });
    this.el = h('div', { class: 'canvas-wrap' }, this.canvas);
    const g = this.canvas.getContext('2d');
    if (!g) throw new Error('Canvas 2D is not available in this browser.');
    this.g = g;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.el);
    window.addEventListener('atlas:theme', this.onTheme);
  }

  /** Give the canvas a fixed aspect ratio (w / h), or null to use the CSS default height. */
  setAspect(ratio: number | null): void {
    this.el.style.aspectRatio = ratio === null ? '' : String(ratio);
    this.el.classList.toggle('has-aspect', ratio !== null);
  }

  setLabel(text: string): void {
    this.canvas.setAttribute('aria-label', text);
  }

  private resize(): void {
    const rect = this.el.getBoundingClientRect();
    const w = Math.max(40, Math.floor(rect.width));
    const hgt = Math.max(40, Math.floor(rect.height));
    if (w === this.w && hgt === this.h) return;
    this.w = w;
    this.h = hgt;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(hgt * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${hgt}px`;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.onResize();
  }

  /** Current drawing surface (re-reads theme colours after a theme change). */
  surface(): Surface | null {
    if (this.w === 0) this.resize();
    if (this.w === 0) return null;
    this.palette ??= readPalette(this.g);
    return { g: this.g, w: this.w, h: this.h, p: this.palette };
  }

  /** Pointer position in canvas CSS pixels. */
  pointer(e: PointerEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  destroy(): void {
    this.observer.disconnect();
    window.removeEventListener('atlas:theme', this.onTheme);
  }
}
