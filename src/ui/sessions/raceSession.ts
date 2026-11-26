import { SORTERS, findAlgo, type AlgoInfo } from '../../catalog';
import { SORT_FNS } from '../../algos/registry';
import { ARRAY_SHAPES, SHAPE_LABELS, makeArray, type ArrayShape } from '../../core/inputs';
import { makeRacer, raceOutcome, stepAtClock, type Racer } from '../../core/race';
import { describeArray } from '../captions';
import { randomSeed, rangeField, selectField, shareButton, shuffleButton } from '../controls';
import { clear, h } from '../dom';
import { N_LIMITS, readArrayConfig } from '../hash';
import { renderLegend, type LegendItem } from '../legend';
import { Player, DEFAULT_SPEED } from '../player';
import { Stage } from '../stage';
import { Transport, bindShortcuts } from '../transport';
import type { Env, Session } from '../session';
import { drawBars } from '../views/bars';

const LEGEND: LegendItem[] = [
  { shape: 'bar', color: '--c-bar', label: 'Waiting' },
  { shape: 'triangle', color: '--c-compare', label: 'Comparing' },
  { shape: 'diamond', color: '--c-swap', label: 'Swapped' },
  { shape: 'square', color: '--c-swap', label: 'Written' },
  { shape: 'circle', color: '--c-hold', label: 'Pivot / key' },
  { shape: 'hatch', color: '--c-done', label: 'In final place' },
];

interface Lane {
  info: AlgoInfo;
  racer: Racer;
  stage: Stage;
  root: HTMLElement;
  title: HTMLElement;
  caption: HTMLElement;
  counters: Map<string, HTMLElement>;
  bar: HTMLElement;
  status: HTMLElement;
  facts: HTMLElement;
}

function pickSorter(id: string | undefined, fallback: string): AlgoInfo {
  const found = id ? findAlgo(id) : undefined;
  return found && found.kind === 'sort' ? found : (findAlgo(fallback) as AlgoInfo);
}

export function createRaceSession(params: Record<string, string>, env: Env): Session {
  const cfg = readArrayConfig(params, N_LIMITS.race);
  let infoA = pickSorter(params['a'], 'quick');
  let infoB = pickSorter(params['b'], 'bubble');
  let values: number[] = [];
  let lanes: [Lane, Lane];
  let maxOps = 0;
  let transport: Transport;

  const commit = (): void =>
    env.commit({
      a: infoA.id,
      b: infoB.id,
      n: cfg.n,
      seed: cfg.seed,
      shape: cfg.shape,
      spd: cfg.speed === DEFAULT_SPEED ? undefined : cfg.speed,
    });

  const player = new Player(() => render());
  player.speed = cfg.speed;

  const makeLane = (key: 'a' | 'b'): Lane => {
    const title = h('h3', { class: 'lane-title' });
    const caption = h('p', { class: 'lane-caption' });
    const status = h('p', { class: 'lane-status' });
    const bar = h('div', { class: 'progress-fill' });
    const facts = h('ul', { class: 'facts facts-compact', 'aria-label': 'Complexity' });
    const counterEls = new Map<string, HTMLElement>();
    const dl = h('dl', { class: 'counters counters-compact' });
    for (const [label, hint] of [
      ['Comparisons', 'Times two values were compared'],
      ['Swaps', 'Times two values traded places'],
      ['Writes', 'Times a value was copied into a slot'],
      ['Operations', 'Comparisons + swaps + writes: the race clock'],
    ] as const) {
      const dd = h('dd', {}, '0');
      counterEls.set(label, dd);
      dl.append(h('div', { class: 'counter', title: hint }, h('dt', {}, label), dd));
    }
    const stage = new Stage(() => render(), `Racer ${key.toUpperCase()}`);
    const root = h(
      'article',
      { class: 'card lane', 'aria-label': `Lane ${key.toUpperCase()}` },
      title,
      facts,
      stage.el,
      h('div', { class: 'progress', 'aria-hidden': 'true' }, bar),
      status,
      dl,
      caption,
    );
    return {
      info: key === 'a' ? infoA : infoB,
      racer: undefined as unknown as Racer,
      stage,
      root,
      title,
      caption,
      counters: counterEls,
      bar,
      status,
      facts,
    };
  };

  const rebuild = (): void => {
    values = makeArray(cfg.n, cfg.seed, cfg.shape);
    for (const [i, info] of [infoA, infoB].entries()) {
      const lane = lanes[i] as Lane;
      lane.info = info;
      lane.racer = makeRacer(SORT_FNS[info.id] as NonNullable<(typeof SORT_FNS)[string]>, values);
      lane.title.textContent = info.name;
      clear(lane.facts);
      for (const f of info.facts.filter((f) =>
        ['Average', 'Worst', 'Stable', 'Not stable'].includes(f.label),
      )) {
        lane.facts.append(
          h(
            'li',
            { class: 'fact', title: f.hint },
            h('span', { class: 'fact-label' }, f.label),
            h('span', { class: 'fact-value' }, f.value),
          ),
        );
      }
    }
    maxOps = Math.max(lanes[0].racer.totalOps, lanes[1].racer.totalOps);
    player.setLength(maxOps, 0);
    commit();
  };

  const result = h('p', { class: 'race-result', role: 'status' });
  const live = h('div', {
    class: 'sr-only',
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'true',
  });
  let announced = false;

  function render(): void {
    if (!lanes?.[0]?.racer || !lanes[1]?.racer) return;
    transport?.sync();
    const clock = player.position;
    for (const lane of lanes) {
      const surface = lane.stage.surface();
      if (!surface) continue;
      const k = stepAtClock(lane.racer, clock);
      const st = lane.racer.timeline.seek(k);
      drawBars(surface, st, { maxValue: values.length, showTarget: false });
      const step = k > 0 ? lane.racer.steps[k - 1] : undefined;
      const done = clock >= lane.racer.totalOps;
      lane.counters.get('Comparisons')!.textContent = st.comparisons.toLocaleString('en');
      lane.counters.get('Swaps')!.textContent = st.swaps.toLocaleString('en');
      lane.counters.get('Writes')!.textContent = st.writes.toLocaleString('en');
      lane.counters.get('Operations')!.textContent = (lane.racer.ops[k] as number).toLocaleString(
        'en',
      );
      lane.caption.textContent = done ? 'Finished.' : describeArray(lane.info.id, st, step, false);
      lane.status.textContent = done
        ? `Finished after ${lane.racer.totalOps.toLocaleString('en')} operations`
        : clock === 0
          ? 'Ready'
          : 'Running';
      lane.root.classList.toggle('is-done', done);
      lane.bar.style.width = `${Math.min(100, (clock / Math.max(1, lane.racer.totalOps)) * 100)}%`;
      lane.stage.setLabel(
        `${lane.info.name}: ${lane.status.textContent}. ${lane.caption.textContent}`,
      );
    }
    const finishedAll = player.length > 0 && clock >= maxOps;
    if (finishedAll) {
      const out = raceOutcome(lanes[0].racer, lanes[1].racer);
      const [a, b] = lanes;
      const text =
        out.winner === 'tie'
          ? `A tie: both finished in ${a.racer.totalOps.toLocaleString('en')} operations.`
          : (() => {
              const w = out.winner === 'a' ? a : b;
              const l = out.winner === 'a' ? b : a;
              return `${w.info.name} wins with ${w.racer.totalOps.toLocaleString('en')} operations. ${l.info.name} needed ${l.racer.totalOps.toLocaleString('en')} (${out.ratio.toFixed(1)}× as many).`;
            })();
      result.textContent = text;
      result.classList.add('is-final');
      if (!announced) {
        announced = true;
        live.textContent = text;
      }
    } else {
      announced = false;
      result.classList.remove('is-final');
      result.textContent =
        'Both algorithms get the same input. The clock counts operations: each compare, swap or write costs one.';
    }
  }

  lanes = [makeLane('a'), makeLane('b')];
  transport = new Transport(player, 'Operation', (v) => {
    cfg.speed = v;
    commit();
  });
  const unbind = bindShortcuts(transport, player);

  const sorterOptions = SORTERS.map((s) => ({ value: s.id, label: s.name }));
  const selA = selectField({
    label: 'Racer A',
    options: sorterOptions,
    value: infoA.id,
    onChange: (v) => {
      infoA = pickSorter(v, 'quick');
      rebuild();
    },
  });
  const selB = selectField({
    label: 'Racer B',
    options: sorterOptions,
    value: infoB.id,
    onChange: (v) => {
      infoB = pickSorter(v, 'bubble');
      rebuild();
    },
  });
  const toolbar = h(
    'div',
    { class: 'toolbar', role: 'group', 'aria-label': 'Race settings' },
    selA.el,
    selB.el,
    rangeField({
      label: 'Array size',
      min: N_LIMITS.race.min,
      max: N_LIMITS.race.max,
      value: cfg.n,
      onInput: (v) => {
        cfg.n = v;
        rebuild();
      },
    }).el,
    selectField<ArrayShape>({
      label: 'Input shape',
      options: ARRAY_SHAPES.map((s) => ({ value: s, label: SHAPE_LABELS[s] })),
      value: cfg.shape,
      onChange: (v) => {
        cfg.shape = v;
        rebuild();
      },
    }).el,
    h(
      'div',
      { class: 'toolbar-actions' },
      shuffleButton(() => {
        cfg.seed = randomSeed();
        rebuild();
      }),
      shareButton(env.toast),
    ),
  );

  const el = h(
    'div',
    { class: 'race' },
    h(
      'section',
      { class: 'card race-head', 'aria-labelledby': 'race-title' },
      h(
        'div',
        { class: 'stage-head' },
        h('h2', { id: 'race-title' }, 'Race: two sorts, one input'),
        h('p', { class: 'group-tag' }, 'Compare'),
      ),
      toolbar,
      renderLegend(LEGEND),
      transport.el,
      result,
    ),
    h('div', { class: 'lanes' }, lanes[0].root, lanes[1].root),
    live,
  );

  rebuild();
  return {
    el,
    destroy: () => {
      unbind();
      player.destroy();
      for (const lane of lanes) lane.stage.destroy();
    },
  };
}
