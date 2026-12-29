import { h } from '../app/dom';
import { s } from '../app/svg';
import type { WorkoutShape } from '../domain/workout-shape';

const svg = (width: number, height: number, className: string, ...children: SVGElement[]) => {
  const element = s('svg', { viewBox: `0 0 ${width} ${height}`, class: className });
  element.append(...children);
  return element;
};

/** Tekent de training. De omschrijving staat er in tekst naast, dus een schermlezer slaat de tekening over. */
export function drawShape(shape: WorkoutShape): HTMLElement {
  const host = h('div', { ariaHidden: 'true' });
  host.append(...parts(shape));
  if (shape.kind === 'blocks') host.className = `shape${shape.wide ? ' is-wide' : ''}${shape.heights.length > 9 ? ' is-dense' : ''}`;
  return host;
}

function parts(shape: WorkoutShape): (Node | string)[] {
  switch (shape.kind) {
    case 'blocks':
      return shape.heights.map((height, i) => {
        const block = h('b', {}, shape.labels[i] ?? '');
        block.style.height = `${Math.max(22, Math.round(height * 76))}px`;
        return block;
      });
    case 'line': {
      const line = svg(350, 50, 'shape-line',
        s('path', { d: 'M0 26C40 26 50 14 88 14S140 27 176 27 226 12 264 12 310 22 350 20V50H0Z', fill: '#cdebdf' }),
        s('path', { d: 'M0 26C40 26 50 14 88 14S140 27 176 27 226 12 264 12 310 22 350 20', fill: 'none', stroke: '#087d62', 'stroke-width': 6, 'vector-effect': 'non-scaling-stroke' }),
        ...shape.marks.map((x) => s('path', { d: `M${(x / shape.total) * 350} 38V50`, stroke: '#087d62', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' })));
      line.setAttribute('preserveAspectRatio', 'none');
      const end = h('span', {}, `${shape.total.toLocaleString('nl-NL')} ${shape.unit}`);
      // Een getal vlak voor het einde zou tegen de totale afstand aan staan.
      const labels = shape.marks.filter((x) => x < shape.total * 0.85).map((x) => {
        const label = h('span', {}, String(x));
        label.style.left = `${(x / shape.total) * 100}%`;
        return label;
      });
      return [line, h('div', { className: 'shape-marks' }, ...labels, end)];
    }
    case 'hops': {
      const count = Math.min(shape.count, 8), step = 168 / count;
      const arcs = Array.from({ length: count }, (_, i) => {
        const from = 6 + i * step, to = from + step, top = 74 - (34 + (48 * i) / Math.max(1, count - 1)) * 1.05;
        return `M${from} 74C${from + 4} ${top} ${to - 4} ${top} ${to} 74`;
      });
      return [svg(182, 84, 'shape-svg',
        s('path', { d: 'M2 78H180', stroke: '#17324a', 'stroke-width': 3, 'stroke-linecap': 'round' }),
        s('path', { d: arcs.join(''), fill: 'none', stroke: '#ffc24b', 'stroke-width': 6, 'stroke-linecap': 'round' }))];
    }
    case 'weights': {
      // Aan elke kant één schijf per oefening, van groot naar klein.
      const count = Math.min(shape.count, 7), width = Math.min(11, 56 / count - 2);
      const discs = Array.from({ length: count }, (_, i) => {
        const height = 72 - i * Math.min(9, 44 / count), x = 22 + i * (width + 2);
        return [91 - x - width, 91 + x].map((left) => s('rect', { x: left, y: 42 - height / 2, width, height, rx: 3.5, fill: '#ffc24b' }));
      }).flat();
      return [svg(182, 84, 'shape-svg', s('path', { d: 'M3 42H179', stroke: '#17324a', 'stroke-width': 5, 'stroke-linecap': 'round' }), ...discs)];
    }
  }
}
