import { errorText, openDialog, toast } from '../app/dialog';
import { h } from '../app/dom';
import type { Session } from '../app/session';
import { generatePlan, type GenerateMode } from '../data/actions';
import { applyLibrary } from '../data/apply-library';
import { activityOptions } from '../data/library';
import { getCurrentWeek, getProfile, hasPlan, planStart } from '../data/read';
import { today } from '../domain/calendar';
import { formatDate } from './format';

export function openGenerate(session: Session) {
  const { store, library, libraryError } = session;
  const doc = store.document, planned = hasPlan(doc), start = getProfile(doc)?.startDate, moved = planned && !!start && start !== planStart(doc);
  const status = h('p', { className: 'form-status', role: 'alert' }, libraryError ?? '');
  const submit = h('button', { type: 'submit', disabled: !!libraryError }, planned ? 'Schema vernieuwen' : 'Schema maken');
  const confirmation = h('input', { type: 'text', name: 'confirm', autocomplete: 'off' });
  const warning = h('div', { className: 'warning', hidden: true },
    h('p', {}, 'Dit verwijdert definitief al je voortgang: afgeronde en extra trainingen, evaluaties, kilometers, Adventures, testlopen en krachtregistraties. Je profiel, je instellingen en je kcal-ladder blijven.'),
    h('label', {}, 'Typ RESET om door te gaan', confirmation));
  const option = (value: GenerateMode, label: string, help: string, checked: boolean) =>
    h('label', { className: 'choice' }, h('input', { type: 'radio', name: 'mode', value, checked }), h('span', {}, h('strong', {}, label), h('small', {}, help)));

  const form = h('form', {},
    ...(planned
      ? [
          option('future', 'Vanaf deze week', `Week ${getCurrentWeek(doc, today())} en later worden vernieuwd. ${moved ? `Je schema begint op ${formatDate(start)}. Trainingen van daarvoor staan niet meer in je weken, maar tellen wel mee voor je kcal en je tempo’s.` : 'Eerdere weken en al je voortgang blijven bewaard.'} Trainingen die je in de nieuwe weken had verplaatst of vervangen, gaan terug naar het schema.`, true),
          option('all', 'Hele schema opnieuw', 'Alles begint opnieuw en je voortgang wordt gewist. Je kcal-ladder blijft staan.', false),
        ]
      : [h('p', {}, 'Je schema wordt gemaakt op basis van je profiel.')]),
    warning, status, submit,
    planned && getProfile(doc)?.goalType !== 'time' && h('button', { type: 'button', className: 'plain', onclick: () => { dialog.close(); location.hash = 'schema'; } }, '🗓️ Past mijn schema bij mijn doel?'));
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
