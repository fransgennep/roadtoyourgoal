import { h } from '../app/dom';
import { onWidth, s } from '../app/svg';
import { correctionHistory, feedbackCorrection, paceLine, type QualityWorkout } from '../domain/pace';
import { parseStructure } from '../domain/garmin/blocks';
import { formatTime } from '../domain/time';
import type { Feedback, Profile, QualityType } from '../domain/types';
import { formatDate } from './format';
import { RATINGS } from './ratings';

const LEFT = 40, RIGHT = 12, TOP = 14, BOTTOM = 24;
const lasting = (seconds: number) => (seconds < 120 ? `${seconds} sec` : `${Math.round(seconds / 60)} min`);
const shift = (seconds: number) => (seconds ? `${Math.abs(seconds)} sec/km ${seconds < 0 ? 'sneller' : 'rustiger'}` : 'gelijk aan het schema');
export const NAMES: Record<QualityType, string> = { interval: 'Interval', tempo: 'Tempoloop' };

/** Tempo tegenover de duur van één snel deel: volgens het schema en na de eigen beoordelingen. */
export function paceLineChart(profile: Profile, week: number, feedback: readonly Feedback[], workouts: QualityWorkout[]): Node {
  const line = paceLine(profile, week, feedback);
  const at = (seconds: number, key: 'schema' | 'own' | 'goal') => {
    const next = Math.max(1, line.findIndex((p) => p.seconds >= seconds)), a = line[next - 1]!, b = line[next]!;
    return a[key] + ((b[key] - a[key]) * Math.log(seconds / a.seconds)) / Math.log(b.seconds / a.seconds);
  };
  const first = line[0]!.seconds, last = line.at(-1)!.seconds;
  const paces = line.flatMap((p) => [p.schema, p.own, p.goal]);
  const fast = Math.floor((Math.min(...paces) - 3) / 15) * 15, slow = Math.ceil((Math.max(...paces) + 3) / 15) * 15;
  const changed = line.some((p) => p.own !== p.schema);
  // Alleen zinvol zolang het doel nog sneller is dan het eigen niveau.
  const reach = line.some((p) => p.schema - p.goal > 1);
  const dots = workouts.flatMap((w) => {
    const plan = parseStructure(w.title);
    if (!w.target || !plan) return [];
    const pace = (w.target.fast + w.target.slow) / 2;
    return [{ title: w.title, pace, seconds: Math.max(first, Math.min(last, plan.seconds ?? (plan.metres! / 1000) * pace)) }];
  });

  const readout = h('p', { className: 'readout' }, 'Raak de lijn aan voor je tempo');
  readout.setAttribute('aria-live', 'polite');
  const host = h('div', { className: 'charts' });
  let cursor = 240;
  onWidth(host, (width) => {
    const height = 220;
    const x = (seconds: number) => LEFT + (Math.log(seconds / first) / Math.log(last / first)) * (width - LEFT - RIGHT);
    const y = (pace: number) => TOP + ((pace - fast) / (slow - fast)) * (height - TOP - BOTTOM);
    const svg = s('svg', { width, height, class: 'chart pace-line', role: 'img', tabindex: 0, 'aria-label': 'Jouw tempo bij een kort of lang snel deel. Gebruik de pijltjestoetsen om waarden te lezen.' });
    const step = slow - fast > 120 ? 60 : 30;
    for (let pace = Math.ceil(fast / step) * step; pace <= slow; pace += step) {
      svg.append(s('line', { x1: LEFT, x2: width - RIGHT, y1: y(pace), y2: y(pace), class: 'grid' }), s('text', { x: LEFT - 6, y: y(pace) + 4, class: 'tick', 'text-anchor': 'end' }, formatTime(pace)));
    }
    for (const seconds of [30, 60, 120, 240, 480, 900, 3600]) svg.append(s('text', { x: x(seconds), y: height - 6, class: 'tick', 'text-anchor': seconds === last ? 'end' : 'middle' }, seconds === 30 ? '30 s' : `${seconds / 60}${seconds === 3600 ? ' min' : ''}`));
    const path = (key: 'schema' | 'own' | 'goal') => line.map((p, i) => `${i ? 'L' : 'M'}${x(p.seconds).toFixed(1)} ${y(p[key]).toFixed(1)}`).join('');
    const marker = s('circle', { r: 5, class: 'cursor-dot', visibility: 'hidden' });
    if (reach) svg.append(s('path', { d: path('goal'), class: 'line goal-line' }));
    if (changed) svg.append(s('path', { d: path('schema'), class: 'line schema' }));
    svg.append(s('path', { d: path('own'), class: 'line own' }));
    for (const dot of dots) svg.append(s('circle', { cx: x(dot.seconds), cy: y(dot.pace), r: 6, class: 'planned' }));
    svg.append(marker);

    const point = (seconds: number) => {
      cursor = Math.max(first, Math.min(last, seconds));
      const own = at(cursor, 'own'), schema = at(cursor, 'schema'), metres = Math.round((cursor / own) * 10) * 100;
      const distance = metres >= 1000 ? `${(metres / 1000).toLocaleString('nl-NL')} km` : `${metres} m`;
      readout.textContent = `${lasting(Math.round(cursor / (cursor < 120 ? 5 : 60)) * (cursor < 120 ? 5 : 60))} (± ${distance}): ${formatTime(own)}/km${Math.round(own - schema) ? `, schema ${formatTime(schema)}` : ''}${reach ? `, voor je doel ${formatTime(at(cursor, 'goal'))}` : ''}`;
      marker.setAttribute('cx', String(x(cursor)));
      marker.setAttribute('cy', String(y(own)));
      marker.removeAttribute('visibility');
    };
    const follow = (event: PointerEvent) => point(first * (last / first) ** ((event.clientX - svg.getBoundingClientRect().left - LEFT) / (width - LEFT - RIGHT)));
    svg.addEventListener('pointermove', follow as EventListener);
    svg.addEventListener('pointerdown', follow as EventListener);
    svg.addEventListener('keydown', ((event: KeyboardEvent) => {
      const move = { ArrowLeft: 1 / 1.15, ArrowRight: 1.15 }[event.key];
      if (!move) return;
      event.preventDefault();
      point(cursor * move);
    }) as EventListener);
    host.replaceChildren(svg as unknown as Node);
  });
  const key = (className: string, text: string) => h('span', {}, h('i', { className }), text);
  return h('div', {}, readout, host,
    h('p', { className: 'axis-note' }, 'Duur van één snel deel. Hoger is sneller.'),
    h('div', { className: 'chart-legend' }, key('own', 'jouw tempo'), changed && key('schema', 'volgens het schema'), reach && key('goal-key', 'nodig voor je doel'), !!dots.length && key('planned', `deze week: ${dots.map((d) => d.title).join(' en ')}`)));
}

/** Hoe elke beoordeling de lijn heeft verschoven. */
export function correctionChart(feedback: readonly Feedback[], type: QualityType): Node {
  const history = correctionHistory(feedback, type).slice(-12), now = feedbackCorrection(feedback, type).seconds;
  if (!history.length) return h('p', { className: 'muted' }, `${NAMES[type]}: nog geen beoordelingen. Na je eerste training zie je hier wat je beoordeling doet.`);
  const readout = h('p', { className: 'readout' }, `Nu ${shift(now)}`), host = h('div', { className: 'charts' });
  readout.setAttribute('aria-live', 'polite');
  onWidth(host, (width) => {
    const height = 120, x = (i: number) => LEFT + 14 + (i / Math.max(1, Math.max(5, history.length) - 1)) * (width - LEFT - RIGHT - 28);
    const y = (seconds: number) => 12 + ((seconds + 5) / 15) * (height - 24);
    const svg = s('svg', { width, height, class: 'chart', role: 'img', 'aria-label': `${NAMES[type]}: aanpassing na elke beoordeling. Nu ${shift(now)}.` });
    for (const seconds of [-5, 0, 5, 10]) svg.append(s('line', { x1: LEFT, x2: width - RIGHT, y1: y(seconds), y2: y(seconds), class: seconds ? 'grid' : 'grid zero' }), s('text', { x: LEFT - 6, y: y(seconds) + 4, class: 'tick', 'text-anchor': 'end' }, seconds > 0 ? `+${seconds}` : String(seconds).replace('-', '−')));
    svg.append(s('path', { d: history.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.seconds).toFixed(1)}`).join(''), class: 'line link' }));
    history.forEach((p, i) => {
      const hit = s('circle', { cx: x(i), cy: y(p.seconds), r: 16, class: 'hit' });
      const read = () => { readout.textContent = `${formatDate(p.savedAt.slice(0, 10))}: ${RATINGS[p.rating]}, daarna ${shift(p.seconds)}`; };
      hit.addEventListener('pointerenter', read);
      hit.addEventListener('pointerdown', read);
      svg.append(s('circle', { cx: x(i), cy: y(p.seconds), r: 9, class: `rating ${p.rating}` }), s('text', { x: x(i), y: y(p.seconds) + 4, class: 'mark', 'text-anchor': 'middle' }, { green: '✓', orange: '~', red: '✕' }[p.rating]), hit);
    });
    host.replaceChildren(svg as unknown as Node);
  });
  return h('div', {}, h('div', { className: 'section-head' }, h('h4', {}, NAMES[type]), readout), host);
}
