import { h } from './dom';

/** Venster met titel en sluitknop. Escape en focus regelt de browser. */
export function openDialog(title: string, ...content: Node[]): HTMLDialogElement {
  const close = h('button', { type: 'button', className: 'icon-button', ariaLabel: 'Sluiten' }, '×');
  const dialog = h('dialog', {}, h('div', { className: 'dialog-head' }, h('h2', {}, title), close), ...content);
  dialog.setAttribute('aria-label', title);
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function toast(message: string) {
  document.querySelector('.toast')?.remove();
  const element = h('div', { className: 'toast', role: 'status' }, message);
  document.body.append(element);
  setTimeout(() => element.remove(), 5000);
}

export const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Er ging iets mis.');
