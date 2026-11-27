import { h, icon, ICONS, clear } from './dom';
import type { Player } from './player';
import { SPEED_MAX, SPEED_MIN, speedToRate } from './player';

export function speedLabel(slider: number, unit: string): string {
  const r = speedToRate(slider);
  return `${r < 10 ? r.toFixed(1) : Math.round(r)} ${unit.toLowerCase()}s/s`;
}

/** Play / pause / step / scrub / speed. Pure view over a Player. */
export class Transport {
  readonly el: HTMLDivElement;
  private readonly playBtn: HTMLButtonElement;
  private readonly scrub: HTMLInputElement;
  private readonly pos: HTMLSpanElement;
  private readonly speed: HTMLInputElement;
  private readonly speedOut: HTMLOutputElement;
  private readonly firstBtn: HTMLButtonElement;
  private readonly backBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly lastBtn: HTMLButtonElement;

  constructor(
    private readonly player: Player,
    private readonly unit: string,
    private readonly onSpeed: (slider: number) => void,
  ) {
    const btn = (
      label: string,
      shortcut: string,
      paths: readonly string[],
      run: () => void,
      cls = '',
    ): HTMLButtonElement =>
      h(
        'button',
        {
          type: 'button',
          class: `btn icon-btn ${cls}`.trim(),
          'aria-label': label,
          title: `${label} (${shortcut})`,
          onclick: run,
        },
        icon([...paths], 20),
      );
    this.firstBtn = btn('Back to start', 'Home', ICONS.first, () => player.reset());
    this.backBtn = btn('Step back', '←', ICONS.prev, () => player.step(-1));
    this.playBtn = btn('Play', 'Space', ICONS.play, () => player.toggle(), 'play-btn');
    this.nextBtn = btn('Step forward', '→', ICONS.next, () => player.step(1));
    this.lastBtn = btn('Jump to the end', 'End', ICONS.last, () => player.toEnd());

    this.scrub = h('input', {
      type: 'range',
      min: 0,
      max: 0,
      value: 0,
      step: 1,
      id: 'scrub',
      class: 'range scrub',
      'aria-label': `Timeline, ${unit}`,
    });
    this.scrub.addEventListener('input', () => {
      player.pause(false);
      player.seek(Number(this.scrub.value));
    });
    this.pos = h('span', { class: 'pos', 'aria-hidden': 'true' });

    this.speed = h('input', {
      type: 'range',
      min: SPEED_MIN,
      max: SPEED_MAX,
      value: player.speed,
      step: 1,
      id: 'speed',
      class: 'range',
      'aria-label': `Speed, ${unit}s per second`,
    });
    this.speedOut = h('output', { class: 'speed-out', for: 'speed' });
    this.speed.addEventListener('input', () => this.setSpeed(Number(this.speed.value)));

    this.el = h(
      'div',
      { class: 'transport', role: 'group', 'aria-label': 'Playback controls' },
      h(
        'div',
        { class: 'transport-buttons' },
        this.firstBtn,
        this.backBtn,
        this.playBtn,
        this.nextBtn,
        this.lastBtn,
      ),
      h('div', { class: 'scrub-row' }, this.scrub, this.pos),
      h(
        'label',
        { class: 'speed', for: 'speed' },
        h('span', {}, 'Speed'),
        this.speed,
        this.speedOut,
      ),
    );
    this.setSpeed(player.speed, false);
    this.sync();
  }

  setSpeed(slider: number, notify = true): void {
    const v = Math.max(SPEED_MIN, Math.min(SPEED_MAX, Math.round(slider)));
    this.player.speed = v;
    this.speed.value = String(v);
    this.speed.setAttribute('aria-valuetext', speedLabel(v, this.unit));
    this.speedOut.textContent = speedLabel(v, this.unit);
    if (notify) this.onSpeed(v);
  }

  nudgeSpeed(delta: number): void {
    this.setSpeed(this.player.speed + delta);
  }

  /** Refresh button state, scrubber and position text from the player. */
  sync(): void {
    const { player } = this;
    const playing = player.playing;
    const label = playing ? 'Pause' : player.atEnd && player.length > 0 ? 'Replay' : 'Play';
    this.playBtn.setAttribute('aria-label', label);
    this.playBtn.title = `${label} (Space)`;
    this.playBtn.classList.toggle('is-playing', playing);
    clear(this.playBtn);
    this.playBtn.append(icon([...(playing ? ICONS.pause : ICONS.play)], 22));
    this.scrub.max = String(player.length);
    this.scrub.value = String(player.position);
    this.scrub.setAttribute(
      'aria-valuetext',
      `${this.unit} ${player.position} of ${player.length}`,
    );
    this.scrub.style.setProperty(
      '--progress',
      `${player.length ? (player.position / player.length) * 100 : 0}%`,
    );
    this.pos.textContent = `${this.unit} ${player.position.toLocaleString('en')} / ${player.length.toLocaleString('en')}`;
    const none = player.length === 0;
    this.firstBtn.disabled = player.position === 0;
    this.backBtn.disabled = player.position === 0;
    this.nextBtn.disabled = none || player.atEnd;
    this.lastBtn.disabled = none || player.atEnd;
  }
}

/** Global keyboard shortcuts. Returns an unbind function. */
export function bindShortcuts(transport: Transport, player: Player): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    const t = e.target as HTMLElement | null;
    const tag = t?.tagName ?? '';
    if (tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'INPUT' || t?.isContentEditable) return;
    const native = tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY';
    switch (e.key) {
      case ' ':
        if (native) return;
        e.preventDefault();
        player.toggle();
        break;
      case 'ArrowRight':
        e.preventDefault();
        player.step(e.shiftKey ? 10 : 1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        player.step(e.shiftKey ? -10 : -1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        transport.nudgeSpeed(5);
        break;
      case 'ArrowDown':
        e.preventDefault();
        transport.nudgeSpeed(-5);
        break;
      case 'Home':
        e.preventDefault();
        player.reset();
        break;
      case 'End':
        e.preventDefault();
        player.toEnd();
        break;
      case 'r':
      case 'R':
        player.reset();
        break;
      default:
    }
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}
