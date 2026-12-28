import { openDialog, toast } from '../../app/dialog';
import { h } from '../../app/dom';
import { distanceInput, field, options, simpleForm } from '../../app/form';
import type { Session } from '../../app/session';
import { addExtra, completeExtra, removeExtra } from '../../data/actions';
import { exercisesFor, trainingChoices } from '../../data/library';
import { QUALITY_TYPE, allFeedback, distanceNeed, getProfile, type DayView, type ExtraTraining } from '../../data/read';
import { CATEGORIES, categoryInfo, type Category } from '../../domain/categories';
import { qualityWorkout } from '../../domain/pace';
import type { Slot } from '../../domain/types';
import { paceText } from '../format';

const now = () => new Date().toISOString();

export function extrasSection(session: Session, view: DayView, slot: Slot): Node {
  const { store } = session;
  const { date, extras } = view;

  const complete = (x: ExtraTraining, index: number) => {
    const save = (completed: boolean, km?: string) => store.update((doc) => completeExtra(doc, date, index, x.category, completed, km, now()));
    if (x.completed) return save(false);
    const need = x.category ? distanceNeed(store.document, x.category) : 'none';
    if (need === 'none') return save(true);
    const km = distanceInput(null);
    const dialog = openDialog(`${x.name} afronden`, simpleForm('Afronden', [field(`Afgelegde afstand (km)${need === 'optional' ? ' (optioneel)' : ''}`, km)], () => { save(true, km.value); dialog.close(); }));
  };
  const remove = (x: ExtraTraining, index: number) => {
    const dialog = openDialog('Extra training verwijderen', h('p', {}, `Weet je zeker dat je ${x.name} wilt verwijderen?`),
      h('button', { type: 'button', onclick: () => { store.update((doc) => removeExtra(doc, date, index)); dialog.close(); } }, 'Verwijderen'));
  };

  return h('section', { className: 'card' },
    ...extras.map((x, i) => h('div', { className: 'log' },
      h('div', {}, h('strong', {}, `${x.category ? categoryInfo(x.category).icon : '🏅'} ${x.name}`), !!x.note && h('p', {}, x.note),
        x.completed && h('p', { className: 'done-text' }, `✓ Afgerond${x.km === null ? '' : ` · ${x.km.toLocaleString('nl-NL')} km`}`),
        h('button', { type: 'button', className: 'plain', onclick: () => complete(x, i) }, x.completed ? '↩️ Ongedaan' : '✓ Afronden')),
      h('button', { type: 'button', className: 'icon-button', ariaLabel: `${x.name} verwijderen`, onclick: () => remove(x, i) }, '×'))),
    h('button', { type: 'button', className: 'plain', onclick: () => openAdd(session, view.date, slot) }, '＋ Extra training'));
}

function openAdd({ store, library }: Session, date: string, slot: Slot) {
  const doc = store.document;
  const types = CATEGORIES.filter((c) => c.id !== 'rust' && trainingChoices(doc, library, c.id).length);
  const type = h('select', { name: 'type' }, ...options([...types.map((c) => [c.id, c.label] as const), ['anders', 'Iets anders']]));
  const choice = h('select', { name: 'choice' });
  const name = h('input', { type: 'text', name: 'name', maxLength: 80, placeholder: 'Bijv. padel' });
  const note = h('input', { type: 'text', name: 'note', maxLength: 300 });
  const choiceField = field('Training', choice), nameField = field('Naam', name);
  const refresh = () => {
    const other = type.value === 'anders';
    const choices = other ? [] : trainingChoices(doc, library, type.value as Category);
    choice.replaceChildren(...options(choices.map((x) => [x, x] as const)));
    choiceField.hidden = choices.length < 2;
    nameField.hidden = !other;
  };
  type.onchange = refresh;
  refresh();

  const form = simpleForm('Toevoegen', [field('Soort', type), choiceField, nameField, field('Notitie (optioneel)', note)], () => {
    const own = note.value.trim();
    store.update((current) => {
      if (type.value === 'anders') return addExtra(current, date, { name: name.value, note: own });
      const category = type.value as Category;
      return addExtra(current, date, { name: categoryInfo(category).label, note: [describe(category, choice.value), own].filter(Boolean).join(' · '), libraryType: category, libraryItem: choice.value });
    });
    dialog.close();
    toast('Extra training toegevoegd.');
  });
  const dialog = openDialog('Extra training', form);

  function describe(category: Category, title: string): string {
    const profile = getProfile(doc), quality = QUALITY_TYPE[category];
    if (profile && quality) {
      const pace = paceText(qualityWorkout(profile, slot.week, quality, allFeedback(doc), title));
      return pace ? `${title} @ ${pace}` : title;
    }
    const exercises = exercisesFor(doc, library, category, slot);
    return exercises.length ? exercises.map((x) => x.name).join(', ') : title;
  }
}
