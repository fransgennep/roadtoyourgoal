import { slotDate, weekOf } from '../domain/calendar';
import { categoryInfo, isCategory, type Category } from '../domain/categories';
import { DEFAULT_WEIGHT, distanceFromLabel, isRun, isWeight, kcalFor, kcalPerKg } from '../domain/kcal';
import { qualityKm } from '../domain/load';
import { isObject, readKey, type UserDocument } from './document';
import { extraEntry, keys, plannedEntry, testEntry } from './keys';
import { getExtras, getProfile, getResult, getTests, getWeek, isCompleted, getFeedback, originalWeek, planStart, plannedKm } from './read';

/**
 * Het kcal-logboek: één regel per afgeronde training. Het staat los van het schema, zodat de ladder doorloopt als er een
 * nieuw schema komt, en zodat een later gewicht of profiel niets verandert aan wat al verdiend is.
 */
export interface KcalEntry {
  category: Category;
  km: number | null;
  /** De afstand is niet ingevuld maar geschat uit het schema. */
  estimated: boolean;
  perKg: number;
  /** Gewicht waarmee deze training rekent; `null` is het basisgewicht van het logboek. */
  kg: number | null;
}

export interface KcalLog {
  /** Het eerste gewicht dat de gebruiker invulde. Dat geldt ook voor alles van daarvoor. */
  baseKg: number | null;
  entries: Record<string, KcalEntry>;
}

const ARCHIVED = 'oud-';
/** Een bewaarde regel onthoudt zijn dag, zodat een testloop op die dag niet dubbel telt. */
export const archivedEntry = (id: string, now: string, date: string) => `${ARCHIVED}${now}-${id}@${date}`;
const archivedRunDates = (doc: UserDocument) =>
  Object.entries(storedLog(doc)?.entries ?? {}).flatMap(([id, x]) => (id.startsWith(ARCHIVED) && isRun(x.category) ? id.match(/@(\d{4}-\d{2}-\d{2})$/)?.[1] ?? [] : []));

function storedLog(doc: UserDocument): KcalLog | null {
  const raw = readKey(doc, keys.kcal);
  if (!isObject(raw)) return null;
  const entries: KcalLog['entries'] = {};
  for (const [id, x] of Object.entries(isObject(raw.entries) ? raw.entries : {})) {
    if (!isObject(x) || !isCategory(x.category) || !(Number(x.perKg) >= 0)) continue;
    entries[id] = { category: x.category, km: typeof x.km === 'number' ? x.km : null, estimated: x.estimated === true, perKg: Number(x.perKg), kg: isWeight(x.kg) ? x.kg : null };
  }
  return { baseKg: isWeight(raw.baseKg) ? raw.baseKg : null, entries };
}

const writeLog = (doc: UserDocument, log: KcalLog): UserDocument => ({ ...doc, preferences: { ...doc.preferences, [keys.kcal]: JSON.stringify(log) } });

export const hasKcalLog = (doc: UserDocument) => storedLog(doc) !== null;

interface Done { category: Category; km: number | null; planned: number | null }

/** Alles wat nu in het document als afgerond staat: geplande en extra trainingen, en losse testlopen. */
function doneTrainings(original: UserDocument): Map<string, Done> {
  const done = new Map<string, Done>(), runDates = new Set<string>(archivedRunDates(original));
  // Na een nieuwe startdatum hoort wat gedaan is nog bij de dagen van het oude schema, tot dat is vernieuwd.
  const doc: UserDocument = { ...original, profile: original.profile && { ...original.profile, startDate: planStart(original) } }, profile = getProfile(doc);
  if (!profile) return done;
  const add = (id: string, date: string, category: Category, km: number | null, estimate: () => number) => {
    if (isRun(category)) runDates.add(date);
    done.set(id, { category, km, planned: categoryInfo(category).distance ? estimate() : null });
  };
  for (let week = 1; week <= profile.weeks; week++) {
    for (const day of getWeek(doc, week, '')) {
      for (const t of day.trainings) if (t.status === 'done') add(plannedEntry(t.slot), day.date, t.category, getResult(doc, t.slot).km, () => plannedKm(profile, t));
    }
  }
  for (const key of Object.keys(doc.preferences)) {
    if (!key.startsWith(keys.extras(''))) continue;
    const date = key.slice(keys.extras('').length), week = Math.max(1, Math.min(profile.weeks, weekOf(profile.startDate, date)));
    getExtras(doc, date, profile, week).forEach((x, i) => {
      // Van een eigen activiteit, zoals padel, is niet bekend hoe zwaar of lang die was.
      if (x.completed && x.category && x.category !== 'rust') {
        const category = x.category;
        add(extraEntry(date, i), date, category, x.result.km, () => (x.quality ? plannedKm(profile, { slot: { week, day: 0 }, label: '', category, quality: x.quality }) : distanceFromLabel(category, x.note)));
      }
    });
  }
  for (const test of getTests(doc)) if (!runDates.has(test.date)) done.set(testEntry(test.date), { category: 'duurloop', km: test.km, planned: null });
  return done;
}

/** Een afgeronde training kan buiten beeld zijn, bijvoorbeeld na een korter schema of als er nu rust staat. Dan blijft hij meetellen. */
function stillDone(doc: UserDocument, id: string): boolean {
  if (id.startsWith(ARCHIVED)) return true;
  const [, week, day] = id.match(/^planned-(\d+)-(\d+)-0$/) ?? [];
  if (!week) return false;
  const slot = { week: Number(week), day: Number(day) };
  return isCompleted(doc, slot) || !!getFeedback(doc, slot);
}

function currentLog(doc: UserDocument): KcalLog {
  const log = storedLog(doc) ?? { baseKg: null, entries: {} }, weight = getProfile(doc)?.weightKg ?? null;
  const baseKg = log.baseKg ?? weight, now = weight ?? DEFAULT_WEIGHT;
  const entries = Object.fromEntries(Object.entries(log.entries).filter(([id]) => stillDone(doc, id)));
  for (const [id, { category, km, planned }] of doneTrainings(doc)) {
    const old = log.entries[id];
    // Alleen een andere ingevulde afstand verandert een regel die er al staat, een nieuw schema niet.
    if (old && (km === null || old.km === km)) { entries[id] = old; continue; }
    const distance = km ?? (planned === null ? null : Math.round(planned * 10) / 10);
    entries[id] = { category, km: distance, estimated: km === null && planned !== null, perKg: kcalPerKg(category, distance), kg: old ? old.kg : baseKg === null || now === baseKg ? null : now };
  }
  return { baseKg, entries };
}

/** Brengt het logboek in lijn met wat er nu afgerond is. Maakt het aan als het er nog niet is, met alle eerdere trainingen. */
export const syncKcal = (doc: UserDocument): UserDocument => (getProfile(doc) ? writeLog(doc, currentLog(doc)) : doc);

/** Bewaart alles wat verdiend is, los van het schema dat zo gewist wordt. */
export function archiveKcal(doc: UserDocument, now: string): UserDocument {
  const { baseKg, entries } = currentLog(doc);
  return writeLog(doc, { baseKg, entries: Object.fromEntries(Object.entries(entries).map(([id, x]) => [id.startsWith(ARCHIVED) ? id : `${ARCHIVED}${now}-${id}`, x])) });
}

/** Geeft regels een andere plek, of haalt ze weg als `rename` niets teruggeeft. */
export function renameKcal(doc: UserDocument, rename: (id: string) => string | null): UserDocument {
  const log = storedLog(doc);
  if (!log) return doc;
  return writeLog(doc, { ...log, entries: Object.fromEntries(Object.entries(log.entries).flatMap(([id, x]) => { const to = rename(id); return to === null ? [] : [[to, x]]; })) });
}

export interface WeekProgress {
  /** Hardlopen en wandelen samen. Fietsen telt niet mee: die afstanden zijn zo groot dat ze de rest wegdrukken. */
  plannedKm: number[];
  /** Gewandeld. De gelopen kilometers komen uit `getRunKm`, omdat daar ook Garmin meetelt. */
  walkedKm: number[];
  /** Weken waarin bij wandelen de afstand ontbrak en de geplande afstand is gebruikt. */
  walkedEstimated: boolean[];
  plannedKcal: number[];
  /** `null` voor een week die nog moet komen. */
  kcal: (number | null)[];
}

/** Wat er per week van het huidige schema gepland staat, en hoeveel kcal er verbrand is. Extra trainingen tellen mee bij verbrand. */
export function getWeekProgress(doc: UserDocument, today: string): WeekProgress {
  const profile = getProfile(doc);
  if (!profile) return { plannedKm: [], walkedKm: [], walkedEstimated: [], plannedKcal: [], kcal: [] };
  const { baseKg, entries } = currentLog(doc), weight = profile.weightKg ?? DEFAULT_WEIGHT;
  const walkedKm = Array.from({ length: profile.weeks }, () => 0), walkedEstimated = walkedKm.map(() => false);
  const plannedKm: number[] = [], plannedKcal: number[] = [], kcal: (number | null)[] = [];
  for (let week = 1; week <= profile.weeks; week++) {
    let km = 0, perKg = 0;
    for (const { category, label, quality } of originalWeek(doc, profile, week)) {
      const distance = quality ? qualityKm(profile, week, quality.type, quality.title) : categoryInfo(category).distance ? distanceFromLabel(category, label) : null;
      if (isRun(category) || category === 'wandelen') km += distance ?? 0;
      perKg += kcalPerKg(category, distance);
    }
    plannedKm.push(km);
    plannedKcal.push(kcalFor(perKg, weight));
    kcal.push(slotDate(profile.startDate, { week, day: 0 }) > today ? null : 0);
  }
  for (const [id, x] of Object.entries(entries)) {
    const date = id.match(/^(?:extra|test)-(\d{4}-\d{2}-\d{2})/)?.[1], week = date ? weekOf(profile.startDate, date) : Number(id.match(/^planned-(\d+)-/)?.[1] ?? 0);
    if (!(week >= 1 && week <= profile.weeks)) continue;
    if (x.category === 'wandelen' && x.km) {
      walkedKm[week - 1]! += x.km;
      if (x.estimated) walkedEstimated[week - 1] = true;
    }
    kcal[week - 1] = (kcal[week - 1] ?? 0) + kcalFor(x.perKg, x.kg ?? baseKg ?? DEFAULT_WEIGHT);
  }
  return { plannedKm, walkedKm, walkedEstimated, plannedKcal, kcal };
}

export interface KcalGroup { name: string; km: number | null; count: number; kcal: number }
export interface KcalSummary {
  total: number;
  groups: KcalGroup[];
  /** Aantal trainingen waarvan de afstand geschat is. */
  estimated: number;
}

/** Wat één afgeronde training opleverde, of `null` als die niet meetelt. */
export function kcalOf(doc: UserDocument, id: string): number | null {
  const { baseKg, entries } = currentLog(doc), x = entries[id];
  return x ? kcalFor(x.perKg, x.kg ?? baseKg ?? DEFAULT_WEIGHT) : null;
}

export function getKcal(doc: UserDocument): KcalSummary {
  const { baseKg, entries } = currentLog(doc), groups = new Map<string, KcalGroup>();
  let total = 0, estimated = 0;
  for (const x of Object.values(entries)) {
    const kcal = kcalFor(x.perKg, x.kg ?? baseKg ?? DEFAULT_WEIGHT), name = isRun(x.category) ? 'Hardlopen' : categoryInfo(x.category).label;
    const group = groups.get(name) ?? { name, km: null, count: 0, kcal: 0 };
    groups.set(name, { name, km: x.km === null ? group.km : (group.km ?? 0) + x.km, count: group.count + 1, kcal: group.kcal + kcal });
    total += kcal;
    if (x.estimated) estimated++;
  }
  return { total, estimated, groups: [...groups.values()].sort((a, b) => b.kcal - a.kcal) };
}
