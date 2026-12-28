import { openDialog, toast } from '../../app/dialog';
import { h } from '../../app/dom';
import { distanceInput, field, simpleForm } from '../../app/form';
import type { Session } from '../../app/session';
import { finishTraining } from '../../data/actions';
import { allFeedback, distanceNeed, getResult, getRewardSettings, getTally, type PlannedTraining } from '../../data/read';
import { categoryInfo } from '../../domain/categories';
import { today } from '../../domain/calendar';
import { testDistance } from '../../domain/test-run';
import { openTest } from '../test-runs';
import { feedbackCorrection } from '../../domain/pace';
import { levelFor } from '../../domain/rewards';
import type { Rating } from '../../domain/types';
import { formatTime } from '../../domain/time';
import { reviewFor } from '../garmin/card';
import { RATINGS } from '../ratings';

/** Afronden en beoordelen in één keer. Ook om een resultaat achteraf aan te passen. */
export function openResult(session: Session, t: PlannedTraining, date: string) {
  const { store } = session, testKm = t.quality && testDistance(t.quality.title);
  if (testKm) return openTest(session, today(), { km: testKm, date, training: t });
  const result = getResult(store.document, t.slot);
  const { label } = categoryInfo(t.category);
  // Gekoppelde Garmin-gegevens staan alvast ingevuld; aanpassen kan altijd.
  const activity = session.garmin?.activities.get(date) ?? null;
  const review = activity && t.quality ? reviewFor(session, activity, t) : null;
  const km = distanceInput(result.km ?? (activity ? Math.round(activity.km * 100) / 100 : null));
  const pace = h('input', { type: 'text', name: 'pace', autocomplete: 'off', placeholder: 'Bijv. 3:50', value: result.actualPace || (review?.fastPace ? formatTime(review.fastPace) : '') });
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
      field('Gemiddeld tempo van de snelle delen (optioneel)', pace), field('Notitie (optioneel)', note));
  }
  if (!fields.length) fields.push(h('p', {}, `Heb je je training ${label.toLowerCase()} gedaan?`));

  const form = simpleForm(t.status === 'done' ? 'Resultaat opslaan' : 'Afronden', fields, () => {
    const before = getTally(store.document).xp, type = t.quality?.type;
    const paceBefore = type ? feedbackCorrection(allFeedback(store.document), type).seconds : 0;
    const rating = new FormData(form).get('rating') as Rating | null;
    store.update((doc) => finishTraining(doc, t.slot, t.category, { km: askDistance ? km.value : undefined, rating, actualPace: pace.value, note: note.value }, new Date().toISOString()));
    dialog.close();
    const change = type ? feedbackCorrection(allFeedback(store.document), type).seconds - paceBefore : 0;
    toast([rewardText(store.document, before), change && `Je ${type === 'interval' ? 'intervaltempo' : 'tempolooptempo'} wordt ${Math.abs(change)} sec/km ${change < 0 ? 'sneller' : 'rustiger'}.`].filter(Boolean).join(' · '));
  });
  const dialog = openDialog(t.status === 'done' ? 'Resultaat aanpassen' : 'Training afronden', form);
}

function rewardText(doc: Session['store']['document'], before: number): string {
  const { xp } = getTally(doc), { levels } = getRewardSettings(doc);
  if (xp <= before) return 'Resultaat opgeslagen.';
  const old = levelFor(before, levels), now = levelFor(xp, levels);
  return `🎉 Goed gedaan! +${xp - before} XP${now.number > old.number ? ` · Nieuw level: ${now.level.icon} ${now.level.name}` : ''}`;
}
