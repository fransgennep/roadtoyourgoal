import { openDialog, toast } from '../../app/dialog';
import { h } from '../../app/dom';
import { distanceInput, field, simpleForm } from '../../app/form';
import type { Session } from '../../app/session';
import { finishTraining } from '../../data/actions';
import { getAdventure, getResult, getRewardSettings, getTally, type PlannedTraining } from '../../data/read';
import { categoryInfo } from '../../domain/categories';
import { levelFor } from '../../domain/rewards';
import type { Rating } from '../../domain/types';

export const RATINGS: Record<Rating, string> = { green: '✅ Prima te doen', orange: '🟠 Hakken over de sloot', red: '🔴 Niet gehaald' };

/** Afronden en beoordelen in één keer. Ook om een resultaat achteraf aan te passen. */
export function openResult({ store }: Session, t: PlannedTraining) {
  const result = getResult(store.document, t.slot);
  const { distance, label } = categoryInfo(t.category);
  const km = distanceInput(result.km);
  const pace = h('input', { type: 'text', name: 'pace', autocomplete: 'off', placeholder: 'Bijv. 3:50', value: result.actualPace });
  const note = h('textarea', { name: 'note', rows: 2, value: result.note });
  const askDistance = distance && getAdventure(store.document).enabled;

  const fields: Node[] = [];
  if (askDistance) fields.push(field('Afgelegde afstand (km)', km));
  if (t.quality) {
    fields.push(
      h('fieldset', {}, h('legend', {}, 'Hoe zwaar was het?'),
        h('p', {}, 'Dit past het tempo van volgende trainingen aan. Eén afwijkende dag verandert niets.'),
        ...Object.entries(RATINGS).map(([value, text]) => h('label', { className: 'choice' }, h('input', { type: 'radio', name: 'rating', value, checked: value === result.rating }), text))),
      field('Gemiddeld tempo van de snelle delen (optioneel)', pace), field('Notitie (optioneel)', note));
  }
  if (!fields.length) fields.push(h('p', {}, `Heb je je training ${label.toLowerCase()} gedaan?`));

  const form = simpleForm(t.status === 'done' ? 'Resultaat opslaan' : 'Afronden', fields, () => {
    const before = getTally(store.document).xp;
    const rating = new FormData(form).get('rating') as Rating | null;
    store.update((doc) => finishTraining(doc, t.slot, t.category, { km: askDistance ? km.value : undefined, rating, actualPace: pace.value, note: note.value }, new Date().toISOString()));
    dialog.close();
    toast(rewardText(store.document, before));
  });
  const dialog = openDialog(t.status === 'done' ? 'Resultaat aanpassen' : 'Training afronden', form);
}

function rewardText(doc: Session['store']['document'], before: number): string {
  const { xp } = getTally(doc), { levels } = getRewardSettings(doc);
  if (xp <= before) return 'Resultaat opgeslagen.';
  const old = levelFor(before, levels), now = levelFor(xp, levels);
  return `🎉 Goed gedaan! +${xp - before} XP${now.number > old.number ? ` · Nieuw level: ${now.level.icon} ${now.level.name}` : ''}`;
}
