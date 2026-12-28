import { parseDistance } from '../domain/adventures';
import { currentWeek, isDate, slotDate } from '../domain/calendar';
import { categoryInfo, type Category } from '../domain/categories';
import { generateWeek, type ActivityOptions } from '../domain/plan';
import { validateProfile } from '../domain/profile';
import type { RewardSettings } from '../domain/rewards';
import { parseTime } from '../domain/time';
import type { Profile, Rating, Slot } from '../domain/types';
import { decode, isObject, readKey, type UserDocument } from './document';
import { isProgressKey, isResultKey, keys, oldMoveKeys } from './keys';
import { QUALITY_TYPE, getAdventure, getProfile, isCompleted, planInput, storedCategories, storedWeek } from './read';

/**
 * Alles wat een gebruiker kan wijzigen. Elke actie krijgt het huidige document en geeft een nieuw
 * document terug; bij ongeldige invoer volgt een fout met een melding voor de gebruiker.
 * Opslaan en synchroniseren doet de store.
 */
export class InputError extends Error {}

function write(doc: UserDocument, changes: Record<string, unknown>): UserDocument {
  const results = { ...doc.results }, preferences = { ...doc.preferences };
  for (const [key, value] of Object.entries(changes)) {
    // Een sleutel staat nooit op twee plekken.
    delete results[key];
    delete preferences[key];
    if (value !== undefined) (isResultKey(key) ? results : preferences)[key] = JSON.stringify(value);
  }
  return { ...doc, results, preferences };
}

function requireProfile(doc: UserDocument): Profile {
  const profile = getProfile(doc);
  if (!profile) throw new InputError('Vul eerst je profiel in.');
  return profile;
}

const plannedEntry = ({ week, day }: Slot) => `planned-${week}-${day}-0`;
const extraEntry = (date: string, index: number) => `extra-${date}-${index}`;

function setDistance(doc: UserDocument, id: string, category: Category, km: number | null, now: string): UserDocument {
  const adventure = getAdventure(doc);
  const entries = { ...adventure.entries };
  if (km === null) {
    if (!(id in entries)) return doc;
    delete entries[id];
  } else entries[id] = { km, category, recordedAt: now };
  return write(doc, { [keys.adventure]: { ...adventure, startedAt: adventure.startedAt || now, entries } });
}

/** Bij wandelen, fietsen en hardlopen is een afstand nodig zolang de gebruiker meedoet aan Adventures. */
function checkedDistance(doc: UserDocument, category: Category, km: string | number | undefined): number | null {
  if (!getAdventure(doc).enabled || !categoryInfo(category).distance) return null;
  const parsed = km === undefined ? null : parseDistance(km);
  if (parsed === null) throw new InputError('Vul een geldige afstand groter dan 0 km in.');
  return parsed;
}

export function completeTraining(doc: UserDocument, slot: Slot, category: Category, km: string | number | undefined, now: string) {
  const distance = checkedDistance(doc, category, km);
  const next = write(doc, { [keys.completed(slot)]: true, [keys.skipped(slot)]: undefined });
  return distance === null ? next : setDistance(next, plannedEntry(slot), category, distance, now);
}

export function reopenTraining(doc: UserDocument, slot: Slot, now: string) {
  const next = write(doc, { [keys.completed(slot)]: undefined, [keys.feedback(slot)]: undefined });
  return setDistance(next, plannedEntry(slot), 'duurloop', null, now);
}

export function skipTraining(doc: UserDocument, slot: Slot, skipped: boolean) {
  if (skipped && isCompleted(doc, slot)) throw new InputError('Maak eerst de voltooiing ongedaan.');
  return write(doc, { [keys.skipped(slot)]: skipped || undefined });
}

/** Nog een keer dezelfde beoordeling kiezen maakt hem ongedaan. */
export function rateTraining(doc: UserDocument, slot: Slot, category: Category, rating: Rating, actualPace: string, now: string) {
  const runType = QUALITY_TYPE[category];
  if (!runType) throw new InputError('Alleen interval- en tempotrainingen krijgen een beoordeling.');
  const pace = actualPace.trim(), actualPaceSeconds = parseTime(pace);
  if (pace && !actualPaceSeconds) throw new InputError('Gebruik m:ss, bijvoorbeeld 3:50.');
  const raw = readKey(doc, keys.feedback(slot));
  const previous = isObject(raw) && raw.saved === true ? raw : null;
  const completedBeforeRating = previous ? previous.completedBeforeRating === true : isCompleted(doc, slot);
  if (previous?.rating === rating) {
    return write(doc, { [keys.feedback(slot)]: undefined, [keys.completed(slot)]: completedBeforeRating || undefined });
  }
  return write(doc, {
    [keys.feedback(slot)]: { rating, saved: true, savedAt: now, actualPace: pace, actualPaceSeconds, zone: runType === 'interval' ? 'I' : 'T', runType, completedBeforeRating },
    [keys.completed(slot)]: true,
  });
}

/** `target` is `null` om de training terug te zetten. */
export function moveTraining(doc: UserDocument, slot: Slot, target: number | null, today: string, now: string) {
  const cleared = Object.fromEntries(oldMoveKeys(slot).map((key) => [key, undefined]));
  if (target === null || target === slot.day) return write(doc, { ...cleared, [keys.move(slot)]: undefined });
  if (isCompleted(doc, slot)) throw new InputError('Een afgeronde training kun je niet verplaatsen.');
  const date = slotDate(requireProfile(doc).startDate, { week: slot.week, day: target });
  if (!Number.isInteger(target) || target < 0 || target > 6 || date < today) throw new InputError('Kies vandaag of een latere dag in dezelfde week.');
  return write(doc, { ...cleared, [keys.move(slot)]: { target, updatedAt: now } });
}

export function swapTraining(doc: UserDocument, slot: Slot, choice: { type: Category; label: string } | null, now: string) {
  if (isCompleted(doc, slot)) throw new InputError('Een afgeronde training kun je niet vervangen.');
  const original = storedWeek(doc, slot.week)[slot.day]?.[0] ?? '';
  return write(doc, { [keys.swap(slot)]: choice ? { ...choice, original, chosenAt: now } : undefined });
}

export const chooseQualityAlternative = (doc: UserDocument, slot: Slot, index: number | null) =>
  write(doc, { [keys.runAlternative(slot)]: index === null ? undefined : { idx: index, accepted: true } });

export const setExerciseVariant = (doc: UserDocument, kind: string, slot: Slot, variant: number) =>
  write(doc, { [keys.exerciseVariant(kind, slot)]: variant > 0 ? variant : undefined });

const rawExtras = (doc: UserDocument, date: string): Record<string, unknown>[] => {
  const raw = readKey(doc, keys.extras(date));
  return Array.isArray(raw) ? raw.filter(isObject) : [];
};

export const addExtra = (doc: UserDocument, date: string, extra: { name: string; note?: string; libraryType?: Category; [field: string]: unknown }) => {
  if (!extra.name.trim()) throw new InputError('Geef de training een naam.');
  return write(doc, { [keys.extras(date)]: [...rawExtras(doc, date), { ...extra, completed: false }] });
};

export function completeExtra(doc: UserDocument, date: string, index: number, category: Category | null, completed: boolean, km: string | number | undefined, now: string) {
  const items = rawExtras(doc, date);
  if (!items[index]) throw new InputError('Deze training bestaat niet meer.');
  const distance = completed && category ? checkedDistance(doc, category, km) : null;
  const next = write(doc, { [keys.extras(date)]: items.map((x, i) => (i === index ? { ...x, completed } : x)) });
  return completed && distance === null ? next : setDistance(next, extraEntry(date, index), category ?? 'rust', distance, now);
}

export function removeExtra(doc: UserDocument, date: string, index: number) {
  const items = rawExtras(doc, date).filter((_, i) => i !== index);
  const adventure = getAdventure(doc);
  // Afstanden horen bij een volgnummer: schuif de latere een plek op.
  const entries = Object.fromEntries(Object.entries(adventure.entries).flatMap(([id, entry]) => {
    if (!id.startsWith(`extra-${date}-`)) return [[id, entry]];
    const i = Number(id.slice(`extra-${date}-`.length));
    return i === index ? [] : [[i > index ? extraEntry(date, i - 1) : id, entry]];
  }));
  const next = write(doc, { [keys.extras(date)]: items.length ? items : undefined });
  return Object.keys(adventure.entries).length ? write(next, { [keys.adventure]: { ...adventure, entries } }) : next;
}

export function setAdventureEnabled(doc: UserDocument, enabled: boolean, now: string) {
  const adventure = getAdventure(doc);
  return write(doc, { [keys.adventure]: { ...adventure, startedAt: adventure.startedAt || now, enabled } });
}

export function saveWeight(doc: UserDocument, date: string, weight: number | null, now: string) {
  if (!isDate(date)) throw new InputError('Ongeldige datum.');
  if (weight !== null && !(weight >= 20 && weight <= 400)) throw new InputError('Controleer het gewicht.');
  const raw = readKey(doc, keys.healthcheck);
  const all = isObject(raw) ? raw : {};
  const previous = isObject(all[date]) ? all[date] : {};
  return write(doc, { [keys.healthcheck]: { ...all, [date]: { ...previous, weight, saved: true, recordedAt: now } } });
}

export function saveTest(doc: UserDocument, week: number, time: string, note: string) {
  if (time && !/^\d{1,2}:[0-5]\d$/.test(time)) throw new InputError('Gebruik tijd als mm:ss, bijvoorbeeld 11:45.');
  return write(doc, { [keys.test(week)]: { time, note } });
}

export function saveRewardSettings(doc: UserDocument, settings: RewardSettings) {
  if (settings.levels[0]?.xp !== 0 || settings.levels.some((l, i) => i > 0 && l.xp <= settings.levels[i - 1]!.xp)) {
    throw new InputError('XP-grenzen moeten bij 0 beginnen en steeds oplopen.');
  }
  const raw = readKey(doc, keys.rewardSettings);
  return write(doc, { [keys.rewardSettings]: { ...(isObject(raw) ? raw : {}), ...settings } });
}

const toStoredProfile = (doc: UserDocument, profile: Profile) => ({ ...doc.profile, ...profile, schedule: profile.schedule.map((c) => [c]) });

/** Bewaart het profiel. Het bestaande schema verandert pas na `generatePlan`. */
export function saveProfile(doc: UserDocument, profile: Profile, required: readonly Category[] = []): UserDocument {
  const problem = validateProfile(profile, required);
  if (problem) throw new InputError(problem);
  const old = getProfile(doc);
  let trainingPlan = doc.trainingPlan;
  if (old && trainingPlan && isObject(trainingPlan.frozenWeeks)) {
    // Leg vast welke soorten bij de bestaande weken hoorden, zodat die niet mee veranderen met het profiel.
    const weeks = Object.fromEntries(Object.keys(trainingPlan.frozenWeeks).map((w) => [w, storedCategories(doc, old, Number(w))]));
    // Onthoud ook met welk profiel het schema is gemaakt; oudere schema's missen dat geheel of gedeeltelijk.
    const made = decode(trainingPlan.profileFingerprint);
    const profileFingerprint = JSON.stringify({ ...planInput(old), ...(isObject(made) ? made : {}) });
    trainingPlan = { ...trainingPlan, profileFingerprint, weekCategories: { generatedAt: trainingPlan.generatedAt, weeks } };
  }
  return { ...doc, trainingPlan, profile: toStoredProfile(doc, profile) };
}

export type GenerateMode = 'future' | 'all';

/**
 * Maakt een nieuw schema. Eerst wordt het hele schema berekend; pas als dat lukt verandert er iets.
 * - `future`: eerdere weken en alle voortgang blijven staan, vanaf deze week komt er een nieuw schema.
 * - `all`: alles opnieuw, voortgang wordt gewist. Profiel en instellingen blijven.
 */
export function generatePlan(doc: UserDocument, mode: GenerateMode, today: string, now: string, activities?: ActivityOptions): UserDocument {
  const profile = requireProfile(doc);
  const problem = validateProfile(profile);
  if (problem) throw new InputError(problem);
  const hasPlan = !!doc.trainingPlan?.generatedAt;
  const from = mode === 'future' && hasPlan ? currentWeek(profile.startDate, profile.weeks, today) : 1;

  const frozenWeeks: Record<string, unknown> = {}, categories: Record<string, Category[]> = {};
  for (let week = 1; week <= profile.weeks; week++) {
    const keep = week < from;
    frozenWeeks[week] = keep ? storedWeek(doc, week) : generateWeek(profile, week, now, activities);
    categories[week] = keep ? storedCategories(doc, profile, week) : profile.schedule;
  }
  const trainingPlan = {
    ...doc.trainingPlan, frozenWeeks, weekCategories: { generatedAt: now, weeks: categories }, generatedAt: now, generationMode: mode,
    profileFingerprint: JSON.stringify(planInput(profile)),
  };
  const next = { ...doc, trainingPlan };
  return mode === 'all' ? clearProgress(next, now) : next;
}

function clearProgress(doc: UserDocument, now: string): UserDocument {
  const settingsOnly = (values: Record<string, unknown>) => Object.fromEntries(Object.entries(values).filter(([key]) => !isProgressKey(key)));
  const { enabled } = getAdventure(doc);
  return write({ ...doc, results: settingsOnly(doc.results), preferences: settingsOnly(doc.preferences) },
    { [keys.adventure]: { enabled, startedAt: now, entries: {} } });
}
