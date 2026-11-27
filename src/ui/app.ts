import { ALGOS, GROUPS, RACE_ID, findAlgo, type AlgoInfo } from '../catalog';
import { clear, h, icon, ICONS } from './dom';
import { DEFAULT_ROUTE_ID, buildHash, parseHash } from './hash';
import type { Env, Session } from './session';
import { createArraySession } from './sessions/arraySession';
import { createGridSession } from './sessions/gridSession';
import { createKnapsackSession, createLcsSession } from './sessions/dpSession';
import { createRaceSession } from './sessions/raceSession';
import { applyTheme, effectiveTheme, loadTheme } from './theme';

const SHARED_KEYS = ['n', 'seed', 'shape', 'spd'];

const LOGO = `<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true" focusable="false">
<circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="2"/>
<circle cx="24" cy="24" r="15" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/>
<path d="M24 5l5 19-5 19-5-19z" fill="var(--accent)" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M5 24l19-5 19 5-19 5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" opacity=".85"/>
<circle cx="24" cy="24" r="2.4" fill="currentColor"/></svg>`;

export class App {
  private session: Session | null = null;
  private readonly main = h('main', { id: 'main', tabindex: '-1' });
  private readonly nav = h('nav', { class: 'nav', 'aria-label': 'Algorithms' });
  private readonly toastEl = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
  private toastTimer = 0;
  private currentId = '';
  private themeBtn!: HTMLButtonElement;

  constructor(private readonly root: HTMLElement) {}

  start(): void {
    applyTheme(loadTheme());
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      window.dispatchEvent(new Event('atlas:theme'));
      this.syncThemeButton();
    });
    this.buildShell();
    window.addEventListener('hashchange', () => this.route());
    this.route();
  }

  private buildShell(): void {
    this.themeBtn = h('button', {
      type: 'button',
      class: 'btn icon-btn',
      onclick: () => {
        const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        this.syncThemeButton();
      },
    });
    const dialog = this.buildShortcuts();
    const header = h(
      'header',
      { class: 'topbar' },
      h(
        'a',
        { class: 'brand', href: `#/${DEFAULT_ROUTE_ID}` },
        (() => {
          const span = h('span', { class: 'logo' });
          span.innerHTML = LOGO; // static, trusted markup
          return span;
        })(),
        h(
          'span',
          { class: 'brand-text' },
          h('span', { class: 'brand-name' }, 'Algorithm Atlas'),
          h('span', { class: 'brand-tag' }, 'See every step. Offline. No sign-up.'),
        ),
      ),
      h(
        'div',
        { class: 'topbar-actions' },
        h(
          'button',
          { type: 'button', class: 'btn btn-ghost', onclick: () => dialog.showModal() },
          icon([...ICONS.keyboard], 16),
          h('span', { class: 'hide-sm' }, 'Shortcuts'),
        ),
        this.themeBtn,
      ),
    );
    this.buildNav();
    this.root.append(
      h(
        'a',
        {
          class: 'skip-link',
          href: '#main',
          onclick: (e: Event) => {
            e.preventDefault();
            this.main.focus();
          },
        },
        'Skip to the visualisation',
      ),
      header,
      h('div', { class: 'shell' }, this.nav, this.main),
      h(
        'footer',
        { class: 'footer' },
        h(
          'p',
          {},
          'Built by Victor Wambua. All data is generated in your browser; nothing is sent anywhere.',
        ),
      ),
      dialog,
      this.toastEl,
    );
    this.syncThemeButton();
  }

  private syncThemeButton(): void {
    const dark = effectiveTheme() === 'dark';
    clear(this.themeBtn);
    this.themeBtn.append(icon([...(dark ? ICONS.sun : ICONS.moon)], 18));
    this.themeBtn.setAttribute(
      'aria-label',
      dark ? 'Switch to light theme' : 'Switch to dark theme',
    );
    this.themeBtn.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
  }

  private buildNav(): void {
    const link = (id: string, label: string): HTMLAnchorElement => {
      const a = h('a', { href: `#/${id}`, 'data-id': id, class: 'nav-link' }, label);
      a.addEventListener('click', (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        this.go(id);
      });
      return a;
    };
    const section = (title: string, items: Array<[string, string]>): HTMLElement => {
      const labelId = `nav-${title.toLowerCase().replace(/\W+/g, '-')}`;
      return h(
        'div',
        { class: 'nav-group' },
        h('p', { class: 'nav-title', id: labelId }, title),
        h(
          'ul',
          { 'aria-labelledby': labelId },
          ...items.map(([id, label]) => h('li', {}, link(id, label))),
        ),
      );
    };
    this.nav.append(
      section('Compare', [[RACE_ID, 'Race two sorts']]),
      ...GROUPS.map((g) =>
        section(
          g,
          ALGOS.filter((a) => a.group === g).map((a): [string, string] => [a.id, a.name]),
        ),
      ),
    );
  }

  /** Navigate to another algorithm, carrying over the input (size, seed, shape) when it still makes sense. */
  private go(id: string): void {
    const cur = parseHash(window.location.hash);
    const carry: Record<string, string> = {};
    const fromInfo = findAlgo(cur.id);
    const toInfo = findAlgo(id);
    const sameInput =
      (cur.id === RACE_ID || fromInfo?.kind === 'sort') &&
      (id === RACE_ID || toInfo?.kind === 'sort');
    for (const key of SHARED_KEYS) {
      const v = cur.params[key];
      if (v === undefined) continue;
      if (key === 'spd' || sameInput) carry[key] = v;
    }
    window.location.hash = buildHash(id, carry);
  }

  private env(id: string): Env {
    return {
      commit: (params) => {
        const next = buildHash(id, params);
        if (next !== window.location.hash) history.replaceState(null, '', next);
      },
      toast: (message) => this.toast(message),
    };
  }

  private toast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 2600);
  }

  private route(): void {
    const { id, params } = parseHash(window.location.hash);
    const info: AlgoInfo | undefined = findAlgo(id);
    const isRace = id === RACE_ID;
    if (!info && !isRace) {
      window.location.replace(buildHash(DEFAULT_ROUTE_ID, {}));
      return;
    }
    this.session?.destroy();
    clear(this.main);
    const env = this.env(id);
    let session: Session;
    if (isRace) session = createRaceSession(params, env);
    else if (info?.kind === 'sort' || info?.kind === 'search')
      session = createArraySession(info, params, env);
    else if (info?.kind === 'grid') session = createGridSession(info, params, env);
    else if (info?.kind === 'lcs') session = createLcsSession(info, params, env);
    else session = createKnapsackSession(info as AlgoInfo, params, env);
    this.session = session;
    this.main.append(session.el);
    this.currentId = id;
    document.title = `${isRace ? 'Race' : info?.name} · Algorithm Atlas`;
    for (const a of Array.from(this.nav.querySelectorAll('a'))) {
      if (a.dataset['id'] === this.currentId) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    this.revealCurrentLink();
  }

  /** When the menu is a horizontal strip (narrow screens), scroll it so the current link shows. */
  private revealCurrentLink(): void {
    const { nav } = this;
    if (nav.scrollWidth <= nav.clientWidth) return;
    const cur = nav.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!cur) return;
    const left =
      cur.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft;
    nav.scrollLeft = Math.max(0, left - (nav.clientWidth - cur.offsetWidth) / 2);
  }

  private buildShortcuts(): HTMLDialogElement {
    const rows: Array<[string, string]> = [
      ['Space', 'Play or pause'],
      ['→  /  ←', 'Step forward / back (hold Shift for 10 steps)'],
      ['↑  /  ↓', 'Faster / slower'],
      ['Home  /  End', 'Back to start / jump to the end'],
      ['R', 'Reset to the start'],
      [
        'Map editor',
        'Arrows move, Enter paints, S start, G goal, W wall, E erase, 2–9 costly ground',
      ],
    ];
    const dialog = h(
      'dialog',
      { class: 'dialog', 'aria-labelledby': 'sc-title' },
      h('h2', { id: 'sc-title' }, 'Keyboard shortcuts'),
      h(
        'dl',
        { class: 'shortcuts' },
        ...rows.flatMap(([k, d]) => [h('dt', {}, h('kbd', {}, k)), h('dd', {}, d)]),
      ),
      h(
        'form',
        { method: 'dialog' },
        h('button', { class: 'btn btn-solid', type: 'submit' }, 'Close'),
      ),
    );
    return dialog;
  }
}
