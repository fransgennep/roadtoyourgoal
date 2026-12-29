import { effort, REST_EFFORT } from '../domain/workout-shape';
import type { Profile } from '../domain/types';
import type { DayView, ExtraTraining, PlannedTraining } from './read';

/** Eén regel op het weekscherm: een geplande training, een extra training of een rustdag. */
export type WeekItem = { day: DayView } & (
  | { training: PlannedTraining; extra?: undefined }
  | { extra: ExtraTraining; training?: undefined }
  | { training?: undefined; extra?: undefined });

export interface WeekOverview {
  /** De eerstvolgende training: groot bovenaan. */
  next: WeekItem | null;
  /** Vandaag staat er niets op het programma. */
  restToday: boolean;
  upcoming: WeekItem[];
  /** Gedaan, gemist of overgeslagen. */
  earlier: WeekItem[];
  /** Er waren trainingen en ze zijn allemaal gedaan. */
  complete: boolean;
  /** Tot en met welke dag de week voorbij is; -1 als er nog niets voorbij is. */
  progress: number;
}

const isOpen = ({ day, training, extra }: WeekItem, today: string) =>
  training ? training.status === 'planned' : extra ? !extra.completed && day.date >= today : false;

export function weekOverview(days: DayView[], today: string): WeekOverview {
  const items = days.flatMap((day): WeekItem[] => [...day.trainings.map((training) => ({ day, training })), ...day.extras.map((extra) => ({ day, extra }))]);
  const open = items.filter((x) => isOpen(x, today)), next = open[0] ?? null;
  const rest = days.filter((d) => d.status === 'rest' && d.date > today).map((day): WeekItem => ({ day }));
  return {
    next,
    restToday: days.some((d) => d.date === today && d.status === 'rest'),
    // Na de laatste training voegt een losse rustdag niets toe.
    upcoming: next ? [...open.slice(1), ...rest].sort((a, b) => a.day.day - b.day.day) : [],
    earlier: items.filter((x) => !isOpen(x, today)),
    complete: items.length > 0 && items.every((x) => (x.training ? x.training.status === 'done' : x.extra!.completed)),
    progress: days.reduce((last, d) => (d.date < today || (d.date === today && d.status === 'done') ? d.day : last), -1),
  };
}

/** De zwaarte van een dag. Een tweede training telt een beetje mee. */
export function dayEffort(profile: Profile, week: number, { trainings, extras }: DayView): number {
  const all = [...trainings.map((t) => effort(profile, week, t)), ...extras.map((x) => (x.category ? effort(profile, week, { category: x.category, label: x.name, quality: null }) : 0.35))];
  return all.length ? Math.min(1, Math.max(...all) + (all.length - 1) * 0.08) : REST_EFFORT;
}
