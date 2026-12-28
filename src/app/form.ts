import { errorText } from './dialog';
import { h } from './dom';

/** Formulier met één knop en één plek voor meldingen. Een fout uit `save` komt onder het formulier te staan. */
export function simpleForm(action: string, fields: Node[], save: () => void): HTMLFormElement {
  const status = h('p', { className: 'form-status', role: 'alert' });
  const form = h('form', { noValidate: true }, ...fields, status, h('button', { type: 'submit' }, action));
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      save();
    } catch (error) {
      status.textContent = errorText(error);
    }
  };
  return form;
}

export const options = (items: readonly (readonly [value: string, label: string])[], selected = '') =>
  items.map(([value, label]) => h('option', { value, selected: value === selected }, label));

export const field = (label: string, input: Node, help = '') => h('label', { className: 'field' }, label, input, !!help && h('small', {}, help));

export const distanceInput = (km: number | null) =>
  h('input', { type: 'text', name: 'km', inputMode: 'decimal', autocomplete: 'off', placeholder: 'Bijv. 8,5', value: km === null ? '' : String(km).replace('.', ',') });
