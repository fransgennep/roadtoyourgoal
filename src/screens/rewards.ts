import { errorText, toast } from '../app/dialog';
import { h } from '../app/dom';
import { simpleForm } from '../app/form';
import type { Session } from '../app/session';
import { saveRewardSettings } from '../data/actions';
import { getRewardSettings, getTally } from '../data/read';
import { CATEGORIES } from '../domain/categories';
import { levelFor } from '../domain/rewards';

export function rewardsScreen({ store }: Session, back: () => void): Node {
  const settings = getRewardSettings(store.document), score = getTally(store.document);
  const { number, level, next } = levelFor(score.xp, settings.levels);
  const share = next ? (score.xp - level.xp) / (next.xp - level.xp) : 1;
  const bar = h('span', {});
  bar.style.width = `${share * 100}%`;
  const progress = h('div', { className: 'xp-bar', role: 'progressbar', ariaLabel: 'Voortgang naar het volgende level', ariaValueNow: String(Math.round(share * 100)) }, bar);
  const tile = (value: number, label: string) => h('div', { className: 'tile' }, h('strong', {}, String(value)), h('small', {}, label));

  return h('div', {},
    h('button', { type: 'button', className: 'back', onclick: back }, '‹ Terug naar mijn week'),
    h('section', { className: 'card level-card' },
      h('div', { className: 'level-icon' }, level.icon),
      h('div', {}, h('span', { className: 'eyebrow' }, `Level ${number}`), h('h2', {}, level.name), h('p', { className: 'muted' }, next ? `Nog ${next.xp - score.xp} XP tot ${next.icon} ${next.name}` : 'Je hebt het hoogste level bereikt!')),
      progress,
      h('div', { className: 'tiles' }, tile(score.xp, 'XP'), tile(score.done, `van ${score.total} trainingen`), tile(score.completedWeeks, 'volle weken'))),
    h('section', { className: 'card' }, h('h2', {}, '🏆 Alle levels'),
      h('ol', { className: 'levels' }, ...settings.levels.map((l, i) => h('li', { className: i + 1 === number ? 'current' : i + 1 < number ? 'reached' : '' },
        h('span', {}, l.icon), h('strong', {}, l.name), h('small', {}, i + 1 < number ? '✓ Behaald' : i + 1 === number ? 'Jouw level' : `${l.xp} XP`))))),
    pointsSection(store));
}

function pointsSection(store: Session['store']): Node {
  const settings = getRewardSettings(store.document);
  const input = (name: string, value: number, min: number) => h('input', { type: 'number', name, min: String(min), max: '1000', step: '1', value: String(value) });
  const row = (label: string, control: Node) => h('label', { className: 'day-choice' }, label, control);
  const types = CATEGORIES.filter((c) => c.id !== 'rust');
  const form = simpleForm('Punten opslaan', [
    ...types.map((c) => row(`${c.icon} ${c.label}`, input(c.id, settings.points[c.id] ?? 0, -1000))),
    row('⭐ Volle week', input('weekBonus', settings.weekBonus, 0)),
  ], () => {
    const data = new FormData(form);
    const read = (name: string) => {
      const n = Number(data.get(name));
      if (!Number.isInteger(n) || n < -1000 || n > 1000) throw new Error('Gebruik hele punten tussen -1000 en 1000.');
      return n;
    };
    const points = Object.fromEntries(types.map((c) => [c.id, read(c.id)])), weekBonus = Math.max(0, read('weekBonus'));
    try {
      store.update((doc) => saveRewardSettings(doc, { ...getRewardSettings(doc), points, weekBonus }));
      toast('Je punten zijn opgeslagen.');
    } catch (error) { toast(errorText(error)); }
  });
  return h('details', { className: 'card' }, h('summary', {}, '⚙️ Punten per training aanpassen'), h('p', { className: 'muted' }, 'Een wijziging telt ook voor trainingen die je al hebt afgerond.'), form);
}
