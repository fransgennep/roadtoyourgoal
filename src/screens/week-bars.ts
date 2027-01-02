import { errorText } from '../app/dialog';
import { h } from '../app/dom';
import type { Session } from '../app/session';
import { getRunKm, type RunVolume } from '../data/read';

interface WeekBars {
  /** De huidige week, vanaf 1. */
  week: number;
  planned: number[];
  /** `null` als er niets bekend is, bijvoorbeeld bij een week die nog moet komen. */
  done: (number | null)[];
  /** Weken waarin een deel geschat is. */
  estimated?: boolean[];
  unit: string;
  /** Hoe een aantal eruitziet. */
  text: (value: number) => string;
  doneLabel: string;
}

/** Per week een balk met wat er gepland stond en wat er gedaan is. */
export function weekBars({ week, planned, done, estimated = [], unit, text, doneLabel }: WeekBars): Node[] {
  const max = Math.max(...planned, ...done.map((x) => x ?? 0), 1);
  const fill = (className: string, value: number) => {
    const bar = h('span', { className });
    bar.style.width = `${(value / max) * 100}%`;
    return bar;
  };
  return [
    h('p', { className: 'week-legend' }, h('span', { className: 'key-run' }), doneLabel, h('span', { className: 'key-plan' }), 'Gepland'),
    ...planned.map((value, i) => {
      // Een lopende week zonder resultaat is nog geen week van 0.
      const did = done[i] ?? null, started = i + 1 < week || !!did;
      return h('div', { className: `week-km${i + 1 === week ? ' current' : ''}` }, h('span', {}, `Week ${i + 1}`),
        h('span', { className: 'zone-bar' }, fill('week-fill', value), !!did && fill('week-run', did)),
        h('span', { className: 'zone-value' }, did === null && started && !value ? '–' : `${started ? `${did === null ? '–' : `${estimated[i] ? '± ' : ''}${text(did)}`} / ` : ''}${text(value)} ${unit}`));
    }),
  ];
}

/** Tekent met de gelopen kilometers per week. Gekoppelde Garmin-lopen komen erbij zodra ze geladen zijn. */
export function withRunKm(session: Session, today: string, draw: (runs: (RunVolume | null)[], note?: string) => HTMLElement): HTMLElement {
  const { garmin } = session;
  const show = (note?: string) => draw(getRunKm(session.store.document, today, garmin?.runKm ?? undefined), note);
  if (!garmin || garmin.runKm) return show();
  if (!navigator.onLine) return show('Zonder internet tellen gekoppelde Garmin-lopen niet mee.');
  const card = show('⌚ Kilometers uit Garmin laden…');
  garmin.service.linkedRuns().then((runs) => { garmin.runKm = runs; card.replaceWith(show()); }, (error) => card.replaceWith(show(errorText(error))));
  return card;
}
