import { DAY_NAMES } from '../domain/calendar';
import { formatPaceRange } from '../domain/pace';
import { levelFor } from '../domain/rewards';
import { getProfile, getRewardSettings, getTally, getWeek, type Status } from '../data/read';
import type { UserDocument } from '../data/document';
import { h } from './dom';

const STATUS: Record<Status, string> = {
  done: '✓ Gedaan', planned: 'Gepland', missed: 'Gemist', skipped: 'Overgeslagen', rest: 'Rust', none: '–',
};

/** Tijdelijk controlescherm: laat zien dat v2 de bestaande gegevens goed leest. Vervalt zodra de echte schermen er zijn. */
export function overview(doc: UserDocument, week: number, today: string, onWeek: (week: number) => void): Node {
  const profile = getProfile(doc);
  if (!profile) return h('p', {}, 'Er staat nog geen profiel in je account.');
  const score = getTally(doc);
  const { number, level } = levelFor(score.xp, getRewardSettings(doc).levels);
  const days = getWeek(doc, week, today).map((day) =>
    h('li', { className: `day ${day.status}` },
      h('div', { className: 'day-head' }, h('strong', {}, DAY_NAMES[day.day]!), h('span', {}, STATUS[day.status])),
      ...day.trainings.map((t) => h('p', {}, t.label, t.quality?.target ? ` · ${formatPaceRange(t.quality.target)}` : '')),
      ...day.extras.map((x) => h('p', {}, `Extra: ${x.name}`)),
    ));
  return h('div', {},
    h('h2', {}, profile.raceTitle),
    h('p', {}, `Level ${number}: ${level.name} · ${score.xp} XP · ${score.done} van ${score.total} trainingen`),
    h('nav', { className: 'week-nav' },
      h('button', { type: 'button', disabled: week <= 1, ariaLabel: 'Vorige week', onclick: () => onWeek(week - 1) }, '‹'),
      h('strong', {}, `Week ${week} van ${profile.weeks}`),
      h('button', { type: 'button', disabled: week >= profile.weeks, ariaLabel: 'Volgende week', onclick: () => onWeek(week + 1) }, '›')),
    h('ul', { className: 'days' }, ...days),
  );
}
