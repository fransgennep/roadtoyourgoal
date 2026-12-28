import { errorText, openDialog, toast } from '../app/dialog';
import { h } from '../app/dom';
import type { Session } from '../app/session';
import { generatePlan, type GenerateMode } from '../data/actions';
import { applyLibrary } from '../data/apply-library';
import { activityOptions } from '../data/library';
import { getCurrentWeek, getProfile, hasPlan, planIsOutdated } from '../data/read';
import { today } from '../domain/calendar';
import { openProfile } from './profile';

/** Mijn trainingsplan: eerst het profiel, dan het schema. */
export function openPlan(session: Session) {
  const doc = session.store.document;
  const profile = getProfile(doc), planned = hasPlan(doc), outdated = planIsOutdated(doc);
  const step = (title: string, help: string, ready: boolean, disabled: boolean, open: () => void) => {
    const mark = h('span', { className: ready ? 'ready' : 'not-ready', role: 'img', ariaLabel: ready ? 'Gereed' : 'Nog niet gereed' }, ready ? '✓' : '✕');
    return h('button', { type: 'button', className: 'step', disabled, onclick: () => { dialog.close(); open(); } }, h('span', {}, h('strong', {}, title), h('small', {}, help)), mark);
  };
  const dialog = openDialog('📅 Mijn trainingsplan',
    h('p', {}, 'Je huidige schema blijft bestaan totdat je bewust een nieuw schema maakt.'),
    step('1. Mijn profiel', 'Je doel, huidige niveau en trainingsdagen.', !!profile, false, () => openProfile(session)),
    step('2. Mijn oefeningen', 'Kies wat je wel en niet wilt doen.', true, !profile, () => { location.hash = 'oefeningen'; }),
    step('3. Mijn trainingsschema', outdated ? 'Je profiel is gewijzigd. Vernieuw je schema om dat toe te passen.' : planned ? 'Vernieuw je planning.' : 'Maak je schema.', planned && !outdated, !profile, () => openGenerate(session)));
}

export function openGenerate(session: Session) {
  const { store, library, libraryError } = session;
  const doc = store.document, planned = hasPlan(doc);
  const status = h('p', { className: 'form-status', role: 'alert' }, libraryError ?? '');
  const submit = h('button', { type: 'submit', disabled: !!libraryError }, planned ? 'Schema vernieuwen' : 'Schema maken');
  const confirmation = h('input', { type: 'text', name: 'confirm', autocomplete: 'off' });
  const warning = h('div', { className: 'warning', hidden: true },
    h('p', {}, 'Dit verwijdert definitief al je voortgang: XP, afgeronde en extra trainingen, evaluaties, kilometers, Adventures, meetmomenten, krachtregistraties en healthchecks. Je profiel en instellingen blijven.'),
    h('label', {}, 'Typ RESET om door te gaan', confirmation));
  const option = (value: GenerateMode, label: string, help: string, checked: boolean) =>
    h('label', { className: 'choice' }, h('input', { type: 'radio', name: 'mode', value, checked }), h('span', {}, h('strong', {}, label), h('small', {}, help)));

  const form = h('form', {},
    ...(planned
      ? [
          option('future', 'Vanaf deze week', `Week ${getCurrentWeek(doc, today())} en later worden vernieuwd. Eerdere weken en al je voortgang blijven bewaard. Trainingen die je in de nieuwe weken had verplaatst of vervangen, gaan terug naar het schema.`, true),
          option('all', 'Hele schema opnieuw', 'Alles begint opnieuw en je voortgang wordt gewist.', false),
        ]
      : [h('p', {}, 'Je schema wordt gemaakt op basis van je profiel.')]),
    warning, status, submit);
  const mode = (): GenerateMode => (new FormData(form).get('mode') === 'future' ? 'future' : 'all');
  form.onchange = () => { warning.hidden = !planned || mode() !== 'all'; };

  const dialog = openDialog(planned ? 'Schema vernieuwen' : 'Schema maken', form);
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (planned && mode() === 'all' && confirmation.value.trim() !== 'RESET') {
      status.textContent = 'Typ RESET om te bevestigen dat je voortgang weg mag.';
      confirmation.focus();
      return;
    }
    submit.disabled = true;
    try {
      store.update((current) => applyLibrary(generatePlan(current, mode(), today(), new Date().toISOString(), activityOptions(library)), library, today(), new Date().toISOString()));
    } catch (error) {
      status.textContent = errorText(error);
      submit.disabled = false;
      return;
    }
    dialog.close();
    try {
      await store.flush();
      toast('Je nieuwe schema staat klaar.');
    } catch {
      toast('Je nieuwe schema staat klaar op dit apparaat. Opslaan in de cloud volgt zodra er verbinding is.');
    }
  };
}
