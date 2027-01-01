import { openDialog, toast } from '../../app/dialog';
import { h } from '../../app/dom';
import { field, options, simpleForm } from '../../app/form';
import type { Session } from '../../app/session';
import { addExtra, finishExtra, removeExtra, reopenExtra } from '../../data/actions';
import { kcalOf } from '../../data/kcal';
import { extraEntry } from '../../data/keys';
import { exercisesFor, trainingChoices } from '../../data/library';
import { QUALITY_TYPE, allFeedback, distanceNeed, getProfile, type DayView, type ExtraTraining } from '../../data/read';
import { CATEGORIES, categoryInfo, type Category } from '../../domain/categories';
import { qualityWorkout } from '../../domain/pace';
import { today } from '../../domain/calendar';
import type { Slot } from '../../domain/types';
import { paceText } from '../format';
import { showGain } from '../kcal';
import { openExtraResult } from './result';
import { beltHint, resultSummary } from './summary';

const now = () => new Date().toISOString();

export function extrasSection(session: Session, view: DayView, slot: Slot): Node {
  const { store } = session;
  const { date, extras } = view;

  const asks = (x: ExtraTraining) => !!x.quality || (!!x.category && distanceNeed(store.document, x.category) !== 'none');
  const finish = (x: ExtraTraining, index: number) => {
    // Zonder iets om in te vullen is één tik genoeg.
    if (!asks(x)) {
      const before = store.document;
      store.update((doc) => finishExtra(doc, date, index, x.category, {}, now()));
      return showGain(session, before, x.name, today());
    }
    openExtraResult(session, x, slot, date, index);
  };
  const button = (text: string, onclick: () => void) => h('button', { type: 'button', className: 'plain', onclick }, text);
  const remove = (x: ExtraTraining, index: number) => {
    const dialog = openDialog('Extra training verwijderen', h('p', {}, `Weet je zeker dat je ${x.name} wilt verwijderen?`),
      h('button', { type: 'button', onclick: () => { store.update((doc) => removeExtra(doc, date, index)); dialog.close(); } }, 'Verwijderen'));
  };

  return h('section', { className: 'card' },
    ...extras.map((x, i) => h('div', { className: 'log' },
      h('div', {}, h('strong', {}, `${x.category ? categoryInfo(x.category).icon : '🏅'} ${x.name}`), !!x.note && h('p', {}, x.note),
        ...(x.completed
          ? [resultSummary(x.result, kcalOf(store.document, extraEntry(date, i))), asks(x) && button('✏️ Resultaat', () => openExtraResult(session, x, slot, date, i)), button('↩️ Ongedaan', () => store.update((doc) => reopenExtra(doc, date, i, now())))]
          : [beltHint(x.quality), button('✓ Afronden', () => finish(x, i))])),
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
      return addExtra(current, date, { name: categoryInfo(category).label, note: [describe(category, choice.value), own].filter(Boolean).join(' · '), libraryType: category, libraryItem: choice.value, target: quality(category, choice.value)?.target });
    });
    dialog.close();
    toast('Extra training toegevoegd.');
  });
  const dialog = openDialog('Extra training', form);

  function quality(category: Category, title: string) {
    const profile = getProfile(doc), type = QUALITY_TYPE[category];
    return profile && type ? qualityWorkout(profile, slot.week, type, allFeedback(doc), title) : null;
  }

  function describe(category: Category, title: string): string {
    const work = quality(category, title), pace = work && paceText(work);
    if (work) return pace ? `${title} @ ${pace}` : title;
    const exercises = exercisesFor(doc, library, category, slot);
    return exercises.length ? exercises.map((x) => x.name).join(', ') : title;
  }
}
