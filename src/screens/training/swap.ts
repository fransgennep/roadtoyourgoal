import qualityAlternatives from '../../content/quality-alternatives.json';
import { openDialog, toast } from '../../app/dialog';
import { h } from '../../app/dom';
import { field, options, simpleForm } from '../../app/form';
import type { Session } from '../../app/session';
import { chooseQualityAlternative, setExerciseVariant, swapTraining } from '../../data/actions';
import { getVariant, hasExercises, trainingChoices } from '../../data/library';
import type { PlannedTraining } from '../../data/read';
import { CATEGORIES, categoryInfo, type Category } from '../../domain/categories';
import { qualityTypeOf, workoutGuide } from '../../domain/workouts';

const now = () => new Date().toISOString();

/** Drie manieren om te wisselen: andere oefeningen, een vergelijkbare looptraining of een andere soort. */
export function openSwap({ store, library }: Session, t: PlannedTraining) {
  const apply = (change: Parameters<typeof store.update>[0], message: string) => {
    store.update(change);
    dialog.close();
    toast(message);
  };
  const { slot, category } = t;
  const sections: Node[] = [];

  if (t.replaces) {
    sections.push(h('button', { type: 'button', className: 'plain', onclick: () => apply((doc) => swapTraining(doc, slot, null, now()), 'De oorspronkelijke training staat weer in je schema.') }, `↩️ Terug naar ${t.replaces}`));
  }
  if (hasExercises(category) || category === 'thuisvideo') {
    const what = category === 'thuisvideo' ? 'video' : 'oefeningen';
    const variant = getVariant(store.document, category, slot);
    const set = (next: number, message: string) => () => apply((doc) => setExerciseVariant(doc, category, slot, next), message);
    sections.push(h('section', { className: 'option' }, h('h3', {}, `Andere ${what}`), h('p', {}, `Je training blijft hetzelfde, met een andere keuze ${what}.`),
      h('button', { type: 'button', onclick: set(variant + 1, `Je hebt nu andere ${what}.`) }, `🔄 Andere ${what}`),
      variant > 0 && h('button', { type: 'button', className: 'plain', onclick: set(0, `De eerste keuze ${what} staat terug.`) }, `Eerste keuze ${what}`)));
  }
  if (t.quality) {
    const quality = t.quality.type;
    // Trainingen met een eigen uitvoering, zoals de Noorse 4 × 4, horen bij één soort en komen uit de bibliotheek.
    const special = trainingChoices(store.document, library, category).flatMap((title) => (title === t.label ? [] : workoutGuide(title) ?? []));
    const chosen = () => special.find((x) => x.title === select.value);
    const select = h('select', { name: 'alternative' }, ...options([...special.map((x) => [x.title, x.title] as const), ...qualityAlternatives.flatMap((a, i) => (qualityTypeOf(a.name) === quality ? [[String(i), a.name] as const] : []))]));
    const detail = h('p', {});
    const show = () => { detail.textContent = chosen()?.how ?? qualityAlternatives[Number(select.value)]!.detail; };
    select.onchange = show;
    show();
    const form = simpleForm('Deze training kiezen', [field('Vergelijkbare training', select), detail], () =>
      apply((doc) => (chosen() ? swapTraining(doc, slot, { type: category, label: select.value }, now()) : chooseQualityAlternative(doc, slot, Number(select.value))), 'Je training is vervangen.'));
    sections.push(h('section', { className: 'option' }, h('h3', {}, `Andere ${category === 'interval' ? 'intervaltraining' : 'tempotraining'}`), form));
  }

  const types = CATEGORIES.filter((c) => c.id !== 'rust' && c.id !== category && trainingChoices(store.document, library, c.id).length);
  const type = h('select', { name: 'type' }, ...options(types.map((c) => [c.id, c.label] as const)));
  const label = h('select', { name: 'label' });
  const labelField = field('Training', label);
  const hint = h('p', { className: 'warning' }, 'Je vervangt een belangrijke looptraining door een andere prikkel. Verplaatsen kan ook.');
  const refresh = () => {
    const chosen = type.value as Category, choices = trainingChoices(store.document, library, chosen);
    label.replaceChildren(...options(choices.map((x) => [x, x] as const)));
    labelField.hidden = choices.length < 2;
    hint.hidden = !t.quality || chosen === 'interval' || chosen === 'tempoloop';
  };
  type.onchange = refresh;
  refresh();
  const other = simpleForm('Vervangen', [field('Trainingssoort', type), labelField, hint], () =>
    apply((doc) => swapTraining(doc, slot, { type: type.value as Category, label: label.value || categoryInfo(type.value as Category).label }, now()), 'Je training is vervangen. Je kunt dit altijd terugzetten.'));
  sections.push(h('section', { className: 'option' }, h('h3', {}, 'Andere trainingssoort'), other));

  const dialog = openDialog('Training vervangen', ...sections);
}
