/**
 * Binary min-heap ordered by (primary, secondary, insertion order).
 * The insertion-order tiebreak makes every run deterministic, which matters
 * because recorded step streams are compared and replayed.
 */
export class MinHeap {
  private vals: number[] = [];
  private k1: number[] = [];
  private k2: number[] = [];
  private seq: number[] = [];
  private counter = 0;

  get size(): number {
    return this.vals.length;
  }

  push(value: number, primary: number, secondary = 0): void {
    this.vals.push(value);
    this.k1.push(primary);
    this.k2.push(secondary);
    this.seq.push(this.counter++);
    this.up(this.vals.length - 1);
  }

  /** Removes and returns the smallest entry. */
  pop(): { value: number; primary: number } | undefined {
    const n = this.vals.length;
    if (n === 0) return undefined;
    const top = { value: this.vals[0] as number, primary: this.k1[0] as number };
    const last = n - 1;
    this.swap(0, last);
    this.vals.pop();
    this.k1.pop();
    this.k2.pop();
    this.seq.pop();
    if (last > 0) this.down(0);
    return top;
  }

  private less(a: number, b: number): boolean {
    const a1 = this.k1[a] as number;
    const b1 = this.k1[b] as number;
    if (a1 !== b1) return a1 < b1;
    const a2 = this.k2[a] as number;
    const b2 = this.k2[b] as number;
    if (a2 !== b2) return a2 < b2;
    return (this.seq[a] as number) < (this.seq[b] as number);
  }

  private swap(a: number, b: number): void {
    const { vals, k1, k2, seq } = this;
    [vals[a], vals[b]] = [vals[b] as number, vals[a] as number];
    [k1[a], k1[b]] = [k1[b] as number, k1[a] as number];
    [k2[a], k2[b]] = [k2[b] as number, k2[a] as number];
    [seq[a], seq[b]] = [seq[b] as number, seq[a] as number];
  }

  private up(i: number): void {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(i, p)) break;
      this.swap(i, p);
      i = p;
    }
  }

  private down(i: number): void {
    const n = this.vals.length;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < n && this.less(l, m)) m = l;
      if (r < n && this.less(r, m)) m = r;
      if (m === i) return;
      this.swap(i, m);
      i = m;
    }
  }
}
