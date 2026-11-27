import type { AlgoInfo } from '../catalog';
import { h } from './dom';
import { renderLegend, type LegendItem } from './legend';
import { Panel, type Frame } from './panel';
import { Player } from './player';
import { Stage } from './stage';
import { Transport, bindShortcuts } from './transport';
import type { Surface } from './views/surface';

/** What a kind of visualisation provides to the shared lab shell. */
export interface Model {
  /** Number of positions on the timeline (steps). */
  length: number;
  /** Draw the state at `pos` and describe it. */
  show(pos: number, surface: Surface): Frame;
  /** Preferred canvas aspect ratio (w / h), or null for the default height. */
  aspect(): number | null;
}

export interface LabOptions {
  info: AlgoInfo;
  speed: number;
  toolbar: HTMLElement;
  legend: readonly LegendItem[];
  onSpeed: (slider: number) => void;
  /** What one position on the timeline is called ("Step", "Operation"). */
  unit?: string;
}

/**
 * The shared shell for every single-algorithm view: toolbar, canvas, legend, transport and the
 * live panel. A session supplies a Model and the lab does time, keys and accessibility.
 */
export class Lab {
  readonly el: HTMLElement;
  readonly stage: Stage;
  readonly player: Player;
  private readonly transport: Transport;
  private readonly panel: Panel;
  private readonly live: HTMLDivElement;
  private model: Model | null = null;
  private unbind: () => void;
  private announceTimer = 0;
  private wasPlaying = false;
  private lastPos = -1;

  constructor(opts: LabOptions) {
    const { info } = opts;
    this.player = new Player(() => this.render());
    this.player.speed = opts.speed;
    this.stage = new Stage(() => this.render(), `${info.name} visualisation`);
    this.transport = new Transport(this.player, opts.unit ?? 'Step', opts.onSpeed);
    this.panel = new Panel(info);
    this.live = h('div', {
      class: 'sr-only',
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true',
      id: 'live',
    });
    this.unbind = bindShortcuts(this.transport, this.player);

    this.el = h(
      'div',
      { class: 'lab' },
      h(
        'section',
        { class: 'stage-card card', 'aria-labelledby': 'algo-title' },
        h(
          'div',
          { class: 'stage-head' },
          h('h1', { id: 'algo-title' }, info.name),
          h('p', { class: 'group-tag' }, info.group),
        ),
        opts.toolbar,
        this.stage.el,
        renderLegend(opts.legend),
        this.transport.el,
      ),
      this.panel.el,
      this.live,
    );
  }

  setModel(model: Model, position = 0): void {
    this.model = model;
    this.lastPos = -1;
    this.stage.setAspect(model.aspect());
    this.player.setLength(model.length, position);
  }

  get speed(): number {
    return this.player.speed;
  }

  /** Redraw at the current position (after resize or theme change). */
  render(): void {
    const { model } = this;
    if (!model) return;
    const surface = this.stage.surface();
    this.transport.sync();
    if (!surface) return;
    const pos = this.player.position;
    const frame = model.show(pos, surface);
    this.panel.update(frame);
    this.stage.setLabel(frame.summary);

    const playing = this.player.playing;
    // Screen readers: stay quiet while running; speak when stopping, stepping or finishing.
    if (playing && !this.wasPlaying) this.announce('Playing.');
    else if (!playing && (pos !== this.lastPos || this.wasPlaying))
      this.announce(frame.caption, 160);
    this.wasPlaying = playing;
    this.lastPos = pos;
  }

  private announce(text: string, delay = 0): void {
    window.clearTimeout(this.announceTimer);
    this.announceTimer = window.setTimeout(() => {
      this.live.textContent = text;
    }, delay);
  }

  destroy(): void {
    this.unbind();
    this.player.destroy();
    this.stage.destroy();
    window.clearTimeout(this.announceTimer);
  }
}
