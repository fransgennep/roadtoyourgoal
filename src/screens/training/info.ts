import info from '../../content/training-info.json';
import { openDialog } from '../../app/dialog';
import { h } from '../../app/dom';
import type { Session } from '../../app/session';
import { getProfile, type PlannedTraining } from '../../data/read';
import { categoryInfo } from '../../domain/categories';
import { isRaceLabel } from '../../domain/plan';
import { effortText, formatPaceRange, isSprint } from '../../domain/pace';
import { formatTime, parseTime } from '../../domain/time';
import { workoutGuide } from '../../domain/workouts';

/** Waarom deze training, hoe voer je hem uit en waar komt het tempo vandaan. */
export function openInfo({ store }: Session, t: PlannedTraining) {
  const line = (label: string, text: string) => h('p', {}, h('strong', {}, `${label}: `), text);
  if (isRaceLabel(t.label)) {
    openDialog('Wedstrijd', line('Doel', 'Laten zien wat je hebt opgebouwd.'), line('Uitvoering', 'Loop 10 tot 15 minuten rustig in. Loop het eerste kwart gelijkmatig en versnel pas als het nog goed voelt.'));
    return;
  }
  const { label } = categoryInfo(t.category);
  const text = t.category === 'rust' ? null : info[t.category];
  const guide = t.quality && workoutGuide(t.quality.title);
  openDialog(label,
    ...(text ? [line('Doel', text.goal), ...(guide ? [line('Uitvoering', `Loop 10 tot 15 minuten rustig in en uit. ${guide.how}`)] : [line('Uitvoering', text.how), line('Hoeveel', text.amount)])] : []),
    ...(t.quality ? paceLines(store, t.quality).map(([name, value]) => line(name, value)) : []));
}

function paceLines(store: Session['store'], quality: NonNullable<PlannedTraining['quality']>): [string, string][] {
  const { schema, target, correction } = quality, profile = getProfile(store.document)!;
  if (!schema || !target) return [['Inspanning', effortText(quality)], ['Waarom geen tempo', isSprint(quality.title) ? 'Zulke korte sprints zijn te kort voor een tempo per kilometer. Je horloge meet ze ook niet nauwkeurig.' : profile.goalType === 'time' ? 'Heuvelop zegt een tempo per kilometer niets.' : 'Je hebt geen tijdsdoel in je profiel.']];
  const { seconds, count } = correction;
  return [
    ['Doeltempo', `${formatTime(parseTime(profile.targetTime) / profile.distanceKm)}/km voor ${profile.distanceKm.toLocaleString('nl-NL')} km in ${profile.targetTime}.`],
    ['Schematempo', `${formatPaceRange(schema)}, op basis van je doel${profile.pr10k ? ` en je 10 km-tijd van ${profile.pr10k}` : ''}.`],
    ['Evaluaties', !count ? 'Nog geen beoordelingen van dit soort training.'
      : `${seconds ? `${Math.abs(seconds)} ${Math.abs(seconds) === 1 ? 'seconde' : 'seconden'} per km ${seconds > 0 ? 'rustiger' : 'sneller'}` : 'Geen aanpassing'}, op basis van je laatste ${count === 1 ? 'beoordeling' : `${count} beoordelingen`}.`],
    ['Jouw richttempo', `${formatPaceRange(target)}. De hele berekening vind je in het menu onder Mijn koers.`],
  ];
}
