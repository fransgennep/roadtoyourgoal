import { openDialog, toast } from '../../app/dialog';
import { h } from '../../app/dom';
import { distanceInput, field, options, simpleForm } from '../../app/form';
import type { Session } from '../../app/session';
import { finishExtra, finishTraining, type TrainingResult } from '../../data/actions';
import { allFeedback, distanceNeed, getResult, getRewardSettings, getTally, type ExtraTraining, type PlannedTraining, type Result } from '../../data/read';
import type { UserDocument } from '../../data/document';
import { categoryInfo } from '../../domain/categories';
import { today } from '../../domain/calendar';
import { testDistance } from '../../domain/test-run';
import { openTest } from '../test-runs';
import { feedbackCorrection } from '../../domain/pace';
import { levelFor } from '../../domain/rewards';
import type { Rating, Slot } from '../../domain/types';
import { formatTime, parseTime } from '../../domain/time';
import { beltText, comparePace, paceOf } from '../../domain/treadmill';
import { reviewFor, type ReviewedTraining } from '../garmin/card';
import { RATINGS } from '../ratings';

/** Een geplande training afronden, of het resultaat achteraf aanpassen. */
export function openResult(session: Session, t: PlannedTraining, date: string) {
  const testKm = t.quality && testDistance(t.quality.title);
  if (testKm) return openTest(session, today(), { km: testKm, date, training: t });
  openForm(session, { ...t, date, done: t.status === 'done', name: categoryInfo(t.category).label, result: getResult(session.store.document, t.slot), save: (doc, result, now) => finishTraining(doc, t.slot, t.category, result, now) });
}

export function openExtraResult(session: Session, x: ExtraTraining, slot: Slot, date: string, index: number) {
  // Een testloop leg je vast bij de testlopen; een beoordeling van de training hoort daar niet bij.
  const quality = x.quality && !testDistance(x.quality.title) ? x.quality : null;
  openForm(session, { slot, category: x.category ?? 'rust', label: x.note, quality, date, done: x.completed, name: x.name, result: x.result, save: (doc, result, now) => finishExtra(doc, date, index, x.category, result, now) });
}

interface Finishing extends ReviewedTraining {
  date: string;
  name: string;
  done: boolean;
  result: Result;
  save: (doc: UserDocument, result: TrainingResult, now: string) => UserDocument;
}

/** Afronden en beoordelen in één keer. */
function openForm(session: Session, t: Finishing) {
  const { store } = session, { result, date } = t;
  // Gekoppelde Garmin-gegevens staan alvast ingevuld; aanpassen kan altijd.
  const activity = session.garmin?.activities.get(date) ?? null;
  const review = activity && t.quality ? reviewFor(session, activity, t) : null;
  const km = distanceInput(result.km ?? (activity ? Math.round(activity.km * 100) / 100 : null));
  const pace = h('input', { type: 'text', name: 'pace', autocomplete: 'off', placeholder: 'Bijv. 3:50', value: result.actualPace || (review?.fastPace ? formatTime(review.fastPace) : '') });
  const decimal = (value: string) => Number(value.trim().replace(',', '.')), shown = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));
  const place = h('select', { name: 'place' }, ...options([['road', 'Buiten of op de baan'], ['treadmill', 'Loopband']], result.treadmill ? 'treadmill' : 'road'));
  const speed = h('input', { type: 'text', name: 'speed', inputMode: 'decimal', autocomplete: 'off', placeholder: 'Bijv. 14,0', value: shown(result.treadmill?.speed ?? null) });
  const incline = h('input', { type: 'text', name: 'incline', inputMode: 'decimal', autocomplete: 'off', value: shown(result.treadmill?.incline ?? 1) });
  const paceField = field('Gemiddeld tempo van de snelle delen (optioneel)', pace);
  const speedField = field('Gemiddelde snelheid van de snelle delen in km/u (optioneel)', speed), inclineField = field('Helling (%)', incline);
  const comparison = h('p', { className: 'suggestion', role: 'status' });
  const target = result.target ?? t.quality?.target ?? null;
  /** Vergelijkt tijdens het invullen het gelopen tempo met het plan. */
  const compare = () => {
    const onBelt = place.value === 'treadmill', kmh = decimal(speed.value), slope = decimal(incline.value), seconds = parseTime(pace.value);
    paceField.hidden = onBelt;
    speedField.hidden = inclineField.hidden = !onBelt;
    comparison.textContent = onBelt ? (kmh >= 5 && kmh <= 28 && slope >= 0 && slope <= 10 ? beltText(paceOf(kmh), slope, target) : '')
      : seconds >= 120 && seconds <= 900 && target ? comparePace(seconds, target).text : '';
    comparison.hidden = !comparison.textContent;
  };
  const note = h('textarea', { name: 'note', rows: 2, value: result.note });
  const need = distanceNeed(store.document, t.category), askDistance = need !== 'none';

  const fields: Node[] = [];
  if (askDistance) fields.push(field(`Afgelegde afstand (km)${need === 'optional' ? ' (optioneel)' : ''}`, km));
  if (t.quality) {
    fields.push(
      h('fieldset', {}, h('legend', {}, 'Hoe zwaar was het?'),
        !!review?.rating && h('p', { className: 'suggestion' }, `⌚ Voorstel op basis van Garmin: ${RATINGS[review.rating]}`),
        h('p', {}, 'Je tempolijn schuift hierdoor een beetje op. Een patroon telt zwaarder dan één dag.'),
        ...Object.entries(RATINGS).map(([value, text]) => h('label', { className: 'choice' }, h('input', { type: 'radio', name: 'rating', value, checked: value === result.rating }), text))),
      field('Waar liep je?', place), paceField, speedField, inclineField, comparison, field('Notitie (optioneel)', note));
  }
  if (!fields.length) fields.push(h('p', {}, `Heb je je training ${t.name.toLowerCase()} gedaan?`));

  const form = simpleForm(t.done ? 'Resultaat opslaan' : 'Afronden', fields, () => {
    const before = getTally(store.document).xp, type = t.quality?.type;
    const paceBefore = type ? feedbackCorrection(allFeedback(store.document), type).seconds : 0;
    const rating = new FormData(form).get('rating') as Rating | null;
    store.update((doc) => t.save(doc, { km: askDistance ? km.value : undefined, rating, actualPace: pace.value, note: note.value, target,
      treadmill: place.value === 'treadmill' ? { speed: speed.value.trim() ? decimal(speed.value) : null, incline: incline.value.trim() ? decimal(incline.value) : 1 } : null }, new Date().toISOString()));
    dialog.close();
    const change = type ? feedbackCorrection(allFeedback(store.document), type).seconds - paceBefore : 0;
    toast([rewardText(store.document, before), change && `Je ${type === 'interval' ? 'intervaltempo' : 'tempolooptempo'} wordt ${Math.abs(change)} sec/km ${change < 0 ? 'sneller' : 'rustiger'}.`].filter(Boolean).join(' · '));
  });
  form.oninput = compare;
  compare();
  const dialog = openDialog(t.done ? 'Resultaat aanpassen' : 'Training afronden', form);
}

function rewardText(doc: Session['store']['document'], before: number): string {
  const { xp } = getTally(doc), { levels } = getRewardSettings(doc);
  if (xp <= before) return 'Resultaat opgeslagen.';
  const old = levelFor(before, levels), now = levelFor(xp, levels);
  return `🎉 Goed gedaan! +${xp - before} XP${now.number > old.number ? ` · Nieuw level: ${now.level.icon} ${now.level.name}` : ''}`;
}
