import { currentWeek, slotDate } from '../domain/calendar';
import type { Category } from '../domain/categories';
import { parseStructure } from '../domain/garmin/blocks';
import { plannedTitle } from '../domain/load';
import { qualityWorkout } from '../domain/pace';
import type { Slot } from '../domain/types';
import { setAutoSwap } from './actions';
import { isObject, readKey, type UserDocument } from './document';
import { keys } from './keys';
import { RUN_TYPE, libraryItems, sameTitle, type Library } from './library';
import { QUALITY_TYPE, getMove, getProfile, isCompleted, isSkipped, storedCategories, storedWeek } from './read';

/** Minuten werk, om trainingen op zwaarte te vergelijken. Vijf minuten per kilometer is een schatting. */
function minutes(title: string): number {
  const plan = parseStructure(title);
  return plan ? (plan.repeats * (plan.seconds ?? (plan.metres! / 1000) * 300)) / 60 : 20;
}

const isHill = (title: string) => /heuvel/i.test(title);

/** De ingeschakelde training die qua zwaarte het dichtst in de buurt komt. */
export function closestTraining(original: string, choices: readonly string[]): string | null {
  const alike = choices.filter((x) => isHill(x) === isHill(original));
  const distance = (x: string) => Math.abs(minutes(x) - minutes(original));
  return [...(alike.length ? alike : choices)].sort((a, b) => distance(a) - distance(b))[0] ?? null;
}

/**
 * Zorgt dat uitgezette trainingen niet meer in het schema staan. Vanaf vandaag worden ze vervangen door een
 * training die er het meest op lijkt. Wat de gebruiker zelf koos of al deed, blijft staan; weer aanzetten
 * draait de vervanging terug.
 */
export function applyLibrary(doc: UserDocument, library: Library, today: string, now: string): UserDocument {
  const profile = getProfile(doc);
  if (!profile || !doc.trainingPlan?.generatedAt) return doc;
  let next = doc;
  for (let week = currentWeek(profile.startDate, profile.weeks, today); week <= profile.weeks; week++) {
    const categories = storedCategories(doc, profile, week);
    storedWeek(doc, week).forEach((labels, day) => {
      const slot: Slot = { week, day }, category = categories[day]!;
      const original = originalTitle(slot, category, labels[0]);
      if (!original || isCompleted(doc, slot) || isSkipped(doc, slot)) return;
      if (slotDate(profile.startDate, { week, day: getMove(doc, slot) ?? day }) < today) return;
      const swap = readKey(doc, keys.swap(slot)), alternative = readKey(doc, keys.runAlternative(slot));
      const automatic = isObject(swap) && swap.auto === true;
      if ((swap && !automatic) || (isObject(alternative) && alternative.accepted === true)) return;

      const items = libraryItems(doc, library, category);
      const known = items.find((x) => sameTitle(x.name, original));
      const enabled = items.filter((x) => x.enabled).map((x) => x.name);
      const allowed = known ? known.enabled : !!RUN_TYPE[category];
      const replacement = allowed ? null : closestTraining(original, enabled);
      if (replacement && !(automatic && swap.label === replacement)) next = setAutoSwap(next, slot, { type: category, label: replacement, original }, now);
      else if (!replacement && automatic) next = setAutoSwap(next, slot, null, now);
    });
  }
  return next;

  function originalTitle(slot: Slot, category: Category, label: string | undefined): string | null {
    const type = QUALITY_TYPE[category];
    if (type) return label ? qualityWorkout(profile!, slot.week, type, [], plannedTitle(label)).title : null;
    return category === 'wandelen' || category === 'fietsen' ? (label ?? null) : null;
  }
}
