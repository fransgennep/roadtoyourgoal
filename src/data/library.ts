import type { SupabaseClient } from '@supabase/supabase-js';
import runningWorkouts from '../content/running-workouts.json';
import { categoryInfo, isCategory, type Category } from '../domain/categories';
import { EXERCISES, chooseExercises, type Exercise } from '../domain/exercises';
import { ALL_ACTIVITIES, DEFAULT_ACTIVITIES, type ActivityOptions } from '../domain/plan';
import type { Slot } from '../domain/types';
import { isObject, readKey, type UserDocument } from './document';
import { testDistance } from '../domain/test-run';
import { RACE_PROGRAMS, isRaceDistance, normalTitle, qualityTypeOf, recoveryText, workoutGuide } from '../domain/workouts';
import { keys } from './keys';
import { getProfile, storedCategories, storedWeek } from './read';
import { plannedTitle } from '../domain/load';

/** De persoonlijke trainingsbibliotheek: welke oefeningen, activiteiten en video's de gebruiker aan heeft staan. */
export interface Library {
  /** Ingeschakelde namen per soort. Ontbreekt een soort, dan geldt de standaardkeuze. */
  enabled: Partial<Record<Category, string[]>>;
  /** Aantal oefeningen per training. */
  counts: Partial<Record<Category, number>>;
  custom: { category: Category; name: string; description: string }[];
  videos: Video[];
}

export interface Video {
  id: string;
  title: string;
  description: string;
  url: string;
}

export const EMPTY_LIBRARY: Library = { enabled: {}, counts: {}, custom: [], videos: [] };

export async function loadLibrary(client: SupabaseClient, userId: string): Promise<Library> {
  const [preferences, custom, videos] = await Promise.all([
    client.from('user_exercise_preferences').select('category,enabled,suggestion_count').eq('user_id', userId),
    client.from('custom_exercises').select('category,name,description').eq('user_id', userId).eq('active', true),
    client.from('exercise_videos').select('id,title,description,youtube_url').eq('active', true).order('created_at', { ascending: true }),
  ]);
  for (const { error } of [preferences, custom, videos]) if (error) throw new Error(`Je trainingsbibliotheek kon niet worden geladen: ${error.message}`);
  const library: Library = { enabled: {}, counts: {}, custom: [], videos: [] };
  for (const row of preferences.data ?? []) {
    if (!isCategory(row.category)) continue;
    if (Array.isArray(row.enabled)) library.enabled[row.category] = row.enabled.map(String);
    if (Number.isInteger(row.suggestion_count)) library.counts[row.category] = row.suggestion_count;
  }
  for (const row of custom.data ?? []) if (isCategory(row.category)) library.custom.push({ category: row.category, name: String(row.name), description: String(row.description ?? '') });
  library.videos = (videos.data ?? []).map(toVideo);
  return library;
}

const toVideo = (v: Record<string, unknown>): Video => ({
  id: String(v.id), title: String(v.title ?? ''), description: String(v.description ?? ''), url: String(v.youtube_url ?? ''),
});

const customNames = (library: Library, category: Category) => library.custom.filter((x) => x.category === category).map((x) => x.name);

/** De wandel- en fietsvarianten waaruit een nieuw schema kiest. */
export function activityOptions(library: Library): ActivityOptions {
  const options = (category: 'wandelen' | 'fietsen') => {
    const enabled = library.enabled[category];
    return enabled?.length
      ? [...new Set([...ALL_ACTIVITIES[category], ...customNames(library, category)])].filter((name) => enabled.includes(name))
      : DEFAULT_ACTIVITIES[category];
  };
  return { wandelen: options('wandelen'), fietsen: options('fietsen') };
}

export const hasExercises = (category: Category): category is 'kracht' | 'plyometrisch' => category === 'kracht' || category === 'plyometrisch';

export const getVariant = (doc: UserDocument, kind: string, slot: Slot) => Number(readKey(doc, keys.exerciseVariant(kind, slot))) || 0;

/** De oefeningen bij een kracht- of plyometrische training. */
export function exercisesFor(doc: UserDocument, library: Library, category: Category, slot: Slot): Exercise[] {
  if (!hasExercises(category)) return [];
  const enabled = library.enabled[category];
  const custom = library.custom.filter((x) => x.category === category)
    .map(({ name, description }): Exercise => ({ name, description, dose: '', group: 'Eigen oefening', image: '' }));
  const pool = [...EXERCISES[category], ...custom].filter(({ name }) => !enabled || enabled.includes(name));
  return chooseExercises(category, pool, slot, exerciseCount(library, category), getVariant(doc, category, slot));
}

/** Alle video's: gedeeld en eigen, zonder dubbele en zonder wat de gebruiker heeft weggehaald. */
function allVideos(doc: UserDocument, library: Library): (Video & { own: boolean })[] {
  const personal = readKey(doc, keys.personalVideos), hidden = readKey(doc, keys.hiddenVideos);
  const seen = new Set<unknown>(Array.isArray(hidden) ? hidden : []);
  return [
    ...(Array.isArray(personal) ? personal.filter(isObject).map((v) => ({ ...toVideo(v), own: true })) : []),
    ...library.videos.map((v) => ({ ...v, own: false })),
  ].filter((v) => {
    const id = youtubeId(v.url) ?? v.id;
    return !seen.has(id) && !!seen.add(id);
  });
}

/** Alleen video's die de gebruiker zelf heeft gekozen. */
export const chosenVideos = (doc: UserDocument, library: Library): Video[] =>
  allVideos(doc, library).filter((v) => library.enabled.thuisvideo?.includes(`video:${v.id}`));

export function videoFor(doc: UserDocument, library: Library, slot: Slot): Video | null {
  const videos = chosenVideos(doc, library);
  return videos[((slot.week - 1) * 3 + slot.day + getVariant(doc, 'thuisvideo', slot)) % (videos.length || 1)] ?? null;
}

/** Het kenmerk van een YouTube-video, of `null` als het geen geldige YouTube-link is. */
export function youtubeId(url: string): string | null {
  const id = url.match(/^https:\/\/(?:(?:www\.|m\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})(?:[?&#/]|$)/)?.[1];
  return id ?? null;
}

export type RunType = 'interval' | 'tempo' | 'duurloop';
export const RUN_TYPE: Partial<Record<Category, RunType>> = { interval: 'interval', tempoloop: 'tempo', duurloop: 'duurloop' };

export interface RunItem {
  id: string;
  title: string;
  own: boolean;
  enabled: boolean;
}

/** "5 x 1,2 km" en "5 × 1.2 km" zijn dezelfde training. */
export const sameTitle = (a: string, b: string) => normalTitle(a) === normalTitle(b);

/** Looptrainingen: de standaardlijst, wat er in het programma van dit doel zit, en eigen trainingen. */
export function runItems(doc: UserDocument, type: RunType): RunItem[] {
  const personal = readKey(doc, keys.personalRuns);
  const disabled = isObject(personal) && Array.isArray(personal.disabled) ? personal.disabled : [];
  const custom = isObject(personal) && Array.isArray(personal.custom) ? personal.custom.filter(isObject) : [];
  const items: RunItem[] = [];
  const add = (item: RunItem) => { if (!items.some((x) => sameTitle(x.title, item.title))) items.push(item); };
  for (const x of runningWorkouts) if (x.type === type) add({ id: x.id, title: x.title, own: false, enabled: !disabled.includes(x.id) });
  const profile = getProfile(doc);
  if (type !== 'duurloop' && profile) {
    // Wat er in het schema staat, of bij een ouder schema met een tijdsdoel wat er in het programma zit.
    const category = type === 'interval' ? 'interval' : 'tempoloop', planned: string[] = [];
    for (let week = 1; week <= profile.weeks; week++) {
      const categories = storedCategories(doc, profile, week);
      storedWeek(doc, week).forEach((labels, day) => {
        const title = categories[day] === category && plannedTitle(labels[0]);
        if (title && !testDistance(title)) planned.push(title);
      });
    }
    const program = profile.goalType === 'time' && isRaceDistance(profile.distanceKm) ? RACE_PROGRAMS[profile.distanceKm][type] : [];
    for (const title of planned.length ? planned : program) {
      const id = `program-${type}-${normalTitle(title)}`;
      add({ id, title, own: false, enabled: !disabled.includes(id) });
    }
  }
  for (const x of custom) if (x.type === type) add({ id: String(x.id), title: String(x.title), own: true, enabled: x.active !== false });
  return items;
}

/** Trainingen die de gebruiker bij een soort kan kiezen, voor vervangen en extra trainingen. */
export function trainingChoices(doc: UserDocument, library: Library, category: Category): string[] {
  const type = RUN_TYPE[category];
  // In een ouder schema kunnen nog langere intervallen staan. Die zijn hier geen keuze meer.
  const fits = (x: RunItem) => x.own || type === 'duurloop' || (qualityTypeOf(x.title) ?? type) === type;
  if (type) return runItems(doc, type).filter((x) => x.enabled && fits(x)).map((x) => x.title);
  if (category === 'wandelen' || category === 'fietsen') return activityOptions(library)[category];
  if (category === 'thuisvideo') return chosenVideos(doc, library).map((v) => v.title);
  return [categoryInfo(category).label];
}

export interface LibraryItem {
  /** Waarde waarmee de keuze wordt bewaard. */
  key: string;
  name: string;
  detail: string;
  description: string;
  tips: string[];
  image: string;
  group: string;
  own: boolean;
  enabled: boolean;
}

const item = (values: Partial<LibraryItem> & { key: string; name: string; enabled: boolean }): LibraryItem =>
  ({ detail: '', description: '', tips: [], image: '', group: '', own: false, ...values });

/** Alles waaruit de gebruiker bij een soort kan kiezen, met wat er aan en uit staat. */
export function libraryItems(doc: UserDocument, library: Library, category: Category): LibraryItem[] {
  const type = RUN_TYPE[category];
  if (type) return runItems(doc, type).map((x) => {
    const guide = workoutGuide(x.title);
    return item({ key: x.id, name: x.title, own: x.own, enabled: x.enabled, detail: guide ? `${recoveryText(guide.recovery)} rust` : '', description: guide?.how ?? '' });
  });
  const enabled = library.enabled[category];
  if (category === 'thuisvideo') {
    return allVideos(doc, library).map((v) => item({ key: `video:${v.id}`, name: v.title, description: v.description, image: youtubeId(v.url) ?? '', own: v.own, enabled: !!enabled?.includes(`video:${v.id}`) }));
  }
  const custom = library.custom.filter((x) => x.category === category)
    .map((x) => item({ key: x.name, name: x.name, description: x.description, group: 'own', own: true, enabled: enabled?.includes(x.name) ?? true }));
  if (hasExercises(category)) {
    return [...EXERCISES[category].map((x) => item({ key: x.name, name: x.name, detail: x.dose, description: x.description, tips: x.tips ?? [], image: x.image, group: x.group, enabled: enabled?.includes(x.name) ?? true })), ...custom];
  }
  if (category !== 'wandelen' && category !== 'fietsen') return [];
  const active = activityOptions(library)[category];
  return [...ALL_ACTIVITIES[category].map((name) => item({ key: name, name, enabled: active.includes(name) })), ...custom.map((x) => ({ ...x, enabled: active.includes(x.name) }))];
}

/** Hoeveel oefeningen een training krijgt. */
export function exerciseCount(library: Library, category: Category): number {
  const count = library.counts[category] ?? 0;
  return count >= 1 && count <= 12 ? count : 3;
}

/** Bewaart welke oefeningen van een soort aan staan. */
export async function saveSelection(client: SupabaseClient, userId: string, category: Category, enabled: string[], count: number): Promise<void> {
  const { error } = await client.from('user_exercise_preferences').upsert(
    { user_id: userId, category, enabled, suggestion_count: count, video_count: 0, updated_at: new Date().toISOString() }, { onConflict: 'user_id,category' });
  if (error) throw new Error(`Je keuze is niet opgeslagen: ${error.message}`);
}

export async function addCustomExercise(client: SupabaseClient, userId: string, category: Category, name: string, description: string): Promise<void> {
  const { error } = await client.from('custom_exercises').insert({ user_id: userId, category, name, description });
  if (error) throw new Error(`Toevoegen mislukt: ${error.message}`);
}

export async function removeCustomExercise(client: SupabaseClient, userId: string, category: Category, name: string): Promise<void> {
  const { error } = await client.from('custom_exercises').delete().eq('user_id', userId).eq('category', category).eq('name', name);
  if (error) throw new Error(`Verwijderen mislukt: ${error.message}`);
}
