import info from '../../content/training-info.json';
import { openDialog } from '../../app/dialog';
import { h } from '../../app/dom';
import type { Session } from '../../app/session';
import { getProfile, type PlannedTraining } from '../../data/read';
import { categoryInfo } from '../../domain/categories';
import { formatPaceRange } from '../../domain/pace';
import { formatTime, parseTime } from '../../domain/time';

/** Waarom deze training, hoe voer je hem uit en waar komt het tempo vandaan. */
export function openInfo({ store }: Session, t: PlannedTraining) {
  const line = (label: string, text: string) => h('p', {}, h('strong', {}, `${label}: `), text);
  const { label } = categoryInfo(t.category);
  const text = t.category === 'rust' ? null : info[t.category];
  openDialog(label,
    ...(text ? [line('Doel', text.goal), line('Uitvoering', text.how), line('Hoeveel', text.amount)] : []),
    ...(t.quality ? paceLines(store, t.quality).map(([name, value]) => line(name, value)) : []));
}

function paceLines(store: Session['store'], { schema, target, correction }: NonNullable<PlannedTraining['quality']>): [string, string][] {
  const profile = getProfile(store.document)!;
  if (!schema || !target) return [['Tempo', profile.goalType === 'time' ? 'Voor deze training is een tempo per kilometer niet zinvol. Loop op gevoel: ongeveer een 7 à 8 op een schaal van 10.' : 'Je hebt geen tijdsdoel, dus er is geen richttempo. Loop op gevoel.']];
  const { seconds, count } = correction;
  return [
    ['Doeltempo', `${formatTime(parseTime(profile.targetTime) / profile.distanceKm)}/km voor ${profile.distanceKm.toLocaleString('nl-NL')} km in ${profile.targetTime}.`],
    ['Schematempo', `${formatPaceRange(schema)}, op basis van je doel${profile.pr10k ? ` en je 10 km-tijd van ${profile.pr10k}` : ''}.`],
    ['Evaluaties', !count ? 'Nog geen beoordelingen van dit soort training.'
      : `${seconds ? `${Math.abs(seconds)} seconden per km ${seconds > 0 ? 'rustiger' : 'sneller'}` : 'Geen aanpassing'}, op basis van je laatste ${count === 1 ? 'beoordeling' : `${count} beoordelingen`}.`],
    ['Jouw richttempo', `${formatPaceRange(target)}. De hele berekening vind je in het menu onder Mijn doel.`],
  ];
}
