import { h } from '../app/dom';
import type { Session } from '../app/session';
import { getKcal, type KcalGroup } from '../data/kcal';
import { getProfile, getTally, getWeekStreak } from '../data/read';
import { DEFAULT_WEIGHT } from '../domain/kcal';
import { LEVELS, STAR_KCAL, levelName, standingFor, type Standing } from '../domain/rewards';
import { kcalText, kmText } from './format';
import { openProfile } from './profile';

/** Voortgang naar het volgende level. `before` laat zien wat er net bij kwam. */
export function kcalBar(now: Standing, before = now.share): Node {
  const part = (share: number, className = '') => {
    const span = h('span', { className });
    span.style.width = `${share * 100}%`;
    return span;
  };
  return h('div', { className: 'kcal-bar', role: 'progressbar', ariaLabel: `Voortgang naar ${now.next.name}`, ariaValueNow: String(Math.round(now.share * 100)) },
    part(before), now.share > before && part(now.share - before, 'is-new'));
}

export const groupDetail = ({ km, count }: KcalGroup) => (km === null ? `${count} ${count === 1 ? 'training' : 'trainingen'}` : kmText(km));

export function rewardsScreen(session: Session, today: string): Node {
  const doc = session.store.document, { total, groups } = getKcal(doc), standing = standingFor(total);
  const { done, total: planned, completedWeeks } = getTally(doc), streak = getWeekStreak(doc, today), weight = getProfile(doc)?.weightKg;
  const tile = (value: string, label: string) => h('div', { className: 'tile' }, h('strong', {}, value), h('small', {}, label));

  return h('div', {},
    h('section', { className: 'card level-card' },
      h('div', { className: 'level-icon' }, standing.level.icon),
      h('div', {}, h('span', { className: 'eyebrow' }, `Level ${standing.number}`), h('h2', {}, levelName(standing))),
      h('p', { className: 'kcal-total' }, h('strong', {}, kcalText(total)), ' kcal verbrand'),
      kcalBar(standing),
      h('p', { className: 'muted' }, 'Nog ', h('strong', {}, `${kcalText(standing.next.kcal - total)} kcal`), ` tot ${standing.next.icon} ${standing.next.name}`)),
    h('section', { className: 'card streak' },
      h('h2', {}, streak ? `${streak} ${streak === 1 ? 'week' : 'weken op rij'} volgens plan` : 'Maak je week vol'),
      h('p', { className: 'muted' }, streak ? 'Rustdagen horen daarbij.' : 'Doe alles uit je schema. Rustdagen horen daarbij.'),
      h('div', { className: 'tiles' }, tile(`${done}`, `van ${planned} trainingen`), tile(`${completedWeeks}`, completedWeeks === 1 ? 'volle week' : 'volle weken'))),
    !!groups.length && h('section', { className: 'card kcal-groups' }, h('h2', {}, 'Waar komt het vandaan?'),
      ...groups.map((g) => {
        const fill = h('span', {});
        fill.style.width = `${total ? (g.kcal / total) * 100 : 0}%`;
        return h('div', {}, h('p', {}, h('span', {}, h('strong', {}, g.name), ' ', h('small', {}, groupDetail(g))), h('strong', {}, kcalText(g.kcal))), h('div', { className: 'kcal-share' }, fill));
      })),
    h('section', { className: 'card' }, h('h2', {}, 'De ladder'),
      h('ol', { className: 'levels' }, ...LEVELS.map((l, i) => h('li', { className: i + 1 === standing.number ? 'current' : i + 1 < standing.number ? 'reached' : '' },
        h('span', {}, l.icon), h('div', {}, h('strong', {}, l.name), h('small', {}, l.food)), h('small', {}, i + 1 < standing.number ? '✓ Behaald' : i + 1 === standing.number ? 'Jouw level' : `${kcalText(l.kcal)} kcal`)))),
      h('p', { className: 'muted levels-note' }, `Na Goal Master loopt de ladder door: elke ${kcalText(STAR_KCAL)} kcal een ster erbij.`)),
    h('details', { className: 'card' }, h('summary', {}, 'Hoe wordt dit berekend?'),
      h('p', {}, `Het is een schatting met ${weight ? `jouw gewicht (${weight.toLocaleString('nl-NL')} kg)` : `${DEFAULT_WEIGHT} kg, omdat je geen gewicht hebt ingevuld`}. Hardlopen kost ongeveer 1 kcal per kilo per kilometer, wandelen 0,7 en fietsen 0,3. Kracht, sprongen en video’s krijgen een vast bedrag.`),
      h('p', {}, 'Extra trainingen tellen mee. Een eigen activiteit, zoals padel, niet: de app weet niet hoe lang of zwaar die was.'),
      h('p', {}, 'Pas je later je gewicht aan, dan geldt dat alleen voor nieuwe trainingen.'),
      h('button', { type: 'button', className: 'plain', onclick: () => openProfile(session) }, weight ? 'Gewicht aanpassen' : 'Gewicht invullen')));
}
