import { ARRAY_SEARCH_FNS, SORT_FNS } from '../../algos/registry';
import type { AlgoInfo } from '../../catalog';
import {
  ARRAY_SHAPES,
  SHAPE_LABELS,
  makeArray,
  makeSearchArray,
  pickTarget,
  type ArrayShape,
} from '../../core/inputs';
import { Timeline, record } from '../../core/timeline';
import { arrayDomain, initArrayState, type ArrayState, type ArrayStep } from '../../domains/array';
import { describeArray } from '../captions';
import {
  randomSeed,
  rangeField,
  selectField,
  shareButton,
  shuffleButton,
  textField,
} from '../controls';
import { h } from '../dom';
import { DEFAULT_SPEED } from '../player';
import { N_LIMITS, readArrayConfig, type ArrayConfig } from '../hash';
import { Lab, type Model } from '../lab';
import type { LegendItem } from '../legend';
import type { Counter, Frame } from '../panel';
import type { Env, Session } from '../session';
import { drawBars } from '../views/bars';

const SORT_LEGEND: LegendItem[] = [
  { shape: 'bar', color: '--c-bar', label: 'Waiting' },
  { shape: 'triangle', color: '--c-compare', label: 'Comparing' },
  { shape: 'diamond', color: '--c-swap', label: 'Swapped' },
  { shape: 'square', color: '--c-swap', label: 'Written' },
  { shape: 'circle', color: '--c-hold', label: 'Pivot / key / minimum' },
  { shape: 'hatch', color: '--c-done', label: 'In final place' },
];
const SEARCH_LEGEND: LegendItem[] = [
  { shape: 'bar', color: '--c-bar', label: 'Candidate' },
  { shape: 'triangle', color: '--c-compare', label: 'Probing' },
  { shape: 'star', color: '--c-found', label: 'Found' },
];

export function arrayModel(
  info: AlgoInfo,
  values: readonly number[],
  target: number,
): Model & { steps: readonly ArrayStep[]; timeline: Timeline<ArrayState, ArrayStep> } {
  const search = info.kind === 'search';
  const gen = search
    ? (ARRAY_SEARCH_FNS[info.id] as NonNullable<(typeof ARRAY_SEARCH_FNS)[string]>)(values, target)
    : (SORT_FNS[info.id] as NonNullable<(typeof SORT_FNS)[string]>)(values);
  const { steps } = record<ArrayStep, unknown>(gen);
  const timeline = new Timeline(
    arrayDomain,
    initArrayState(values, search ? target : 0),
    steps,
    128,
  );
  const maxValue = Math.max(1, ...values, search ? target : 0);
  const n = values.length;
  return {
    steps,
    timeline,
    length: steps.length,
    aspect: () => null,
    show(pos, surface): Frame {
      const st = timeline.seek(pos);
      const step = pos > 0 ? steps[pos - 1] : undefined;
      drawBars(surface, st, { maxValue, showTarget: search });
      const caption = describeArray(info.id, st, step, pos === steps.length && pos > 0);
      const counters: Counter[] = search
        ? [
            { label: 'Probes', value: st.comparisons, hint: 'Items compared with the target' },
            {
              label: 'Still possible',
              value:
                info.id === 'binary' && st.rangeLo >= 0
                  ? Math.max(0, st.rangeHi - st.rangeLo + 1)
                  : Math.max(0, n - st.comparisons),
              hint: 'Positions that could still hold the target',
            },
          ]
        : [
            { label: 'Comparisons', value: st.comparisons, hint: 'Times two values were compared' },
            { label: 'Swaps', value: st.swaps, hint: 'Times two values traded places' },
            {
              label: 'Writes',
              value: st.writes,
              hint: 'Times a value was copied into a slot (merge sort)',
            },
          ];
      const sorted =
        n <= 64
          ? Array.from(st.arr).join(', ')
          : `${n} values, ${Math.min(...st.arr)} to ${Math.max(...st.arr)}`;
      return {
        caption,
        counters,
        line: step ? step.line : -1,
        readout: n <= 64 ? `[ ${sorted} ]` : sorted,
        summary: `${info.name}. ${n} values. Step ${pos} of ${steps.length}. ${caption}`,
      };
    },
  };
}

export function createArraySession(
  info: AlgoInfo,
  params: Record<string, string>,
  env: Env,
): Session {
  const search = info.kind === 'search';
  const limits = search ? N_LIMITS.search : N_LIMITS.sort;
  const cfg: ArrayConfig = readArrayConfig(params, limits);
  if (info.id === 'binary') cfg.shape = 'sorted';

  let values: number[] = [];
  let target = 0;
  let lab: Lab;
  let targetField: { set(value: string): void } | null = null;

  const commit = (): void =>
    env.commit({
      n: cfg.n,
      seed: cfg.seed,
      shape: search ? undefined : cfg.shape,
      x: search ? target : undefined,
      spd: cfg.speed === DEFAULT_SPEED ? undefined : cfg.speed,
    });

  const rebuild = (): void => {
    if (search) {
      values = makeSearchArray(cfg.n, cfg.seed, info.id === 'binary');
      target = cfg.target ?? pickTarget(values, cfg.seed);
    } else {
      values = makeArray(cfg.n, cfg.seed, cfg.shape);
    }
    lab.setModel(arrayModel(info, values, target));
    commit();
  };

  const fields: HTMLElement[] = [
    rangeField({
      label: search ? 'List size' : 'Array size',
      min: limits.min,
      max: limits.max,
      value: cfg.n,
      onInput: (v) => {
        cfg.n = v;
        rebuild();
      },
    }).el,
  ];
  if (search) {
    const field = textField({
      label: 'Target',
      value: '',
      maxLength: 4,
      id: 'target-input',
      onInput: (raw) => {
        const digits = raw.replace(/\D/g, '');
        if (digits === '') return;
        cfg.target = Math.max(1, Math.min(9999, Number(digits)));
        rebuild();
      },
    });
    (field.el.querySelector('input') as HTMLInputElement).inputMode = 'numeric';
    targetField = field;
    fields.push(field.el);
  } else {
    fields.push(
      selectField<ArrayShape>({
        label: 'Input shape',
        options: ARRAY_SHAPES.map((s) => ({ value: s, label: SHAPE_LABELS[s] })),
        value: cfg.shape,
        onChange: (v) => {
          cfg.shape = v;
          rebuild();
        },
      }).el,
    );
  }
  const actions = h(
    'div',
    { class: 'toolbar-actions' },
    shuffleButton(() => {
      cfg.seed = randomSeed();
      cfg.target = undefined;
      rebuild();
      targetField?.set(String(target));
    }),
    shareButton(env.toast),
  );
  const toolbar = h(
    'div',
    { class: 'toolbar', role: 'group', 'aria-label': 'Input settings' },
    ...fields,
    actions,
  );

  lab = new Lab({
    info,
    speed: cfg.speed,
    legend: search ? SEARCH_LEGEND : SORT_LEGEND,
    toolbar,
    onSpeed: (v) => {
      cfg.speed = v;
      commit();
    },
  });
  rebuild();
  targetField?.set(String(target));
  return { el: lab.el, destroy: () => lab.destroy() };
}
