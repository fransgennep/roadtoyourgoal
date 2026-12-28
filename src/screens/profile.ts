import { errorText, openDialog, toast } from '../app/dialog';
import { h } from '../app/dom';
import type { Session } from '../app/session';
import { saveProfile } from '../data/actions';
import { saveHeartRate, validateHeartRate } from '../data/heart-rate-settings';
import { getProfile, planIsOutdated } from '../data/read';
import { DAY_NAMES, today } from '../domain/calendar';
import { CATEGORIES, type Category } from '../domain/categories';
import { hasRunning } from '../domain/profile';
import type { GoalType, Profile } from '../domain/types';
import { RACE_PROGRAMS, isRaceDistance } from '../domain/workouts';
import { openGenerate } from './plan';

const EMPTY: Profile = {
  raceTitle: '', pr10k: '', startDate: '', goalType: 'fitness', distanceKm: 10, targetTime: '', terrain: 'road',
  weeks: 12, currentKm: 0, longestKm: 0, schedule: Array.from({ length: 7 }, () => 'rust'),
};

const options = (items: [value: string, label: string][], selected: string) =>
  items.map(([value, label]) => h('option', { value, selected: value === selected }, label));

const field = (label: string, input: Node, help = '') => h('label', { className: 'field' }, label, input, !!help && h('small', {}, help));
const card = (title: string, help: string, ...content: Node[]) => h('fieldset', {}, h('legend', {}, title), !!help && h('p', {}, help), ...content);

export function openProfile(session: Session) {
  const { store } = session;
  const p = getProfile(store.document) ?? { ...EMPTY, startDate: today() };
  const number = (name: string, value: number, min: string, max: string, step = '1') =>
    Object.assign(h('input', { type: 'number', name, min, max, step, inputMode: 'decimal' }), { value: String(value) });

  const title = h('input', { type: 'text', name: 'raceTitle', maxLength: 80, value: p.raceTitle });
  const start = h('input', { type: 'date', name: 'startDate', value: p.startDate });
  const goal = h('select', { name: 'goalType' }, ...options([['fitness', 'Fitter worden'], ['finish', 'Hardloopafstand'], ['time', 'Sneller worden']], p.goalType));
  const weeks = number('weeks', p.weeks, '6', '30');
  const distances = Object.keys(RACE_PROGRAMS).map(Number).sort((a, b) => a - b);
  // Een afwijkende afstand uit een ouder profiel blijft beschikbaar.
  if (!distances.includes(p.distanceKm)) distances.push(p.distanceKm);
  const distance = h('select', { name: 'distanceKm' }, ...options(distances.map((km) => [String(km), `${km.toLocaleString('nl-NL')} km`]), String(p.distanceKm)));
  const target = h('select', { name: 'targetTime' });
  const days = p.schedule.map((category, i) =>
    h('select', { name: `day-${i}` }, ...options([['rust', 'Geen activiteit'], ...CATEGORIES.filter((c) => c.id !== 'rust').map((c): [string, string] => [c.id, c.label])], category)));
  const tenK = h('input', { type: 'text', name: 'pr10k', placeholder: '45:00', value: p.pr10k });
  const currentKm = number('currentKm', p.currentKm, '0', '300', '0.1'), longestKm = number('longestKm', p.longestKm, '0', '200', '0.1');
  const heart = session.heartRate;
  const maxHr = h('input', { type: 'number', name: 'maxHr', inputMode: 'numeric', placeholder: 'Bijv. 190', value: String(heart?.max ?? ''), disabled: !heart });
  const restHr = h('input', { type: 'number', name: 'restHr', inputMode: 'numeric', placeholder: 'Bijv. 50', value: String(heart?.resting ?? ''), disabled: !heart });

  const distanceField = field('Doelafstand', distance);
  const targetField = field('Tijdsdoel', target);
  const weeksHelp = h('small', {}, 'Dit tijdsdoel heeft een vast aantal weken.');
  const running = card('Hardloopgegevens', 'Zo sluiten afstand, belasting en tempo aan op je huidige niveau.',
    field('Recente of geschatte 10 km-tijd', tenK, 'Voor je tempo’s bij interval- en tempotrainingen.'),
    field('Huidige loopomvang (km per week)', currentKm, 'Voorkomt dat je te snel opbouwt.'),
    field('Langste recente duurloop (km)', longestKm, 'Vertrekpunt voor je lange duurlopen. Ren je voor het eerst? Vul 0 in.'));

  const read = (): Profile => ({
    ...p,
    raceTitle: title.value.trim() || 'RoadToYourGoal',
    startDate: start.value,
    goalType: goal.value as GoalType,
    distanceKm: Number(distance.value),
    targetTime: goal.value === 'time' ? target.value : '',
    weeks: Math.round(Number(weeks.value)),
    pr10k: tenK.value.trim(),
    currentKm: Number(currentKm.value) || 0,
    longestKm: Number(longestKm.value) || 0,
    schedule: days.map((d) => d.value as Category),
  });

  /** Toont alleen de velden die bij het gekozen doel horen. */
  const refresh = () => {
    const isTime = goal.value === 'time', km = Number(distance.value);
    distanceField.hidden = goal.value === 'fitness';
    targetField.hidden = !isTime;
    const program = isTime && isRaceDistance(km) ? RACE_PROGRAMS[km] : null;
    const chosen = target.value || p.targetTime;
    target.replaceChildren(...options([['', 'Kies een doeltijd'], ...(program?.targetTimes ?? []).map((t): [string, string] => [t, t])], chosen));
    weeks.readOnly = !!program;
    weeksHelp.hidden = !program;
    if (program) weeks.value = String(program.weeks);
    running.hidden = !hasRunning(read());
  };

  const status = h('p', { className: 'form-status', role: 'alert' });
  const submit = h('button', { type: 'submit' }, 'Profiel opslaan');
  const weeksField = field('Aantal weken', weeks);
  weeksField.append(weeksHelp);
  const form = h('form', { noValidate: true, className: 'profile' },
    card('Doelgegevens', '', field('Naam van je doel', title), field('Startdatum', start, 'Bepaalt wanneer week 1 begint.'), field('Trainingsdoel', goal), distanceField, targetField, weeksField),
    card('Weekplanning', 'Kies per dag welke training je wilt doen.', ...days.map((select, i) => h('label', { className: 'day-choice' }, DAY_NAMES[i]!, select))),
    running,
    card('❤️ Hartslaginstellingen', heart ? 'Voor de hartslagzones bij je trainingen.' : 'Je hartslaggegevens konden niet worden geladen. De rest van je profiel kun je wel opslaan.', field('Maximale hartslag', maxHr), field('Rusthartslag (optioneel)', restHr)),
    status, submit);
  form.onchange = refresh;
  refresh();

  const dialog = openDialog('Mijn profiel', form);
  form.onsubmit = async (event) => {
    event.preventDefault();
    const nextHeart = { max: maxHr.value ? Number(maxHr.value) : null, resting: restHr.value ? Number(restHr.value) : null };
    const heartChanged = !!heart && (heart.max !== nextHeart.max || heart.resting !== nextHeart.resting);
    submit.disabled = true;
    status.textContent = '';
    try {
      const problem = heartChanged ? validateHeartRate(nextHeart) : null;
      if (problem) throw new Error(problem);
      store.update((doc) => saveProfile(doc, read()));
      if (heartChanged) {
        await saveHeartRate(session.client, session.userId, nextHeart);
        session.heartRate = nextHeart;
      }
      dialog.close();
      if (planIsOutdated(store.document) || !store.document.trainingPlan) openGenerate(session);
      else toast('Profiel opgeslagen.');
    } catch (error) {
      status.textContent = errorText(error);
      submit.disabled = false;
    }
  };
}
