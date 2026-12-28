import { errorText, openDialog, toast } from '../../app/dialog';
import { h } from '../../app/dom';
import type { Session } from '../../app/session';
import { moveTraining } from '../../data/actions';
import { getWeek, type PlannedTraining } from '../../data/read';
import { DAY_NAMES } from '../../domain/calendar';
import { categoryInfo, type Category } from '../../domain/categories';

const HEAVY: Category[] = ['interval', 'tempoloop', 'kracht', 'plyometrisch'];

export function openMove({ store }: Session, t: PlannedTraining, today: string) {
  const move = (target: number | null) => {
    try {
      store.update((doc) => moveTraining(doc, t.slot, target, today, new Date().toISOString()));
      toast(`Training staat nu op ${DAY_NAMES[target ?? t.slot.day]!.toLowerCase()}.`);
    } catch (error) {
      toast(errorText(error));
    }
    dialog.close();
  };
  const days = getWeek(store.document, t.slot.week, today).filter((d) => d.date >= today && d.day !== t.shownOn);
  const dialog = openDialog('Training verplaatsen',
    h('p', {}, days.length ? 'Kies een andere dag in deze week.' : 'Er zijn geen andere dagen meer over in deze week.'),
    ...days.map((d) => {
      const planned = d.trainings.map((x) => categoryInfo(x.category).label).join(', ');
      const heavy = HEAVY.includes(t.category) && d.trainings.some((x) => HEAVY.includes(x.category));
      return h('button', { type: 'button', className: 'step', onclick: () => move(d.day === t.slot.day ? null : d.day) },
        h('span', {}, h('strong', {}, DAY_NAMES[d.day]!), h('small', {}, `${planned || 'Vrij'}${heavy ? ' · let op: twee zware trainingen op één dag' : ''}`)));
    }));
}
