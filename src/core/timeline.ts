/**
 * Time-travel over a recorded step stream.
 *
 * An algorithm is a generator that yields steps. We drain it once into an array,
 * then a Timeline can show the state after any step in either direction:
 * it keeps a keyframe (a cloned state) every `keyEvery` steps, so jumping to
 * step k means "clone the nearest keyframe at or before k, replay the few
 * steps in between". Going back is as cheap as going forward.
 */
export interface Domain<S, E> {
  /** Deep copy of a state (shared read-only inputs may be shared). */
  clone(state: S): S;
  /** Apply one step to a state, in place. Must be deterministic. */
  apply(state: S, step: E): void;
}

export const MAX_STEPS = 3_000_000;

/** Drain a generator into an array. Returns the steps and the generator's return value. */
export function record<E, R>(gen: Generator<E, R>, limit = MAX_STEPS): { steps: E[]; result: R } {
  const steps: E[] = [];
  for (;;) {
    const next = gen.next();
    if (next.done) return { steps, result: next.value };
    steps.push(next.value);
    if (steps.length > limit) {
      throw new RangeError(`Algorithm produced more than ${limit} steps; refusing to record.`);
    }
  }
}

export class Timeline<S, E> {
  private readonly keyframes: S[] = [];
  private cursor: S;
  private pos = 0;

  constructor(
    private readonly domain: Domain<S, E>,
    private readonly initial: S,
    readonly steps: readonly E[],
    private readonly keyEvery = 128,
  ) {
    // One pass to lay down keyframes: keyframes[k] is the state after k * keyEvery steps.
    const work = domain.clone(initial);
    this.keyframes.push(domain.clone(initial));
    for (let i = 0; i < steps.length; i++) {
      domain.apply(work, steps[i] as E);
      if ((i + 1) % keyEvery === 0) this.keyframes.push(domain.clone(work));
    }
    this.cursor = domain.clone(initial);
  }

  get length(): number {
    return this.steps.length;
  }

  get position(): number {
    return this.pos;
  }

  /** The state after `k` steps (0 = initial state, length = final state). Read-only for callers. */
  seek(k: number): S {
    const target = Math.max(0, Math.min(this.steps.length, Math.trunc(k)));
    if (target === this.pos) return this.cursor;
    const keyIndex = Math.floor(target / this.keyEvery);
    const keyPos = keyIndex * this.keyEvery;
    // Replaying forward from the cursor is cheaper when the target is slightly ahead of it;
    // otherwise restart from the nearest keyframe at or before the target.
    if (target > this.pos && this.pos >= keyPos) {
      this.replay(this.pos, target);
    } else {
      this.cursor = this.domain.clone(this.keyframes[keyIndex] ?? this.initial);
      this.replay(keyPos, target);
    }
    this.pos = target;
    return this.cursor;
  }

  /** The step that produced the current state (undefined at position 0). */
  get lastStep(): E | undefined {
    return this.pos > 0 ? this.steps[this.pos - 1] : undefined;
  }

  private replay(from: number, to: number): void {
    for (let i = from; i < to; i++) this.domain.apply(this.cursor, this.steps[i] as E);
  }
}
