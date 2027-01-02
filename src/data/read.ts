import type { Adventure } from '../domain/adventures';
import { currentWeek, isDate, slotDate } from '../domain/calendar';
import { categoryInfo, isCategory, isRestLabel, toCategory, type Category } from '../domain/categories';
import { plannedTitle, qualityKm } from '../domain/load';
import { qualityWorkout, type PaceRange, type QualityWorkout } from '../domain/pace';
import { readProfile } from '../domain/profile';
import { isRaceKind, type CalendarRace, type Race } from '../domain/race';
import { distanceFromLabel, isRun } from '../domain/kcal';
import { tally, weekStreak, type CountedTraining } from '../domain/rewards';
import { testDistance, type TestRun } from '../domain/test-run';
import type { Feedback, Profile, QualityType, Rating, Slot, WeekPlan } from '../domain/types';
import { isRaceDistance } from '../domain/workouts';
import qualityAlternatives from '../content/quality-alternatives.json';
import { decode, isObject, readKey, type UserDocument } from './document';
import { extraEntry, keys, oldMoveKeys, plannedEntry } from './keys';

export type Status = 'planned' | 'done' | 'skipped' | 'missed' | 'rest' | 'none';

export interface PlannedTraining {
  slot: Slot;
  category: Category;
  label: string;
  /** Alleen bij interval en tempo. */
  quality: QualityWorkout | null;
  /** Wat er oorspronkelijk gepland stond, als de gebruiker iets anders koos. */
  replaces: string | null;
  /** Dag (0 = maandag) waarop de training nu staat. */
  shownOn: number;
  status: Status;
}

export interface ExtraTraining {
  name: string;
  note: string;
  category: Category | null;
  completed: boolean;
  /** Alleen bij interval en tempo. */
  quality: QualityWorkout | null;
  result: Result;
}

/** Wat de gebruiker bij het afronden heeft ingevuld. */
export interface Result {
  km: number | null;
  rating: Rating | null;
  actualPace: string;
  treadmill: { speed: number | null; incline: number } | null;
  /** Het richttempo van dat moment. */
  target: PaceRange | null;
  note: string;
}

export interface DayView {
  day: number;
  date: string;
  /** Dag vóór de startdatum. */
  beforeStart: boolean;
  trainings: PlannedTraining[];
  extras: ExtraTraining[];
  status: Status;
}

export const QUALITY_TYPE: Partial<Record<Category, QualityType>> = { interval: 'interval', tempoloop: 'tempo' };

export function getProfile(doc: UserDocument): Profile | null {
  const profile = readProfile(doc.profile);
  return profile && { ...profile, tests: getTests(doc) };
}

/** Alle testlopen, oudste eerst. */
export const getTests = (doc: UserDocument): TestRun[] =>
  Object.keys(doc.results).sort().flatMap((key) => {
    const date = key.match(/^test-(\d{4}-\d{2}-\d{2})$/)?.[1], raw = date ? readKey(doc, key) : null;
    if (!date || !isObject(raw) || !(Number(raw.km) > 0) || !(Number(raw.seconds) > 0)) return [];
    return [{ date, km: Number(raw.km), seconds: Number(raw.seconds), place: raw.place === 'treadmill' ? 'treadmill' : 'road', incline: Number(raw.incline) || 0, allOut: raw.allOut !== false, note: String(raw.note ?? ''), use: raw.use !== false }];
  });

/** Het doel uit het profiel als wedstrijd, of `null` zonder wedstrijddatum. */
export const goalRace = (p: Profile | null): Race | null =>
  p?.raceDate ? { date: p.raceDate, name: p.raceTitle || 'Mijn doel', kind: p.terrain === 'trail' ? 'trail' : 'road', km: p.distanceKm, climb: null, note: p.goalType === 'time' ? `Doel: ${p.targetTime}` : '', result: '' } : null;

/** De wedstrijdkalender, eerste datum eerst. Het doel uit het profiel staat er vanzelf in. */
export function getRaces(doc: UserDocument): CalendarRace[] {
  const goal = goalRace(getProfile(doc)), goalDate = goal?.date, prefix = keys.race('');
  const races = Object.keys(doc.preferences).flatMap((key): CalendarRace[] => {
    const date = key.startsWith(prefix) ? key.slice(prefix.length) : '', raw = isDate(date) ? readKey(doc, key) : null;
    if (!isObject(raw) || date === goalDate) return [];
    return [{ date, name: String(raw.name ?? ''), kind: isRaceKind(raw.kind) ? raw.kind : 'other', km: Number(raw.km) || null, climb: Number(raw.climb) || null, note: String(raw.note ?? ''), result: String(raw.result ?? ''), goal: false }];
  });
  // De uitslag van het hoofddoel staat onder dezelfde datum.
  const saved = goal && readKey(doc, keys.race(goal.date));
  if (goal) races.push({ ...goal, result: isObject(saved) ? String(saved.result ?? '') : '', goal: true });
  return races.sort((a, b) => a.date.localeCompare(b.date));
}

export function storedWeek(doc: UserDocument, week: number): WeekPlan {
  const weeks = doc.trainingPlan?.frozenWeeks;
  const stored = isObject(weeks) ? weeks[week] : null;
  return Array.from({ length: 7 }, (_, d) => {
    const day = Array.isArray(stored) ? stored[d] : null;
    return Array.isArray(day) ? day.map(String) : [];
  });
}

/** De trainingssoorten van een week. v2 bewaart ze bij het schema; bij oudere schema's gelden de dagen uit het profiel. */
export function storedCategories(doc: UserDocument, profile: Profile, week: number): Category[] {
  const saved = doc.trainingPlan?.weekCategories;
  // Alleen geldig bij het schema waarvoor ze zijn vastgelegd; de oude app kan intussen een nieuw schema maken.
  const weeks = isObject(saved) && saved.generatedAt === doc.trainingPlan?.generatedAt ? saved.weeks : null;
  const stored = isObject(weeks) ? weeks[week] : null;
  return Array.isArray(stored) && stored.length === 7 && stored.every(isCategory) ? stored : profile.schedule;
}

export const isCompleted = (doc: UserDocument, slot: Slot) => readKey(doc, keys.completed(slot)) === true;
export const isSkipped = (doc: UserDocument, slot: Slot) => readKey(doc, keys.skipped(slot)) === true;

function toFeedback(raw: unknown): Feedback | null {
  if (!isObject(raw) || raw.saved !== true || !['green', 'orange', 'red'].includes(raw.rating as string)) return null;
  const interval = raw.runType ? raw.runType === 'interval' : raw.zone === 'I' || raw.zone === 'R';
  return { rating: raw.rating as Feedback['rating'], savedAt: String(raw.savedAt ?? ''), runType: interval ? 'interval' : 'tempo' };
}

export const getFeedback = (doc: UserDocument, slot: Slot) => toFeedback(readKey(doc, keys.feedback(slot)));

const readRange = (raw: unknown): PaceRange | null =>
  isObject(raw) && Number(raw.fast) > 0 && Number(raw.slow) > 0 ? { fast: Number(raw.fast), slow: Number(raw.slow) } : null;

function readResult(raw: unknown, km: number | null): Result {
  const saved = isObject(raw) && raw.saved === true ? raw : {};
  return {
    km,
    rating: toFeedback(raw)?.rating ?? null,
    actualPace: String(saved.actualPace ?? ''),
    treadmill: saved.place === 'treadmill' ? { speed: Number(saved.speed) || null, incline: Number(saved.incline) || 0 } : null,
    target: readRange(saved.target),
    note: String(saved.note ?? ''),
  };
}

export const getResult = (doc: UserDocument, slot: Slot) => readResult(readKey(doc, keys.feedback(slot)), getAdventure(doc).entries[plannedEntry(slot)]?.km ?? null);

export interface StrengthLog {
  exercise: string;
  sets: { reps: number; weight: number }[];
  note: string;
}

export function getStrengthLogs(doc: UserDocument, slot: Slot): StrengthLog[] {
  const raw = readKey(doc, keys.strengthLog(slot));
  if (!Array.isArray(raw)) return [];
  return raw.filter(isObject).map((x) => ({
    exercise: String(x.exercise ?? ''),
    sets: Array.isArray(x.sets) ? x.sets.filter(isObject).map((s) => ({ reps: Number(s.reps) || 0, weight: Number(s.weight) || 0 })) : [],
    note: String(x.note ?? ''),
  }));
}

/** Beoordelingen van geplande en extra trainingen. */
export const allFeedback = (doc: UserDocument): Feedback[] => [
  ...Object.keys(doc.results).filter((key) => key.startsWith('tempo-feedback-')).map((key) => readKey(doc, key)),
  ...Object.keys(doc.preferences).filter((key) => key.startsWith(keys.extras(''))).flatMap((key) => {
    const raw = readKey(doc, key);
    return Array.isArray(raw) ? raw.map((x) => (isObject(x) && x.completed === true ? x.result : null)) : [];
  }),
].map(toFeedback).filter((f) => f !== null);

export function getMove(doc: UserDocument, slot: Slot): number | null {
  for (const key of [keys.move(slot), ...oldMoveKeys(slot)]) {
    const raw = readKey(doc, key);
    const target = isObject(raw) ? raw.target : null;
    if (typeof target === 'number' && Number.isInteger(target) && target >= 0 && target <= 6 && target !== slot.day) return target;
  }
  return null;
}

export function getExtras(doc: UserDocument, date: string, profile: Profile | null = null, week = 1, feedback: Feedback[] = []): ExtraTraining[] {
  const raw = readKey(doc, keys.extras(date));
  if (!Array.isArray(raw)) return [];
  const { entries } = getAdventure(doc);
  return raw.map((x, i) => {
    const item = isObject(x) ? x : {};
    const category = toCategory(item.libraryType ?? item.category ?? item.name), type = category && QUALITY_TYPE[category];
    const result = readResult(item.result, entries[extraEntry(date, i)]?.km ?? null);
    const work = profile && type && item.libraryItem ? qualityWorkout(profile, week, type, feedback, String(item.libraryItem)) : null;
    return {
      name: String(item.name ?? 'Training'),
      note: String(item.note ?? ''),
      category,
      completed: item.completed === true,
      // Het tempo dat bij het toevoegen op de kaart kwam, blijft het doel.
      quality: work && { ...work, target: result.target ?? readRange(item.target) ?? work.target },
      result,
    };
  });
}

function plannedTraining(doc: UserDocument, profile: Profile, slot: Slot, storedLabel: string, category: Category, today: string, feedback: Feedback[]): PlannedTraining {
  let label = storedLabel, shownCategory = category, replaces: string | null = null;
  let quality: QualityWorkout | null = null;

  const type = QUALITY_TYPE[category];
  if (type) {
    const choice = readKey(doc, keys.runAlternative(slot));
    const alternative = isObject(choice) && choice.accepted === true ? qualityAlternatives[Number(choice.idx)] : undefined;
    const original = qualityWorkout(profile, slot.week, type, feedback, plannedTitle(storedLabel));
    quality = alternative ? qualityWorkout(profile, slot.week, type, feedback, alternative.name) : original;
    label = quality.title;
    if (alternative) replaces = original.title;
  }

  const swap = readKey(doc, keys.swap(slot));
  if (isObject(swap) && swap.label) {
    replaces = replaces ?? label;
    label = String(swap.label);
    shownCategory = toCategory(swap.type) ?? category;
    const swapType = QUALITY_TYPE[shownCategory];
    quality = swapType ? qualityWorkout(profile, slot.week, swapType, feedback, label) : null;
  }

  const shownOn = getMove(doc, slot) ?? slot.day;
  const status: Status =
    isCompleted(doc, slot) || getFeedback(doc, slot) ? 'done'
    : isSkipped(doc, slot) ? 'skipped'
    : slotDate(profile.startDate, { week: slot.week, day: shownOn }) < today ? 'missed'
    : 'planned';
  return { slot, category: shownCategory, label, quality, replaces, shownOn, status };
}

/** Alle geplande trainingen van een week, op hun oorspronkelijke dag. Rustdagen zitten er niet in. */
function weekTrainings(doc: UserDocument, profile: Profile, week: number, today: string, feedback: Feedback[]): PlannedTraining[] {
  const categories = storedCategories(doc, profile, week);
  return storedWeek(doc, week).flatMap((labels, day) => {
    const label = labels[0];
    if (!label?.trim() || isRestLabel(label)) return [];
    const category = categories[day]!;
    // Label en profiel spreken elkaar tegen na een profielwijziging zonder nieuw schema: volg dan het schema.
    return [plannedTraining(doc, profile, { week, day }, label, category === 'rust' ? guessCategory(label) : category, today, feedback)];
  });
}

/** De trainingen zoals ze in het schema staan, zonder vervangingen. */
export function originalWeek(doc: UserDocument, profile: Profile, week: number): { category: Category; label: string; quality: QualityWorkout | null }[] {
  const categories = storedCategories(doc, profile, week);
  return storedWeek(doc, week).flatMap(([label], day) => {
    if (!label?.trim() || isRestLabel(label)) return [];
    const category = categories[day] === 'rust' ? guessCategory(label) : categories[day]!, type = QUALITY_TYPE[category];
    return [{ category, label, quality: type ? qualityWorkout(profile, week, type, [], plannedTitle(label)) : null }];
  });
}

function guessCategory(label: string): Category {
  const text = label.toLowerCase();
  if (/run-walk|\bkm\b.*rustig/.test(text)) return 'duurloop';
  if (/wandel/.test(text)) return 'wandelen';
  if (/fiets/.test(text)) return 'fietsen';
  if (/plyometr/.test(text)) return 'plyometrisch';
  if (/video/.test(text)) return 'thuisvideo';
  if (/kracht/.test(text)) return 'kracht';
  return /× 5 min/.test(text) ? 'tempoloop' : 'interval';
}

/** De week zoals de gebruiker die ziet: met verplaatsingen, vervangingen en extra trainingen. */
export function getWeek(doc: UserDocument, week: number, today: string): DayView[] {
  const profile = getProfile(doc);
  if (!profile) return [];
  const feedback = allFeedback(doc), planned = weekTrainings(doc, profile, week, today, feedback);
  return Array.from({ length: 7 }, (_, day) => {
    const date = slotDate(profile.startDate, { week, day });
    const trainings = planned.filter((t) => t.shownOn === day);
    const extras = getExtras(doc, date, profile, week, feedback);
    const beforeStart = date < profile.startDate;
    return { day, date, beforeStart, trainings, extras, status: dayStatus(trainings, extras, date, today, beforeStart) };
  });
}

/** Een afgeronde extra training telt niet als vervanging van de geplande training. */
function dayStatus(trainings: PlannedTraining[], extras: ExtraTraining[], date: string, today: string, beforeStart: boolean): Status {
  if (trainings.length) {
    for (const status of ['missed', 'planned', 'skipped'] as const) if (trainings.some((t) => t.status === status)) return status;
    return 'done';
  }
  if (extras.length) return extras.some((x) => x.completed) ? 'done' : date < today ? 'missed' : 'planned';
  return beforeStart ? 'none' : 'rest';
}

const countedTrainings = (doc: UserDocument): CountedTraining[] => {
  const profile = getProfile(doc);
  return Array.from({ length: profile?.weeks ?? 0 }, (_, i) => weekTrainings(doc, profile!, i + 1, '', []).map((t) => ({ week: i + 1, done: t.status === 'done' }))).flat();
};

export const getTally = (doc: UserDocument) => tally(countedTrainings(doc));

/** Aantal weken op rij waarin alles uit het schema is gedaan. */
export const getWeekStreak = (doc: UserDocument, today: string) => weekStreak(countedTrainings(doc), getCurrentWeek(doc, today));

export function getAdventure(doc: UserDocument): Adventure {
  const raw = readKey(doc, keys.adventure);
  if (!isObject(raw)) return { enabled: true, startedAt: '', entries: {} };
  return { enabled: raw.enabled !== false, startedAt: String(raw.startedAt ?? ''), entries: isObject(raw.entries) ? (raw.entries as Adventure['entries']) : {} };
}

export interface MaxHeartRateChange {
  from: number;
  to: number;
  /** `false`: de gebruiker wilde deze meting niet overnemen. */
  used: boolean;
}

/** Hogere maximale hartslagen uit Garmin die al zijn afgehandeld, per activiteit. */
export function getMaxHeartRateChanges(doc: UserDocument): Record<string, MaxHeartRateChange> {
  const raw = readKey(doc, keys.maxHeartRate);
  return isObject(raw) ? (raw as Record<string, MaxHeartRateChange>) : {};
}

/** De startdatum waarmee het huidige schema is gemaakt. Die kan afwijken van het profiel zolang het schema niet is vernieuwd. */
export function planStart(doc: UserDocument): string | null {
  const made = decode(doc.trainingPlan?.profileFingerprint);
  return isObject(made) && isDate(made.startDate) ? made.startDate : getProfile(doc)?.startDate ?? null;
}

/** Staan er vanaf deze week nog snelle trainingen van de oude soort, zonder eigen lijst voor interval en tempoloop? */
export function hasOldWorkouts(doc: UserDocument, today: string): boolean {
  const profile = getProfile(doc);
  if (!profile || (profile.goalType === 'time' && isRaceDistance(profile.distanceKm)) || slotDate(profile.startDate, { week: profile.weeks, day: 6 }) < today) return false;
  for (let week = getCurrentWeek(doc, today); week <= profile.weeks; week++) if (storedWeek(doc, week).flat().some((label) => /stevig/.test(label))) return true;
  return false;
}

export const hasPlan = (doc: UserDocument) => !!doc.trainingPlan?.generatedAt;

/** Is het profiel gewijzigd sinds het schema is gemaakt? */
export function planIsOutdated(doc: UserDocument): boolean {
  const profile = getProfile(doc), made = decode(doc.trainingPlan?.profileFingerprint);
  if (!profile || !isObject(made)) return false;
  const now = planInput(profile);
  // Oudere schema's bewaren minder gegevens: vergelijk alleen wat er staat.
  return Object.entries(now).some(([key, value]) => key in made && JSON.stringify(made[key]) !== JSON.stringify(value));
}

/** De profielgegevens die bepalen hoe het schema eruitziet. */
export const planInput = ({ startDate, raceDate = '', goalType, weeks, schedule, distanceKm, targetTime, currentKm, longestKm }: Profile): Record<string, unknown> =>
  ({ startDate, raceDate, goalType, weeks, schedule: schedule.map((c) => [c]), distanceKm, targetTime, currentKm, longestKm });

/** Korte samenvatting van de coach: hoe ging het, en wat is de volgende training? */
export function getCoachFacts(doc: UserDocument, today: string) {
  const profile = getProfile(doc);
  if (!profile) return null;
  const trainings = Array.from({ length: profile.weeks }, (_, i) => getWeek(doc, i + 1, today)).flat()
    .flatMap((day) => day.trainings.map((training) => ({ date: day.date, training })));
  const recent = trainings.filter((x) => x.date <= today && (x.date < today || x.training.status === 'done')).slice(-4).reverse();
  return {
    recent: recent.length,
    recentDone: recent.filter((x) => x.training.status === 'done').length,
    lastRating: recent.map((x) => getFeedback(doc, x.training.slot)?.rating).find(Boolean) ?? null,
    next: trainings.find((x) => x.date >= today && x.training.status === 'planned') ?? null,
  };
}

export const getCurrentWeek = (doc: UserDocument, today: string) => {
  const profile = getProfile(doc);
  return profile ? currentWeek(profile.startDate, profile.weeks, today) : 1;
};

/** Moet of mag er bij het afronden een afstand worden ingevuld? */
export function distanceNeed(doc: UserDocument, category: Category): 'required' | 'optional' | 'none' {
  if (!categoryInfo(category).distance) return 'none';
  return getAdventure(doc).enabled ? 'required' : 'optional';
}

/** Gelopen kilometers in een week. `estimated`: bij een afgeronde loop ontbrak de afstand en is de geplande afstand gebruikt. */
export interface RunVolume {
  km: number;
  estimated: boolean;
}

/** De afstand die bij een geplande training hoort. Snelle trainingen inclusief in- en uitlopen. */
export const plannedKm = (profile: Profile, t: Pick<PlannedTraining, 'slot' | 'category' | 'label' | 'quality'>): number =>
  t.quality ? testDistance(t.quality.title) ?? qualityKm(profile, t.slot.week, t.quality.type, t.quality.title) : distanceFromLabel(t.category, t.label);

/**
 * Echt gelopen kilometers per schemaweek. Wandelen en fietsen tellen niet mee.
 * Per loop geldt de ingevulde afstand, anders die van de gekoppelde Garmin-loop (`linked`, per datum), anders de geplande.
 * `null` betekent onbekend: de week moet nog komen of er is niets bijgehouden.
 */
export function getRunKm(doc: UserDocument, today: string, linked: ReadonlyMap<string, number> = new Map()): (RunVolume | null)[] {
  const profile = getProfile(doc);
  if (!profile) return [];
  const tests = getTests(doc);
  return Array.from({ length: profile.weeks }, (_, i) => {
    const days = getWeek(doc, i + 1, today);
    if (days[0]!.date > today) return null;
    let km = 0, estimated = false, tracked = days[6]!.date >= today;
    for (const day of days) {
      const planned = day.trainings.filter((t) => isRun(t.category)), extras = day.extras.filter((x) => isRun(x.category) && x.completed);
      const done = [...planned.filter((t) => t.status === 'done').map((t) => ({ km: getResult(doc, t.slot).km, plan: plannedKm(profile, t) })), ...extras.map((x) => ({ km: x.result.km, plan: 0 }))];
      let garmin = linked.get(day.date) ?? 0;
      if (done.length || garmin || planned.some((t) => t.status === 'skipped')) tracked = true;
      for (const run of done) {
        if (run.km === null && !garmin) estimated = true;
        km += run.km ?? (garmin || run.plan);
        // Een gekoppelde loop hoort bij één training.
        if (run.km === null) garmin = 0;
      }
      // Zonder afgeronde loop telt wat er die dag aan Garmin gekoppeld is, of een losse testloop.
      if (!done.length) km += garmin || tests.filter((t) => t.date === day.date).reduce((sum, t) => sum + t.km, 0);
    }
    return tracked ? { km, estimated } : null;
  });
}

/** De snelle training in een week waar een testloop voor in de plaats kan komen; bij voorkeur de interval. */
export function testSlot(doc: UserDocument, week: number): (Slot & { category: Category }) | null {
  const open = getWeek(doc, week, '').flatMap((d) => d.trainings).filter((t) => t.quality && t.status === 'planned');
  const found = open.find((t) => t.category === 'interval') ?? open[0];
  return found ? { ...found.slot, category: found.category } : null;
}
