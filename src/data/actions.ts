import { parseDistance } from '../domain/adventures';
import { currentWeek, isDate, slotDate, weekOf } from '../domain/calendar';
import type { Category } from '../domain/categories';
import { generateWeek, weekCategories, type ActivityOptions } from '../domain/plan';
import { validateProfile } from '../domain/profile';
import type { Race } from '../domain/race';
import { formatTime, parseTime } from '../domain/time';
import type { PaceRange } from '../domain/pace';
import { MAX_INCLINE, paceOf } from '../domain/treadmill';
import { testTitle, type TestRun } from '../domain/test-run';
import type { Profile, Rating, Slot } from '../domain/types';
import { decode, isObject, readKey, type UserDocument } from './document';
import { extraEntry, isProgressKey, isResultKey, isWorthKeeping, keys, oldMoveKeys, parseSlotKey, plannedEntry } from './keys';
import { archiveKcal, archivedEntry, renameKcal, syncKcal } from './kcal';
import { QUALITY_TYPE, distanceNeed, getAdventure, getMaxHeartRateChanges, getMove, getProfile, goalRace, getStrengthLogs, isCompleted, planInput, planStart, storedCategories, storedWeek, testSlot, type MaxHeartRateChange, type StrengthLog } from './read';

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

function setDistance(doc: UserDocument, id: string, category: Category, km: number | null, now: string): UserDocument {
  const adventure = getAdventure(doc);
  const entries = { ...adventure.entries };
  if (km === null) {
    if (!(id in entries)) return doc;
    delete entries[id];
  } else entries[id] = { km, category, recordedAt: now };
  return write(doc, { [keys.adventure]: { ...adventure, startedAt: adventure.startedAt || now, entries } });
}

/** Bij wandelen, fietsen en hardlopen is een afstand nodig zolang de gebruiker meedoet aan Adventures. Anders mag het, voor de weekomvang en de kcal. */
function checkedDistance(doc: UserDocument, category: Category, km: string | number | undefined): number | null {
  const need = distanceNeed(doc, category);
  if (need === 'none' || (need === 'optional' && !String(km ?? '').trim())) return null;
  const parsed = km === undefined ? null : parseDistance(km);
  if (parsed === null) throw new InputError('Vul een geldige afstand groter dan 0 km in.');
  return parsed;
}

export interface TrainingResult {
  km?: string | number;
  /** Alleen bij interval en tempo. Bepaalt mee hoe zwaar volgende trainingen worden. */
  rating?: Rating | null;
  actualPace?: string;
  /** Op de loopband: snelheid in km/u en helling in procenten. Het tempo volgt dan uit de snelheid. */
  treadmill?: { speed: number | null; incline: number } | null;
  note?: string;
  /** Het richttempo van dat moment. Door de beoordeling schuift het daarna op. */
  target?: PaceRange | null;
}

/** Controleert een beoordeling en maakt er de vorm van waarin hij wordt bewaard. */
function checkedFeedback(category: Category | null, result: TrainingResult, now: string) {
  const runType = category && QUALITY_TYPE[category];
  if (!runType) return undefined;
  const belt = result.treadmill ?? null, note = result.note?.trim() ?? '';
  if (belt && belt.speed !== null && !(belt.speed >= 5 && belt.speed <= 28)) throw new InputError('Vul een snelheid in van 5 tot 28 km/u.');
  if (belt && !(belt.incline >= 0 && belt.incline <= MAX_INCLINE)) throw new InputError(`Vul een helling in van 0 tot ${MAX_INCLINE}%.`);
  const actualPace = belt ? (belt.speed ? formatTime(paceOf(belt.speed)) : '') : result.actualPace?.trim() ?? '', actualPaceSeconds = parseTime(actualPace);
  if (actualPace && !actualPaceSeconds) throw new InputError('Gebruik voor je tempo m:ss, bijvoorbeeld 3:50.');
  if (!result.rating) {
    if (actualPace || note) throw new InputError('Kies ook hoe zwaar de training was.');
    return undefined;
  }
  return {
    rating: result.rating, saved: true, savedAt: now, actualPace, actualPaceSeconds, note, zone: runType === 'interval' ? 'I' : 'T', runType,
    ...(belt ? { place: 'treadmill', speed: belt.speed, incline: belt.incline } : {}),
    ...(result.target ? { target: result.target } : {}),
  };
}

/** Rondt een training af, of past het resultaat van een afgeronde training aan. */
export function finishTraining(doc: UserDocument, slot: Slot, category: Category, result: TrainingResult, now: string) {
  const distance = checkedDistance(doc, category, result.km);
  const next = write(doc, { [keys.completed(slot)]: true, [keys.skipped(slot)]: undefined, [keys.feedback(slot)]: checkedFeedback(category, result, now) });
  return syncKcal(distance === null ? next : setDistance(next, plannedEntry(slot), category, distance, now));
}

export function reopenTraining(doc: UserDocument, slot: Slot, now: string) {
  const next = write(doc, { [keys.completed(slot)]: undefined, [keys.feedback(slot)]: undefined });
  return syncKcal(setDistance(next, plannedEntry(slot), 'duurloop', null, now));
}

export function skipTraining(doc: UserDocument, slot: Slot, skipped: boolean) {
  if (skipped && isCompleted(doc, slot)) throw new InputError('Maak eerst de voltooiing ongedaan.');
  return write(doc, { [keys.skipped(slot)]: skipped || undefined });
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

/** Vervangt de training door een andere soort. `null` zet de oorspronkelijke training terug. */
export function swapTraining(doc: UserDocument, slot: Slot, choice: { type: Category; label: string } | null, now: string) {
  if (isCompleted(doc, slot)) throw new InputError('Een afgeronde training kun je niet vervangen.');
  const original = storedWeek(doc, slot.week)[slot.day]?.[0] ?? '';
  return write(doc, { [keys.swap(slot)]: choice ? { ...choice, original, chosenAt: now } : undefined, [keys.runAlternative(slot)]: undefined });
}

/** Kiest een andere interval- of tempotraining met een vergelijkbare belasting. */
export function chooseQualityAlternative(doc: UserDocument, slot: Slot, index: number) {
  if (isCompleted(doc, slot)) throw new InputError('Een afgeronde training kun je niet vervangen.');
  return write(doc, { [keys.runAlternative(slot)]: { idx: index, accepted: true }, [keys.swap(slot)]: undefined });
}

/** Elke variant geeft een andere selectie oefeningen of video; 0 is de standaard. */
export const setExerciseVariant = (doc: UserDocument, kind: string, slot: Slot, variant: number) =>
  write(doc, { [keys.exerciseVariant(kind, slot)]: variant > 0 ? variant : undefined });

export function addStrengthLog(doc: UserDocument, slot: Slot, log: StrengthLog) {
  if (!log.exercise.trim()) throw new InputError('Kies een oefening.');
  if (!log.sets.length || log.sets.some((s) => !(s.reps > 0) || !(s.weight >= 0))) throw new InputError('Vul bij elke set het aantal herhalingen in.');
  return write(doc, { [keys.strengthLog(slot)]: [...getStrengthLogs(doc, slot), log] });
}

export function removeStrengthLog(doc: UserDocument, slot: Slot, index: number) {
  const logs = getStrengthLogs(doc, slot).filter((_, i) => i !== index);
  return write(doc, { [keys.strengthLog(slot)]: logs.length ? logs : undefined });
}

const rawExtras = (doc: UserDocument, date: string): Record<string, unknown>[] => {
  const raw = readKey(doc, keys.extras(date));
  return Array.isArray(raw) ? raw.filter(isObject) : [];
};

export const addExtra = (doc: UserDocument, date: string, extra: { name: string; note?: string; libraryType?: Category; [field: string]: unknown }) => {
  if (!extra.name.trim()) throw new InputError('Geef de training een naam.');
  return write(doc, { [keys.extras(date)]: [...rawExtras(doc, date), { ...extra, completed: false }] });
};

function changeExtra(doc: UserDocument, date: string, index: number, changes: Record<string, unknown>) {
  const items = rawExtras(doc, date);
  if (!items[index]) throw new InputError('Deze training bestaat niet meer.');
  return write(doc, { [keys.extras(date)]: items.map((x, i) => (i === index ? { ...x, ...changes } : x)) });
}

/** Rondt een extra training af, of past het resultaat ervan aan. */
export function finishExtra(doc: UserDocument, date: string, index: number, category: Category | null, result: TrainingResult, now: string) {
  const distance = category ? checkedDistance(doc, category, result.km) : null;
  const next = changeExtra(doc, date, index, { completed: true, result: checkedFeedback(category, result, now) });
  return syncKcal(distance === null ? next : setDistance(next, extraEntry(date, index), category!, distance, now));
}

export const reopenExtra = (doc: UserDocument, date: string, index: number, now: string) =>
  syncKcal(setDistance(changeExtra(doc, date, index, { completed: false, result: undefined }), extraEntry(date, index), 'rust', null, now));

export function removeExtra(doc: UserDocument, date: string, index: number) {
  const items = rawExtras(doc, date).filter((_, i) => i !== index);
  const adventure = getAdventure(doc);
  // Afstanden en kcal horen bij een volgnummer: schuif de latere een plek op.
  const rename = (id: string) => {
    if (!id.startsWith(`extra-${date}-`)) return id;
    const i = Number(id.slice(`extra-${date}-`.length));
    return i === index ? null : i > index ? extraEntry(date, i - 1) : id;
  };
  const entries = Object.fromEntries(Object.entries(adventure.entries).flatMap(([id, entry]) => { const to = rename(id); return to === null ? [] : [[to, entry]]; }));
  const next = write(renameKcal(doc, rename), { [keys.extras(date)]: items.length ? items : undefined });
  return syncKcal(Object.keys(adventure.entries).length ? write(next, { [keys.adventure]: { ...adventure, entries } }) : next);
}

export function setAdventureEnabled(doc: UserDocument, enabled: boolean, now: string) {
  const adventure = getAdventure(doc);
  return write(doc, { [keys.adventure]: { ...adventure, startedAt: adventure.startedAt || now, enabled } });
}

export function saveTest(doc: UserDocument, { date, ...run }: TestRun, today: string, replaces?: string) {
  if (!isDate(date) || date > today) throw new InputError('Kies een datum tot en met vandaag.');
  const pace = run.seconds / run.km;
  if (!(pace >= 140 && pace <= 900)) throw new InputError('Controleer je tijd. Gebruik mm:ss, bijvoorbeeld 11:40.');
  if (run.place === 'treadmill' && !(run.incline >= 0 && run.incline <= 10)) throw new InputError('Vul een helling in van 0 tot 10%.');
  return syncKcal(write(doc, { ...(replaces && replaces !== date ? { [keys.test(replaces)]: undefined } : {}), [keys.test(date)]: { ...run, incline: run.place === 'treadmill' ? run.incline : 0, note: run.note.trim() } }));
}

export const removeTest = (doc: UserDocument, date: string) => syncKcal(write(doc, { [keys.test(date)]: undefined }));

/** Zet een testloop op de plek van de interval- of tempotraining in die week. */
export function planTest(doc: UserDocument, week: number, km: number, now: string) {
  const slot = testSlot(doc, week);
  if (!slot) throw new InputError('In die week staat geen interval of tempoloop meer open.');
  return swapTraining(doc, slot, { type: slot.category, label: testTitle(km) }, now);
}

/** Bewaart een wedstrijd. `replaces` is de oude datum als die is veranderd. */
export function saveRace(doc: UserDocument, { date, ...race }: Race, replaces?: string) {
  if (!race.name.trim()) throw new InputError('Geef de wedstrijd een naam.');
  if (!isDate(date)) throw new InputError('Kies een datum.');
  if (getProfile(doc)?.raceDate === date) throw new InputError('Op deze dag staat je hoofddoel al. Dat pas je aan in je profiel.');
  if (date !== replaces && readKey(doc, keys.race(date))) throw new InputError('Op deze dag staat al een wedstrijd.');
  if (race.km !== null && !(race.km > 0 && race.km <= 1000)) throw new InputError('Vul een afstand in van 0 tot 1000 km, of laat het veld leeg.');
  if (race.climb !== null && !(race.climb >= 0 && race.climb <= 30_000)) throw new InputError('Vul hele hoogtemeters in, bijvoorbeeld 1600, of laat het veld leeg.');
  return write(doc, { ...(replaces && replaces !== date ? { [keys.race(replaces)]: undefined } : {}), [keys.race(date)]: { ...race, name: race.name.trim(), note: race.note.trim(), result: race.result.trim() } });
}

/** De uitslag van het hoofddoel. De wedstrijd zelf volgt uit het profiel. */
export function saveGoalResult(doc: UserDocument, result: string) {
  const race = goalRace(getProfile(doc));
  if (!race) throw new InputError('Er staat geen wedstrijddatum in je profiel.');
  const { date, ...rest } = race;
  return write(doc, { [keys.race(date)]: { ...rest, result: result.trim() } });
}

/** Een gelopen hoofddoel blijft in de kalender staan als het profiel een ander doel krijgt. */
function keepOldGoal(doc: UserDocument, next: Profile, today: string): UserDocument {
  const race = goalRace(getProfile(doc));
  if (!race || race.date > today || race.date === next.raceDate || readKey(doc, keys.race(race.date))) return doc;
  const { date, ...rest } = race;
  return write(doc, { [keys.race(date)]: rest });
}

export const removeRace = (doc: UserDocument, date: string) => write(doc, { [keys.race(date)]: undefined });

export const saveMaxHeartRateChange = (doc: UserDocument, activity: string, change: MaxHeartRateChange) =>
  write(doc, { [keys.maxHeartRate]: { ...getMaxHeartRateChanges(doc), [activity]: change } });

const toStoredProfile = (doc: UserDocument, { tests: _, ...profile }: Profile) => ({ ...doc.profile, ...profile, schedule: profile.schedule.map((c) => [c]) });

/** Bewaart het profiel. Het bestaande schema verandert pas na `generatePlan`. Met `today` blijft een gelopen hoofddoel in de kalender. */
export function saveProfile(current: UserDocument, profile: Profile, required: readonly Category[] = [], today = ''): UserDocument {
  const problem = validateProfile(profile, required);
  if (problem) throw new InputError(problem);
  const doc = keepOldGoal(current, profile, today), old = getProfile(doc);
  let trainingPlan = doc.trainingPlan;
  if (old && trainingPlan && isObject(trainingPlan.frozenWeeks)) {
    // Leg vast welke soorten bij de bestaande weken hoorden, zodat die niet mee veranderen met het profiel.
    const weeks = Object.fromEntries(Object.keys(trainingPlan.frozenWeeks).map((w) => [w, storedCategories(doc, old, Number(w))]));
    // Onthoud ook met welk profiel het schema is gemaakt; oudere schema's missen dat geheel of gedeeltelijk.
    const made = decode(trainingPlan.profileFingerprint);
    const profileFingerprint = JSON.stringify({ ...planInput(old), ...(isObject(made) ? made : {}) });
    trainingPlan = { ...trainingPlan, profileFingerprint, weekCategories: { generatedAt: trainingPlan.generatedAt, weeks } };
  }
  // Legt het gewicht vast voor alles wat al gedaan is; daarna rekent alleen een nieuwe training met een nieuw gewicht.
  return syncKcal({ ...(old ? syncKcal(doc) : doc), trainingPlan, profile: toStoredProfile(doc, profile) });
}

type Personal = { disabled: string[]; custom: Record<string, unknown>[] };
function personalRuns(doc: UserDocument): Personal {
  const raw = readKey(doc, keys.personalRuns);
  return {
    disabled: isObject(raw) && Array.isArray(raw.disabled) ? raw.disabled.map(String) : [],
    custom: isObject(raw) && Array.isArray(raw.custom) ? raw.custom.filter(isObject) : [],
  };
}

export function setRunEnabled(doc: UserDocument, id: string, enabled: boolean) {
  const { disabled, custom } = personalRuns(doc);
  const own = custom.some((x) => x.id === id);
  return write(doc, { [keys.personalRuns]: {
    disabled: own || enabled ? disabled.filter((x) => x !== id) : [...new Set([...disabled, id])],
    custom: custom.map((x) => (x.id === id ? { ...x, active: enabled } : x)),
  } });
}

export function addRun(doc: UserDocument, id: string, type: string, title: string) {
  const { disabled, custom } = personalRuns(doc);
  return write(doc, { [keys.personalRuns]: { disabled, custom: [...custom, { id, type, title, recovery: 2, active: true, for_alternatives: true, for_generation: false, builtin: false }] } });
}

export function removeRun(doc: UserDocument, id: string) {
  const { disabled, custom } = personalRuns(doc);
  return write(doc, { [keys.personalRuns]: { disabled, custom: custom.filter((x) => x.id !== id) } });
}

const listOf = (doc: UserDocument, key: string): unknown[] => {
  const raw = readKey(doc, key);
  return Array.isArray(raw) ? raw : [];
};

export function addVideo(doc: UserDocument, youtube: string, title: string, description: string) {
  const id = `personal-${youtube}`;
  return write(doc, {
    [keys.personalVideos]: [...listOf(doc, keys.personalVideos).filter((v) => isObject(v) && v.id !== id), { id, title, description, youtube_url: `https://www.youtube.com/watch?v=${youtube}`, active: true }],
    [keys.hiddenVideos]: listOf(doc, keys.hiddenVideos).filter((x) => x !== youtube),
  });
}

/** Haalt een video weg bij deze gebruiker. Gedeelde video's blijven voor anderen bestaan. */
export function removeVideo(doc: UserDocument, youtube: string) {
  return write(doc, {
    [keys.personalVideos]: listOf(doc, keys.personalVideos).filter((v) => isObject(v) && v.id !== `personal-${youtube}`),
    [keys.hiddenVideos]: [...new Set([...listOf(doc, keys.hiddenVideos), youtube])],
  });
}

/** Een vervanging op een losse dag, gemaakt door de app en niet door de gebruiker zelf. */
export const setAutoSwap = (doc: UserDocument, slot: Slot, choice: { type: Category; label: string; original: string } | null, now: string) =>
  write(doc, { [keys.swap(slot)]: choice ? { ...choice, auto: true, chosenAt: now } : undefined });

export type GenerateMode = 'future' | 'all';

/**
 * Maakt een nieuw schema. Eerst wordt het hele schema berekend; pas als dat lukt verandert er iets.
 * - `future`: eerdere weken en alle voortgang blijven staan, vanaf deze week komt er een nieuw schema.
 * - `all`: alles opnieuw, voortgang wordt gewist. Profiel, instellingen en verdiende kcal blijven.
 */
export function generatePlan(current: UserDocument, mode: GenerateMode, today: string, now: string, activities?: ActivityOptions): UserDocument {
  const profile = requireProfile(current);
  const problem = validateProfile(profile);
  if (problem) throw new InputError(problem);
  const hasPlan = !!current.trainingPlan?.generatedAt, doc = mode === 'future' && hasPlan ? followStartDate(current, profile, today, now) : current;
  const from = mode === 'future' && hasPlan ? currentWeek(profile.startDate, profile.weeks, today) : 1;

  const frozenWeeks: Record<string, unknown> = {}, categories: Record<string, Category[]> = {};
  for (let week = 1; week <= profile.weeks; week++) {
    const keep = week < from;
    frozenWeeks[week] = keep ? storedWeek(doc, week) : generateWeek(profile, week, now, activities);
    categories[week] = keep ? storedCategories(doc, profile, week) : weekCategories(profile, week);
  }
  const trainingPlan = {
    ...doc.trainingPlan, frozenWeeks, weekCategories: { generatedAt: now, weeks: categories }, generatedAt: now, generationMode: mode,
    profileFingerprint: JSON.stringify(planInput(profile)),
  };
  // Leg de kcal vast zolang het oude schema er nog is: daaruit volgt wat een training zonder afstand opleverde.
  return mode === 'all' ? clearProgress({ ...archiveKcal(doc, now), trainingPlan }, now) : clearAdjustments({ ...syncKcal(doc), trainingPlan }, from, profile.weeks);
}

/**
 * Zet het oude schema en wat daarin gedaan is op de juiste week als de startdatum is verschoven. Een training blijft op de
 * dag staan waarop hij gedaan is. Valt die dag buiten het nieuwe schema, dan gaat hij naar het archief: kcal en
 * beoordelingen blijven meetellen, maar er staat niets ten onrechte op afgerond.
 */
function followStartDate(doc: UserDocument, profile: Profile, today: string, now: string): UserDocument {
  const start = planStart(doc)!, shift = weekOf(profile.startDate, slotDate(start, { week: 1, day: 0 })) - 1;
  if (!shift) return doc;
  const synced = syncKcal(doc), from = currentWeek(profile.startDate, profile.weeks, today);
  const dateOf = (slot: Slot) => slotDate(start, { week: slot.week, day: getMove(doc, slot) ?? slot.day });
  const weekFor = (slot: Slot): number | null => {
    const week = slot.week + shift, date = dateOf(slot);
    if (week < 1 || week > profile.weeks || date > today) return null;
    return week < from || (date >= profile.startDate && profile.startDate < today) ? week : null;
  };
  const moveKeys = (values: Record<string, unknown>) => Object.fromEntries(Object.entries(values).flatMap(([key, value]): [string, unknown][] => {
    const parsed = parseSlotKey(key);
    if (!parsed) return [[key, value]];
    const week = weekFor(parsed.slot);
    return week !== null ? [[parsed.at(week), value]] : isWorthKeeping(key) ? [[parsed.at(`oud-${now}-${parsed.slot.week}`), value]] : [];
  }));
  const moveEntry = (id: string) => {
    const [, w, d] = id.match(/^planned-(\d+)-(\d)-0$/) ?? [];
    if (!w) return id;
    const slot = { week: Number(w), day: Number(d) }, week = weekFor(slot);
    return week === null ? archivedEntry(id, now, dateOf(slot)) : plannedEntry({ ...slot, week });
  };
  const moveWeeks = (weeks: unknown) => (isObject(weeks) ? Object.fromEntries(Object.entries(weeks).map(([w, x]) => [Number(w) + shift, x])) : weeks);
  const plan = doc.trainingPlan!, categories = plan.weekCategories, adventure = getAdventure(doc);
  const logged = renameKcal(synced, moveEntry);
  const moved: UserDocument = {
    ...logged, results: moveKeys(logged.results), preferences: moveKeys(logged.preferences),
    trainingPlan: { ...plan, frozenWeeks: moveWeeks(plan.frozenWeeks), ...(isObject(categories) ? { weekCategories: { ...categories, weeks: moveWeeks(categories.weeks) } } : {}),
      profileFingerprint: JSON.stringify(planInput(profile)) },
  };
  if (!Object.keys(adventure.entries).length) return moved;
  return write(moved, { [keys.adventure]: { ...adventure, entries: Object.fromEntries(Object.entries(adventure.entries).map(([id, x]) => [moveEntry(id), x])) } });
}

/** Aanpassingen op losse dagen horen bij het oude schema en vervallen in de weken die opnieuw worden gemaakt. */
function clearAdjustments(doc: UserDocument, from: number, weeks: number): UserDocument {
  const changes: Record<string, undefined> = {};
  for (let week = from; week <= weeks; week++) {
    for (let day = 0; day < 7; day++) {
      const slot = { week, day };
      if (isCompleted(doc, slot)) continue;
      for (const key of [keys.move(slot), ...oldMoveKeys(slot), keys.swap(slot), keys.runAlternative(slot), keys.skipped(slot)]) changes[key] = undefined;
    }
  }
  return write(doc, changes);
}

function clearProgress(doc: UserDocument, now: string): UserDocument {
  const settingsOnly = (values: Record<string, unknown>) => Object.fromEntries(Object.entries(values).filter(([key]) => !isProgressKey(key)));
  const { enabled } = getAdventure(doc);
  return write({ ...doc, results: settingsOnly(doc.results), preferences: settingsOnly(doc.preferences) },
    { [keys.adventure]: { enabled, startedAt: now, entries: {} } });
}
