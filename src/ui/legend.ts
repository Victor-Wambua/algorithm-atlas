import { h } from './dom';

export type LegendShape =
  | 'triangle'
  | 'diamond'
  | 'square'
  | 'circle'
  | 'star'
  | 'bar'
  | 'hatch'
  | 'ring'
  | 'dot'
  | 'wall'
  | 'hill'
  | 'path';

export interface LegendItem {
  shape: LegendShape;
  /** CSS custom property that holds the colour, e.g. `--c-compare`. */
  color: string;
  label: string;
}

const NS = 'http://www.w3.org/2000/svg';

let uid = 0;

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

function swatch(item: LegendItem): SVGSVGElement {
  const color = `var(${item.color})`;
  const ink = 'var(--ink)';
  const svg = svgEl('svg', {
    viewBox: '0 0 20 20',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
  });
  const common = { fill: color, stroke: ink, 'stroke-width': '1.25', 'stroke-linejoin': 'round' };
  switch (item.shape) {
    case 'triangle':
      svg.append(svgEl('path', { d: 'M4 4h12l-6 12z', ...common }));
      break;
    case 'diamond':
      svg.append(svgEl('path', { d: 'M10 2l8 8-8 8-8-8z', ...common }));
      break;
    case 'square':
      svg.append(svgEl('rect', { x: '4', y: '4', width: '12', height: '12', ...common }));
      break;
    case 'circle':
      svg.append(svgEl('circle', { cx: '10', cy: '10', r: '6', ...common }));
      break;
    case 'star':
      svg.append(
        svgEl('path', {
          d: 'M10 1.5l2.4 5.6 6 .5-4.6 4 1.4 5.9L10 14.4l-5.2 3.1 1.4-5.9-4.6-4 6-.5z',
          ...common,
        }),
      );
      break;
    case 'bar':
      svg.append(svgEl('rect', { x: '5', y: '4', width: '10', height: '14', fill: color }));
      break;
    case 'hatch': {
      const id = `hatch-${uid++}`;
      const pat = svgEl('pattern', {
        id,
        width: '5',
        height: '5',
        patternUnits: 'userSpaceOnUse',
        patternTransform: 'rotate(45)',
      });
      pat.append(
        svgEl('line', {
          x1: '0',
          y1: '0',
          x2: '0',
          y2: '5',
          stroke: ink,
          'stroke-width': '1.6',
          opacity: '0.6',
        }),
      );
      svg.append(pat, svgEl('rect', { x: '5', y: '4', width: '10', height: '14', fill: color }));
      svg.append(svgEl('rect', { x: '5', y: '4', width: '10', height: '14', fill: `url(#${id})` }));
      break;
    }
    case 'ring':
      svg.append(
        svgEl('rect', {
          x: '4',
          y: '4',
          width: '12',
          height: '12',
          fill: color,
          'fill-opacity': '0.3',
          stroke: color,
          'stroke-width': '2',
          'stroke-dasharray': '3 2',
        }),
      );
      break;
    case 'dot':
      svg.append(svgEl('rect', { x: '3', y: '3', width: '14', height: '14', fill: color }));
      svg.append(svgEl('circle', { cx: '10', cy: '10', r: '1.8', fill: ink, opacity: '0.6' }));
      break;
    case 'wall': {
      const id = `wall-${uid++}`;
      const pat = svgEl('pattern', {
        id,
        width: '5',
        height: '5',
        patternUnits: 'userSpaceOnUse',
        patternTransform: 'rotate(45)',
      });
      pat.append(
        svgEl('line', {
          x1: '0',
          y1: '0',
          x2: '0',
          y2: '5',
          stroke: 'var(--ink)',
          'stroke-width': '1.6',
          opacity: '0.45',
        }),
      );
      svg.append(pat, svgEl('rect', { x: '3', y: '3', width: '14', height: '14', fill: color }));
      svg.append(svgEl('rect', { x: '3', y: '3', width: '14', height: '14', fill: `url(#${id})` }));
      break;
    }
    case 'hill':
      svg.append(
        svgEl('rect', {
          x: '3',
          y: '3',
          width: '14',
          height: '14',
          fill: color,
          'fill-opacity': '0.6',
        }),
      );
      svg.append(
        svgEl('rect', {
          x: '6',
          y: '6',
          width: '8',
          height: '8',
          fill: 'none',
          stroke: color,
          'stroke-width': '1.2',
        }),
      );
      break;
    case 'path':
      svg.append(
        svgEl('path', {
          d: 'M2 14l5-6 5 4 6-8',
          fill: 'none',
          stroke: ink,
          'stroke-width': '5',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      );
      svg.append(
        svgEl('path', {
          d: 'M2 14l5-6 5 4 6-8',
          fill: 'none',
          stroke: color,
          'stroke-width': '2.5',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      );
      break;
  }
  return svg;
}

export function renderLegend(items: readonly LegendItem[]): HTMLUListElement {
  const list = h('ul', { class: 'legend', 'aria-label': 'Legend' });
  for (const item of items) {
    list.append(h('li', {}, swatch(item), h('span', {}, item.label)));
  }
  return list;
}
