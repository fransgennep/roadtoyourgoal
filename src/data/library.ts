import type { SupabaseClient } from '@supabase/supabase-js';
import runningWorkouts from '../content/running-workouts.json';
import { categoryInfo, isCategory, type Category } from '../domain/categories';
import { EXERCISES, chooseExercises, type Exercise } from '../domain/exercises';
import { ALL_ACTIVITIES, DEFAULT_ACTIVITIES, type ActivityOptions } from '../domain/plan';
import type { Slot } from '../domain/types';
import { isObject, readKey, type UserDocument } from './document';
import { keys } from './keys';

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
    return enabled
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
  const count = library.counts[category] ?? 0;
  return chooseExercises(category, pool, slot, count >= 1 && count <= 12 ? count : 3, getVariant(doc, category, slot));
}

/** Alleen video's die de gebruiker zelf heeft gekozen. */
export function chosenVideos(doc: UserDocument, library: Library): Video[] {
  const personal = readKey(doc, keys.personalVideos);
  return [...library.videos, ...(Array.isArray(personal) ? personal.filter(isObject).map(toVideo) : [])]
    .filter((v) => library.enabled.thuisvideo?.includes(`video:${v.id}`));
}

export function videoFor(doc: UserDocument, library: Library, slot: Slot): Video | null {
  const videos = chosenVideos(doc, library);
  return videos[((slot.week - 1) * 3 + slot.day + getVariant(doc, 'thuisvideo', slot)) % (videos.length || 1)] ?? null;
}

/** Het kenmerk van een YouTube-video, of `null` als het geen geldige YouTube-link is. */
export function youtubeId(url: string): string | null {
  const id = url.match(/^https:\/\/(?:(?:www\.|m\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})(?:[?&#/]|$)/)?.[1];
  return id ?? null;
}

type RunType = 'interval' | 'tempo' | 'duurloop';
const RUN_TYPE: Partial<Record<Category, RunType>> = { interval: 'interval', tempoloop: 'tempo', duurloop: 'duurloop' };

/** Trainingen die de gebruiker bij een soort kan kiezen, voor vervangen en extra trainingen. */
export function trainingChoices(doc: UserDocument, library: Library, category: Category): string[] {
  const type = RUN_TYPE[category];
  if (type) {
    const personal = readKey(doc, keys.personalRuns);
    const disabled = isObject(personal) && Array.isArray(personal.disabled) ? personal.disabled : [];
    const custom = isObject(personal) && Array.isArray(personal.custom) ? personal.custom.filter(isObject) : [];
    return [...new Set([
      ...runningWorkouts.filter((x) => x.type === type && !disabled.includes(x.id)).map((x) => x.title),
      ...custom.filter((x) => x.type === type && x.active !== false).map((x) => String(x.title)),
    ])];
  }
  if (category === 'wandelen' || category === 'fietsen') return activityOptions(library)[category];
  if (category === 'thuisvideo') return chosenVideos(doc, library).map((v) => v.title);
  return [categoryInfo(category).label];
}
