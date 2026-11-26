/**
 * Playback controller over a numeric position 0..length.
 * It knows nothing about algorithms: it just moves a cursor at `speed` positions per second.
 */
export const SPEED_MIN = 1;
export const SPEED_MAX = 100;
export const DEFAULT_SPEED = 46;

/** Slider position 1..100 → positions per second, exponential from 1/s to ~1000/s. */
export function speedToRate(slider: number): number {
  const s = Math.max(SPEED_MIN, Math.min(SPEED_MAX, slider));
  return Math.pow(1000, (s - 1) / 99);
}

export class Player {
  private pos = 0;
  private len = 0;
  private running = false;
  private raf = 0;
  private last = 0;
  private carry = 0;
  speed = DEFAULT_SPEED;

  constructor(private readonly onChange: () => void) {}

  get position(): number {
    return this.pos;
  }
  get length(): number {
    return this.len;
  }
  get playing(): boolean {
    return this.running;
  }
  get atEnd(): boolean {
    return this.pos >= this.len;
  }

  setLength(length: number, position = 0): void {
    this.len = Math.max(0, length);
    this.pos = Math.max(0, Math.min(this.len, position));
    this.pause(false);
    this.onChange();
  }

  seek(to: number): void {
    const next = Math.max(0, Math.min(this.len, Math.trunc(to)));
    if (next === this.pos) return;
    this.pos = next;
    this.onChange();
  }

  step(delta: number): void {
    this.pause(false);
    this.pos = Math.max(0, Math.min(this.len, this.pos + delta));
    this.onChange();
  }

  reset(): void {
    this.pause(false);
    this.pos = 0;
    this.onChange();
  }

  toEnd(): void {
    this.pause(false);
    this.pos = this.len;
    this.onChange();
  }

  play(): void {
    if (this.running || this.len === 0) return;
    if (this.atEnd) this.pos = 0;
    this.running = true;
    this.last = 0;
    this.carry = 0;
    this.raf = requestAnimationFrame(this.tick);
    this.onChange();
  }

  pause(notify = true): void {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.raf);
    if (notify) this.onChange();
  }

  toggle(): void {
    if (this.running) this.pause();
    else this.play();
  }

  destroy(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    if (this.last === 0) this.last = now;
    // Clamp so a backgrounded tab does not fast-forward the whole run on return.
    const dt = Math.min(100, now - this.last);
    this.last = now;
    this.carry += (dt / 1000) * speedToRate(this.speed);
    const whole = Math.floor(this.carry);
    if (whole > 0) {
      this.carry -= whole;
      this.pos = Math.min(this.len, this.pos + whole);
      if (this.pos >= this.len) this.running = false;
      this.onChange();
    }
    if (this.running) this.raf = requestAnimationFrame(this.tick);
  };
}
