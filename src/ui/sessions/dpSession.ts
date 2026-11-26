import { knapsack, type Item } from '../../algos/dp/knapsack';
import { lcs } from '../../algos/dp/lcs';
import type { AlgoInfo } from '../../catalog';
import { makeItems, makeStrings, sanitiseWord } from '../../core/dpInputs';
import { Timeline, record } from '../../core/timeline';
import { initTableState, tableDomain, type TableState, type TableStep } from '../../domains/table';
import { describeTable, type TableCaptionCtx } from '../captions';
import { randomSeed, rangeField, shareButton, shuffleButton, textField } from '../controls';
import { h } from '../dom';
import { N_LIMITS, readKnapsackConfig, readLcsConfig } from '../hash';
import { Lab, type Model } from '../lab';
import type { LegendItem } from '../legend';
import type { Counter, Frame } from '../panel';
import { DEFAULT_SPEED } from '../player';
import type { Env, Session } from '../session';
import { drawTable, type TableLabels } from '../views/tableView';

const LEGEND: LegendItem[] = [
  { shape: 'square', color: '--accent', label: 'Cell being computed' },
  { shape: 'dot', color: '--c-visited', label: 'Cells it depends on' },
  { shape: 'triangle', color: '--c-compare', label: 'Reached by a match / by taking the item' },
  { shape: 'hatch', color: '--c-done', label: 'On the solution path' },
];

function tableModel(
  info: AlgoInfo,
  steps: readonly TableStep[],
  rows: number,
  cols: number,
  labels: TableLabels,
  ctx: TableCaptionCtx,
  result: () => string,
): Model & { timeline: Timeline<TableState, TableStep> } {
  const timeline = new Timeline(tableDomain, initTableState(rows, cols), steps, 64);
  const total = (rows - 1) * (cols - 1);
  return {
    timeline,
    length: steps.length,
    aspect: () => Math.max(2, Math.min(3.4, (150 + cols * 34) / (60 + rows * 34))),
    show(pos, surface): Frame {
      const st = timeline.seek(pos);
      const step = pos > 0 ? steps[pos - 1] : undefined;
      drawTable(surface, st, labels);
      const caption = describeTable(ctx, st, step);
      const counters: Counter[] = [
        {
          label: 'Cells filled',
          value: `${st.cellsFilled} / ${total}`,
          hint: 'Table cells computed so far',
        },
        {
          label: 'Comparisons',
          value: st.comparisons,
          hint: 'Times two candidate answers were compared',
        },
        {
          label: ctx.kind === 'lcs' ? 'Answer so far' : 'Value in bag',
          value:
            ctx.kind === 'lcs'
              ? st.answer || '–'
              : st.finished
                ? Number(st.cells[st.cells.length - 1])
                : '–',
          hint: 'Built during the walk back',
        },
      ];
      return {
        caption,
        counters,
        line: step ? step.line : -1,
        readout: st.finished ? result() : undefined,
        summary: `${info.name}. Table of ${rows} by ${cols}. Step ${pos} of ${steps.length}. ${caption}`,
      };
    },
  };
}

export function createLcsSession(
  info: AlgoInfo,
  params: Record<string, string>,
  env: Env,
): Session {
  const cfg = readLcsConfig(params);
  let a = cfg.a ?? makeStrings(cfg.n, cfg.seed)[0];
  let b = cfg.b ?? makeStrings(cfg.n, cfg.seed)[1];
  let lab: Lab;

  const commit = (): void =>
    env.commit({
      n: cfg.n,
      seed: cfg.seed,
      a,
      b,
      spd: cfg.speed === DEFAULT_SPEED ? undefined : cfg.speed,
    });

  const rebuild = (): void => {
    const rec = record(lcs(a, b));
    const labels: TableLabels = {
      rows: ['', ...Array.from(a)],
      cols: ['', ...Array.from(b)],
      rowTitle: 'First string',
      colTitle: 'Second string',
    };
    lab.setModel(
      tableModel(info, rec.steps, a.length + 1, b.length + 1, labels, { kind: 'lcs', a, b }, () =>
        rec.result.text
          ? `Longest common subsequence: ${rec.result.text} (length ${rec.result.length})`
          : 'No common letters.',
      ),
    );
    commit();
  };

  const onWord =
    (which: 'a' | 'b') =>
    (raw: string): void => {
      const w = sanitiseWord(raw);
      if (w.length < 1) return;
      if (which === 'a') a = w;
      else b = w;
      rebuild();
    };
  const fieldA = textField({
    label: 'First string',
    value: a,
    maxLength: 14,
    id: 'lcs-a',
    onInput: onWord('a'),
  });
  const fieldB = textField({
    label: 'Second string',
    value: b,
    maxLength: 14,
    id: 'lcs-b',
    onInput: onWord('b'),
  });
  const sizeField = rangeField({
    label: 'Length',
    min: N_LIMITS.lcs.min,
    max: N_LIMITS.lcs.max,
    value: cfg.n,
    onInput: (v) => {
      cfg.n = v;
      [a, b] = makeStrings(cfg.n, cfg.seed);
      fieldA.set(a);
      fieldB.set(b);
      rebuild();
    },
  });
  const toolbar = h(
    'div',
    { class: 'toolbar', role: 'group', 'aria-label': 'Input settings' },
    fieldA.el,
    fieldB.el,
    sizeField.el,
    h(
      'div',
      { class: 'toolbar-actions' },
      shuffleButton(() => {
        cfg.seed = randomSeed();
        [a, b] = makeStrings(cfg.n, cfg.seed);
        fieldA.set(a);
        fieldB.set(b);
        rebuild();
      }),
      shareButton(env.toast),
    ),
  );
  lab = new Lab({
    info,
    speed: cfg.speed,
    legend: LEGEND,
    toolbar,
    onSpeed: (v) => {
      cfg.speed = v;
      commit();
    },
  });
  rebuild();
  return { el: lab.el, destroy: () => lab.destroy() };
}

export function createKnapsackSession(
  info: AlgoInfo,
  params: Record<string, string>,
  env: Env,
): Session {
  const cfg = readKnapsackConfig(params);
  let lab: Lab;
  let items: Item[] = [];
  let capacity = 0;
  const bag = h('p', { class: 'bag', 'aria-live': 'off' });

  const commit = (): void =>
    env.commit({
      n: cfg.n,
      seed: cfg.seed,
      spd: cfg.speed === DEFAULT_SPEED ? undefined : cfg.speed,
    });

  const rebuild = (): void => {
    ({ items, capacity } = makeItems(cfg.n, cfg.seed));
    const rec = record(knapsack(items, capacity));
    bag.textContent = `Bag capacity ${capacity}. Items (weight, value): ${items
      .map((it, i) => `#${i + 1} (${it.weight}, ${it.value})`)
      .join('  ')}`;
    const labels: TableLabels = {
      rows: ['none', ...items.map((it, i) => `#${i + 1}  w${it.weight} v${it.value}`)],
      cols: Array.from({ length: capacity + 1 }, (_, c) => String(c)),
      rowTitle: 'Items considered',
      colTitle: 'Capacity',
    };
    lab.setModel(
      tableModel(
        info,
        rec.steps,
        items.length + 1,
        capacity + 1,
        labels,
        { kind: 'knapsack', items, capacity },
        () =>
          `Best value ${rec.result.best} using items ${rec.result.chosen.map((i) => `#${i + 1}`).join(', ') || 'none'}`,
      ),
    );
    commit();
  };

  const toolbar = h(
    'div',
    { class: 'toolbar', role: 'group', 'aria-label': 'Input settings' },
    rangeField({
      label: 'Items',
      min: N_LIMITS.knapsack.min,
      max: N_LIMITS.knapsack.max,
      value: cfg.n,
      onInput: (v) => {
        cfg.n = v;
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
    bag,
  );
  lab = new Lab({
    info,
    speed: cfg.speed,
    legend: LEGEND,
    toolbar,
    onSpeed: (v) => {
      cfg.speed = v;
      commit();
    },
  });
  rebuild();
  return { el: lab.el, destroy: () => lab.destroy() };
}
