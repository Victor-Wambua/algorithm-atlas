import { gridAlgorithm } from '../../algos/registry';
import {
  MAX_COLS,
  MAX_COST,
  MIN_COLS,
  applyTerrain,
  cloneGrid,
  generateMaze,
  gridGraph,
  idx,
  type GridSpec,
} from '../../algos/graph/grid';
import type { AlgoInfo } from '../../catalog';
import { Timeline, record } from '../../core/timeline';
import { graphDomain, initGraphState, type GraphState, type GraphStep } from '../../domains/graph';
import { describeGraph } from '../captions';
import { button, randomSeed, rangeField, shareButton } from '../controls';
import { h } from '../dom';
import { buildGridSpec, gridParams } from '../gridConfig';
import { readGridConfig, type GridConfig } from '../hash';
import { Lab, type Model } from '../lab';
import type { LegendItem } from '../legend';
import type { Counter, Frame } from '../panel';
import { DEFAULT_SPEED } from '../player';
import type { Env, Session } from '../session';
import { cellAt, drawGrid, type GridLayout } from '../views/gridView';

type Brush = 'wall' | 'erase' | 'hill';

const LEGEND: LegendItem[] = [
  { shape: 'circle', color: '--accent', label: 'Start' },
  { shape: 'star', color: '--c-found', label: 'Goal' },
  { shape: 'wall', color: '--c-wall', label: 'Wall' },
  { shape: 'hill', color: '--c-terrain', label: 'Costly ground (×2 to ×9)' },
  { shape: 'ring', color: '--c-frontier', label: 'Frontier' },
  { shape: 'dot', color: '--c-visited', label: 'Visited' },
  { shape: 'path', color: '--c-path', label: 'Route' },
];

interface GridModel extends Model {
  timeline: Timeline<GraphState, GraphStep>;
}

function gridModel(
  info: AlgoInfo,
  spec: GridSpec,
  cursor: () => number,
  onLayout: (l: GridLayout) => void,
): GridModel {
  const graph = gridGraph(spec);
  const fn = gridAlgorithm(info.id, spec);
  const { steps } = record(fn(graph, spec.start, spec.end));
  const timeline = new Timeline(graphDomain, initGraphState(graph.size), steps, 64);
  const weighted = info.id === 'dijkstra' || info.id === 'astar';
  return {
    timeline,
    length: steps.length,
    aspect: () => spec.cols / spec.rows,
    show(pos, surface): Frame {
      const st = timeline.seek(pos);
      const step = pos > 0 ? steps[pos - 1] : undefined;
      onLayout(drawGrid(surface, spec, st, { cursor: cursor(), showDist: true }));
      const caption = describeGraph({ algo: info.id, cols: spec.cols }, st, step);
      const counters: Counter[] = [
        { label: 'Visited', value: st.visited, hint: 'Cells fully explored' },
        { label: 'Frontier', value: st.frontier, hint: 'Cells discovered but not yet explored' },
        {
          label: 'Route length',
          value: st.path.length ? `${st.path.length} cells` : st.noPath ? 'none' : '–',
          hint: 'Cells on the final route, start and goal included',
        },
        {
          label: 'Route cost',
          value: st.path.length ? st.pathCost : '–',
          hint: 'Sum of the cost of each cell stepped onto',
        },
      ];
      if (weighted) {
        counters.splice(2, 0, {
          label: 'Cheaper routes',
          value: st.relaxations,
          hint: 'Times a better way into an already-seen cell was found',
        });
      }
      return {
        caption,
        counters,
        line: step ? step.line : -1,
        summary:
          `${info.name} on a ${spec.cols} by ${spec.rows} map. Step ${pos} of ${steps.length}. ${caption} ` +
          'Map editor: arrow keys move the cursor, Enter paints, S sets the start, G sets the goal.',
      };
    },
  };
}

export function createGridSession(
  info: AlgoInfo,
  params: Record<string, string>,
  env: Env,
): Session {
  const cfg: GridConfig = readGridConfig(params);
  let spec = buildGridSpec(cfg);
  let brush: Brush = 'wall';
  let weight = 5;
  let cursor = -1;
  let layout: GridLayout | null = null;
  let lab: Lab;
  let rebuildQueued = 0;
  /** True once the user has drawn on the map or moved a marker: the URL then carries the full map. */
  let handEdited = cfg.g !== undefined || cfg.start !== undefined || cfg.end !== undefined;

  const commitEdited = (): void =>
    env.commit({ ...gridParams(spec), spd: cfg.speed === DEFAULT_SPEED ? undefined : cfg.speed });

  /** Hash for a freshly generated (not hand-edited) map stays short: just the seeds. */
  const commitGenerated = (): void =>
    env.commit({
      n: spec.cols,
      m: cfg.maze,
      t: cfg.terrain,
      spd: cfg.speed === DEFAULT_SPEED ? undefined : cfg.speed,
    });

  const rebuild = (): void => {
    lab.setModel(
      gridModel(
        info,
        spec,
        () => cursor,
        (l) => (layout = l),
      ),
    );
  };
  const queueRebuild = (): void => {
    if (rebuildQueued) return;
    rebuildQueued = requestAnimationFrame(() => {
      rebuildQueued = 0;
      rebuild();
      commit();
    });
  };

  // ---- toolbar -------------------------------------------------------------------------
  const brushRadios = new Map<Brush, HTMLInputElement>();
  const brushGroup = h('fieldset', { class: 'brushes' }, h('legend', {}, 'Brush'));
  const addBrush = (value: Brush, label: string): void => {
    const id = `brush-${value}`;
    const input = h('input', { type: 'radio', name: 'brush', id, value, checked: value === brush });
    input.addEventListener('change', () => {
      brush = value;
    });
    brushRadios.set(value, input);
    brushGroup.append(h('label', { class: 'chip', for: id }, input, h('span', {}, label)));
  };
  addBrush('wall', 'Wall');
  addBrush('hill', 'Costly ground');
  addBrush('erase', 'Erase');
  const weightSelect = h(
    'select',
    { class: 'select select-sm', id: 'hill-weight', 'aria-label': 'Cost of costly ground' },
    ...Array.from({ length: MAX_COST - 1 }, (_, k) =>
      h('option', { value: k + 2, selected: k + 2 === weight }, `×${k + 2}`),
    ),
  );
  weightSelect.addEventListener('change', () => {
    weight = Number(weightSelect.value);
    selectBrush('hill');
  });
  brushGroup.append(weightSelect);
  const selectBrush = (b: Brush): void => {
    brush = b;
    const r = brushRadios.get(b);
    if (r) r.checked = true;
  };

  const commit = (): void => (handEdited ? commitEdited() : commitGenerated());

  const adopt = (next: GridSpec, edited: boolean): void => {
    spec = next;
    handEdited = edited;
    cursor = -1;
    rebuild();
    commit();
  };

  const size = rangeField({
    label: 'Map width',
    min: MIN_COLS,
    max: MAX_COLS,
    value: spec.cols,
    onInput: (v) => {
      cfg.cols = v;
      cfg.maze = cfg.terrain = cfg.g = cfg.start = cfg.end = undefined;
      adopt(buildGridSpec(cfg), false);
    },
  });

  const actions = h(
    'div',
    { class: 'toolbar-actions' },
    button(
      'Maze',
      () => {
        cfg.maze = randomSeed();
        cfg.terrain = cfg.g = cfg.start = cfg.end = undefined;
        adopt(generateMaze(spec.cols, cfg.maze), false);
      },
      { title: 'Generate a random maze' },
    ),
    button(
      'Hills',
      () => {
        const seed = randomSeed();
        if (handEdited) {
          adopt(applyTerrain(spec, seed), true);
        } else {
          cfg.terrain = seed;
          adopt(buildGridSpec(cfg), false);
        }
      },
      { title: 'Lay random costly ground over the map' },
    ),
    button(
      'Clear',
      () => {
        const open = cloneGrid(spec);
        open.cost.fill(1);
        cfg.maze = cfg.terrain = undefined;
        adopt(open, true);
      },
      { title: 'Remove every wall and hill' },
    ),
    shareButton(env.toast),
  );

  const hint = h(
    'p',
    { class: 'hint', id: 'grid-hint' },
    'Draw on the map: drag to paint, Shift-drag to erase, drag the start and goal markers. With the keyboard: focus the map, then arrows move, Enter paints, S sets the start, G the goal.',
  );
  const toolbar = h(
    'div',
    { class: 'toolbar toolbar-grid', role: 'group', 'aria-label': 'Map tools' },
    brushGroup,
    size.el,
    actions,
    hint,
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

  // ---- pointer + keyboard editing ------------------------------------------------------
  const canvas = lab.stage.canvas;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-roledescription', 'map editor');
  canvas.setAttribute('aria-describedby', 'grid-hint');
  canvas.tabIndex = 0;
  canvas.dataset['editor'] = 'grid';

  const setCost = (cell: number, value: number): boolean => {
    if (cell === spec.start || cell === spec.end || spec.cost[cell] === value) return false;
    spec.cost[cell] = value;
    return true;
  };
  const paint = (cell: number, mode: Brush): boolean =>
    setCost(cell, mode === 'wall' ? 0 : mode === 'erase' ? 1 : weight);
  const moveMarker = (kind: 'start' | 'end', cell: number): boolean => {
    const other = kind === 'start' ? spec.end : spec.start;
    if (cell < 0 || cell === other || spec[kind] === cell) return false;
    if (spec.cost[cell] === 0) spec.cost[cell] = 1;
    spec[kind] = cell;
    return true;
  };
  const edited = (): void => {
    cfg.maze = cfg.terrain = undefined;
    handEdited = true;
    queueRebuild();
  };

  let drag: 'start' | 'end' | 'paint' | null = null;
  let dragMode: Brush = 'wall';
  let lastCell = -1;
  const applyDrag = (cell: number): void => {
    if (cell < 0 || cell === lastCell) return;
    lastCell = cell;
    const changed =
      drag === 'paint' ? paint(cell, dragMode) : moveMarker(drag as 'start' | 'end', cell);
    if (changed) edited();
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !layout) return;
    const { x, y } = lab.stage.pointer(e);
    const cell = cellAt(layout, spec, x, y);
    if (cell < 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = cell === spec.start ? 'start' : cell === spec.end ? 'end' : 'paint';
    dragMode = e.shiftKey ? 'erase' : brush;
    lastCell = -1;
    applyDrag(cell);
    canvas.focus({ preventScroll: true });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || !layout) return;
    const { x, y } = lab.stage.pointer(e);
    applyDrag(cellAt(layout, spec, x, y));
  });
  const endDrag = (): void => {
    if (!drag) return;
    drag = null;
    if (rebuildQueued) {
      cancelAnimationFrame(rebuildQueued);
      rebuildQueued = 0;
      rebuild();
    }
    commit();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('focus', () => {
    if (cursor < 0) cursor = spec.start;
    lab.render();
  });
  canvas.addEventListener('blur', () => {
    cursor = -1;
    lab.render();
  });
  canvas.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const at = cursor < 0 ? spec.start : cursor;
    const x = at % spec.cols;
    const y = Math.floor(at / spec.cols);
    let next = at;
    let handled = true;
    switch (e.key) {
      case 'ArrowLeft':
        next = idx(spec, Math.max(0, x - 1), y);
        break;
      case 'ArrowRight':
        next = idx(spec, Math.min(spec.cols - 1, x + 1), y);
        break;
      case 'ArrowUp':
        next = idx(spec, x, Math.max(0, y - 1));
        break;
      case 'ArrowDown':
        next = idx(spec, x, Math.min(spec.rows - 1, y + 1));
        break;
      case 'Enter': {
        // Toggle: painting a cell that already has this brush's result clears it.
        const target = brush === 'wall' ? 0 : brush === 'erase' ? 1 : weight;
        if (spec.cost[at] === target && brush !== 'erase') {
          if (setCost(at, 1)) edited();
        } else if (paint(at, brush)) edited();
        break;
      }
      case 's':
      case 'S':
        if (moveMarker('start', at)) edited();
        break;
      case 'g':
      case 'G':
        if (moveMarker('end', at)) edited();
        break;
      case 'w':
      case 'W':
        selectBrush('wall');
        break;
      case 'e':
      case 'E':
        selectBrush('erase');
        break;
      case 'Escape':
        canvas.blur();
        break;
      default:
        if (/^[2-9]$/.test(e.key)) {
          weight = Number(e.key);
          weightSelect.value = e.key;
          selectBrush('hill');
        } else {
          handled = false;
        }
    }
    if (!handled) return;
    e.preventDefault();
    if (next !== at || cursor < 0) {
      cursor = next;
      if (e.shiftKey && next !== at && paint(next, brush)) edited();
      lab.render();
    }
  });

  rebuild();
  commit();
  return {
    el: lab.el,
    destroy: () => {
      cancelAnimationFrame(rebuildQueued);
      lab.destroy();
    },
  };
}
