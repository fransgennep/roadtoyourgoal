import type { SupabaseClient } from '@supabase/supabase-js';
import { isCategory, type Category } from '../domain/categories';
import { EXERCISES, chooseExercises } from '../domain/exercises';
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
  custom: { category: Category; name: string }[];
  videos: { id: string; title: string; description: string }[];
}

export const EMPTY_LIBRARY: Library = { enabled: {}, counts: {}, custom: [], videos: [] };

export async function loadLibrary(client: SupabaseClient, userId: string): Promise<Library> {
  const [preferences, custom, videos] = await Promise.all([
    client.from('user_exercise_preferences').select('category,enabled,suggestion_count').eq('user_id', userId),
    client.from('custom_exercises').select('category,name').eq('user_id', userId).eq('active', true),
    client.from('exercise_videos').select('id,title,description').eq('active', true).order('created_at', { ascending: true }),
  ]);
  for (const { error } of [preferences, custom, videos]) if (error) throw new Error(`Je trainingsbibliotheek kon niet worden geladen: ${error.message}`);
  const library: Library = { enabled: {}, counts: {}, custom: [], videos: [] };
  for (const row of preferences.data ?? []) {
    if (!isCategory(row.category)) continue;
    if (Array.isArray(row.enabled)) library.enabled[row.category] = row.enabled.map(String);
    if (Number.isInteger(row.suggestion_count)) library.counts[row.category] = row.suggestion_count;
  }
  for (const row of custom.data ?? []) if (isCategory(row.category)) library.custom.push({ category: row.category, name: String(row.name) });
  library.videos = (videos.data ?? []).map((v) => ({ id: String(v.id), title: String(v.title ?? ''), description: String(v.description ?? '') }));
  return library;
}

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

/** De namen van de oefeningen bij een kracht- of plyometrische training. */
export function exerciseNames(doc: UserDocument, library: Library, category: Category, slot: Slot): string[] {
  if (category !== 'kracht' && category !== 'plyometrisch') return [];
  const enabled = library.enabled[category];
  const pool = [...EXERCISES[category].map((x) => x.name), ...customNames(library, category)]
    .filter((name) => !enabled || enabled.includes(name))
    .map((name) => ({ name }));
  const count = library.counts[category] ?? 0;
  const variant = Number(readKey(doc, keys.exerciseVariant(category, slot))) || 0;
  return chooseExercises(category, pool, slot, count >= 1 && count <= 12 ? count : 3, variant).map((x) => x.name);
}

/** Omschrijving van de geplande video. Alleen video's die de gebruiker zelf heeft gekozen. */
export function videoTitle(doc: UserDocument, library: Library, { week, day }: Slot): string {
  const personal = readKey(doc, keys.personalVideos);
  const all = [...library.videos, ...(Array.isArray(personal) ? personal.filter(isObject) : [])];
  const chosen = all.filter((v) => library.enabled.thuisvideo?.includes(`video:${v.id}`));
  const video = chosen[((week - 1) * 3 + day) % (chosen.length || 1)];
  return video ? String(video.description || video.title || '') : '';
}
