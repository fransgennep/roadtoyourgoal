import type { Block } from '../../domain/garmin/blocks';
import { smoothSpeed, type Sample } from '../../domain/garmin/series';
import type { PaceRange } from '../../domain/pace';
import { formatTime } from '../../domain/time';
import { h } from '../../app/dom';

const NS = 'http://www.w3.org/2000/svg';
function s(tag: string, attributes: Record<string, string | number>, text = ''): SVGElement {
  const element = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  element.textContent = text;
  return element;
}

const LEFT = 44, RIGHT = 8, TOP = 20, BOTTOM = 22, HEIGHT = 170;

interface Series {
  title: string;
  className: string;
  /** Hoger in de grafiek is altijd harder werken: sneller of een hogere hartslag. */
  values: (number | null)[];
  format: (value: number) => string;
  range: [bottom: number, top: number];
  band?: [number, number] | null;
}

/** Tempo en hartslag onder elkaar, met één gezamenlijke aanwijzer en de herkende snelle delen gemarkeerd. */
export function activityCharts(samples: Sample[], blocks: Block[], target: PaceRange | null): Node {
  const end = samples.at(-1)?.t ?? 0;
  const paces = smoothSpeed(samples, 15).map((v) => (v !== null && v > 1.2 ? 1000 / v : null));
  const series: Series[] = [];
  const known = paces.filter((p) => p !== null).sort((a, b) => a - b);
  if (known.length > 30) {
    const at = (f: number) => known[Math.floor(f * (known.length - 1))]!;
    const fastest = Math.floor((Math.min(at(0.02), target?.fast ?? Infinity) - 10) / 15) * 15, slowest = Math.ceil((Math.min(at(0.95), at(0.5) + 150) + 15) / 15) * 15;
    series.push({ title: 'Tempo', className: 'pace', values: paces, format: formatTime, range: [slowest, Math.min(fastest, slowest - 60)], band: target && [target.slow, target.fast] });
  }
  const hr = samples.map((x) => x.hr), beats = hr.filter((x) => x !== null);
  if (beats.length > 30) series.push({ title: 'Hartslag', className: 'heart', values: hr, format: (v) => String(Math.round(v)), range: [Math.floor((Math.min(...beats) - 5) / 10) * 10, Math.ceil((Math.max(...beats) + 5) / 10) * 10] });
  if (!series.length) return h('p', { className: 'muted' }, 'Er zijn geen meetpunten voor een grafiek.');

  const readout = h('p', { className: 'readout' });
  readout.setAttribute('aria-live', 'polite');
  const host = h('div', { className: 'charts' });
  const root = h('section', {}, h('div', { className: 'section-head' }, h('h4', {}, 'Verloop'), readout), host);
  let width = 0, cursor = -1;
  const lines: SVGElement[] = [];
  const x = (t: number) => LEFT + (t / end) * (width - LEFT - RIGHT);

  const point = (index: number) => {
    cursor = Math.max(0, Math.min(samples.length - 1, index));
    const sample = samples[cursor]!, block = blocks.findIndex((b) => sample.t >= b.start && sample.t < b.end);
    readout.textContent = [formatTime(sample.t), paces[cursor] && `${formatTime(paces[cursor]!)}/km`, sample.hr && `${Math.round(sample.hr)} bpm`, block >= 0 && blocks.length > 1 && `deel ${block + 1}`].filter(Boolean).join(' · ');
    for (const line of lines) for (const name of ['x1', 'x2']) line.setAttribute(name, String(x(sample.t)));
    for (const line of lines) line.removeAttribute('visibility');
  };
  const indexAt = (t: number) => {
    let low = 0, high = samples.length - 1;
    while (low < high) { const mid = (low + high) >> 1; if (samples[mid]!.t < t) low = mid + 1; else high = mid; }
    return low;
  };

  const draw = () => {
    lines.length = 0;
    host.replaceChildren(...series.map((one) => {
      const [bottom, top] = one.range;
      const y = (v: number) => TOP + (1 - Math.max(0, Math.min(1, (v - bottom) / (top - bottom)))) * (HEIGHT - TOP - BOTTOM);
      const svg = s('svg', { width, height: HEIGHT, class: `chart ${one.className}`, role: 'img', tabindex: 0, 'aria-label': `${one.title} tijdens de training. Gebruik de pijltjestoetsen om waarden te lezen.` });
      svg.append(s('text', { x: 0, y: 11, class: 'chart-title' }, `${one.title}${one.className === 'pace' ? ' (min/km)' : ' (bpm)'}`));
      blocks.forEach((b, i) => {
        svg.append(s('rect', { x: x(b.start), y: TOP, width: Math.max(1, x(b.end) - x(b.start)), height: HEIGHT - TOP - BOTTOM, class: 'block' }));
        if (blocks.length > 1 && x(b.end) - x(b.start) > 12 && one === series[0]) svg.append(s('text', { x: (x(b.start) + x(b.end)) / 2, y: TOP - 4, class: 'tick', 'text-anchor': 'middle' }, String(i + 1)));
      });
      for (const f of [0, 0.5, 1]) {
        const value = bottom + f * (top - bottom);
        svg.append(s('line', { x1: LEFT, x2: width - RIGHT, y1: y(value), y2: y(value), class: 'grid' }), s('text', { x: LEFT - 6, y: y(value) + 4, class: 'tick', 'text-anchor': 'end' }, one.format(value)));
      }
      if (one.band) svg.append(s('rect', { x: LEFT, y: y(one.band[1]), width: width - LEFT - RIGHT, height: Math.max(2, y(one.band[0]) - y(one.band[1])), class: 'target' }));
      const step = [300, 600, 900, 1800, 3600].find((n) => end / n <= 5) ?? 7200;
      for (let t = 0; t <= end; t += step) svg.append(s('text', { x: x(t), y: HEIGHT - 6, class: 'tick', 'text-anchor': t ? 'middle' : 'start' }, `${t / 60}${t ? '' : ' min'}`));
      let path = '', previous = -Infinity;
      samples.forEach((sample, i) => {
        const value = one.values[i];
        if (value === null || value === undefined) return;
        path += `${sample.t - previous > 20 ? 'M' : 'L'}${x(sample.t).toFixed(1)} ${y(value).toFixed(1)}`;
        previous = sample.t;
      });
      const line = s('line', { y1: TOP, y2: HEIGHT - BOTTOM, class: 'cursor', visibility: 'hidden' });
      lines.push(line);
      svg.append(s('path', { d: path, class: 'line' }), line);
      const follow = (event: PointerEvent) => point(indexAt(((event.clientX - svg.getBoundingClientRect().left - LEFT) / (width - LEFT - RIGHT)) * end));
      svg.addEventListener('pointermove', follow as EventListener);
      svg.addEventListener('pointerdown', follow as EventListener);
      svg.addEventListener('keydown', ((event: KeyboardEvent) => {
        const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!move) return;
        event.preventDefault();
        point(cursor + move * Math.max(1, Math.round(samples.length / 60)));
      }) as EventListener);
      return svg as unknown as Node;
    }));
    if (cursor >= 0) point(cursor);
    else readout.textContent = 'Raak de grafiek aan voor details';
  };
  new ResizeObserver(([entry]) => {
    const next = Math.floor(entry!.contentRect.width);
    if (next > 100 && next !== width) { width = next; draw(); }
  }).observe(host);
  return root;
}
