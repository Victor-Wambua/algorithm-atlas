import type { AlgoInfo } from '../catalog';
import { clear, h } from './dom';

export interface Counter {
  label: string;
  value: number | string;
  hint: string;
}

export interface Frame {
  caption: string;
  counters: Counter[];
  /** Pseudo-code line to highlight, or -1. */
  line: number;
  /** Optional text readout of the data (array values). */
  readout?: string;
  /** Accessible description of the canvas. */
  summary: string;
}

/** The right-hand panel: caption, counters, Big-O badges, pseudo-code and notes. */
export class Panel {
  readonly el: HTMLElement;
  private readonly caption: HTMLParagraphElement;
  private readonly counterList: HTMLDListElement;
  private readonly code: HTMLOListElement;
  private readonly readout: HTMLParagraphElement;
  private counterKey = '';
  private activeLine = -2;
  private lastValues: string[] = [];

  constructor(info: AlgoInfo) {
    this.caption = h('p', { class: 'caption', id: 'caption' });
    this.counterList = h('dl', { class: 'counters' });
    this.readout = h('p', { class: 'readout', id: 'readout', hidden: true });
    this.code = h(
      'ol',
      { class: 'pseudo', 'aria-label': `${info.name} pseudo-code` },
      ...info.pseudo.map((line, i) =>
        h(
          'li',
          { 'data-line': i },
          h(
            'code',
            {},
            line.replace(/^ +/, (m) => ' '.repeat(m.length)),
          ),
        ),
      ),
    );
    const facts = h(
      'ul',
      { class: 'facts', 'aria-label': 'Complexity' },
      ...info.facts.map((f) =>
        h(
          'li',
          { class: 'fact', title: f.hint },
          h('span', { class: 'fact-label' }, f.label),
          h('span', { class: 'fact-value' }, f.value),
        ),
      ),
    );
    this.el = h(
      'aside',
      { class: 'panel', 'aria-label': 'Live details' },
      h(
        'section',
        { class: 'card caption-card', 'aria-labelledby': 'caption-h' },
        h('h2', { class: 'eyebrow', id: 'caption-h' }, 'What is happening now'),
        this.caption,
        this.readout,
      ),
      h(
        'section',
        { class: 'card', 'aria-labelledby': 'counters-h' },
        h('h2', { class: 'eyebrow', id: 'counters-h' }, 'Counters'),
        this.counterList,
      ),
      h(
        'section',
        { class: 'card', 'aria-labelledby': 'facts-h' },
        h('h2', { class: 'eyebrow', id: 'facts-h' }, 'How costly is it?'),
        facts,
      ),
      h(
        'section',
        { class: 'card', 'aria-labelledby': 'code-h' },
        h('h2', { class: 'eyebrow', id: 'code-h' }, 'Pseudo-code'),
        this.code,
      ),
      h(
        'section',
        { class: 'card about', 'aria-labelledby': 'about-h' },
        h('h2', { class: 'eyebrow', id: 'about-h' }, 'About'),
        h('p', {}, info.blurb),
        h('p', { class: 'tip' }, h('strong', {}, 'Worth remembering. '), info.tip),
      ),
    );
  }

  update(frame: Frame): void {
    if (this.caption.textContent !== frame.caption) this.caption.textContent = frame.caption;

    const key = frame.counters.map((c) => c.label).join('|');
    if (key !== this.counterKey) {
      this.counterKey = key;
      this.lastValues = [];
      clear(this.counterList);
      for (const c of frame.counters) {
        this.counterList.append(
          h('div', { class: 'counter', title: c.hint }, h('dt', {}, c.label), h('dd', {}, '0')),
        );
      }
    }
    frame.counters.forEach((c, i) => {
      const next = typeof c.value === 'number' ? c.value.toLocaleString('en') : c.value;
      if (this.lastValues[i] === next) return;
      this.lastValues[i] = next;
      const tile = this.counterList.children[i] as HTMLElement | undefined;
      const dd = tile?.querySelector('dd');
      if (!tile || !dd) return;
      dd.textContent = next;
      tile.classList.remove('bump');
      // Restart the CSS animation (it is disabled under prefers-reduced-motion).
      void tile.offsetWidth;
      tile.classList.add('bump');
    });

    if (frame.readout === undefined) {
      this.readout.hidden = true;
    } else {
      this.readout.hidden = false;
      if (this.readout.textContent !== frame.readout) this.readout.textContent = frame.readout;
    }

    if (frame.line !== this.activeLine) {
      this.activeLine = frame.line;
      for (const li of Array.from(this.code.children)) {
        const active = Number((li as HTMLElement).dataset['line']) === frame.line;
        li.classList.toggle('is-active', active);
        if (active) li.setAttribute('aria-current', 'step');
        else li.removeAttribute('aria-current');
      }
    }
  }
}
