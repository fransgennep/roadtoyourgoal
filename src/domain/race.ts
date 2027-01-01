/** Een wedstrijd of evenement in de kalender. Hoogstens één per dag. */
export interface Race {
  /** jjjj-mm-dd */
  date: string;
  name: string;
  kind: RaceKind;
  /** Bij een backyard ultra is dit wat je hoopt te halen. */
  km: number | null;
  /** Hoogtemeters. */
  climb: number | null;
  note: string;
  /** Achteraf, in eigen woorden: een tijd, een plaats of het aantal rondes. */
  result: string;
}

/** `goal`: het doel uit het profiel, waar het schema naartoe werkt. */
export type CalendarRace = Race & { goal: boolean };

export const RACE_KINDS = { road: 'Hardloopwedstrijd', trail: 'Trail', backyard: 'Backyard ultra', other: 'Anders' } as const;
export type RaceKind = keyof typeof RACE_KINDS;
export const isRaceKind = (x: unknown): x is RaceKind => typeof x === 'string' && Object.hasOwn(RACE_KINDS, x);

/** Een ronde van een backyard ultra: elk uur 6,706 km, zodat 24 rondes 100 mijl zijn. */
export const BACKYARD_LAP = 6.706;

const nl = (value: number) => value.toLocaleString('nl-NL');
export function raceDetail({ name, kind, km, climb }: Pick<Race, 'name' | 'kind' | 'km' | 'climb'>): string {
  const distance = km === null ? '' : kind === 'backyard' ? `Doel: ${nl(km)} km, ${Math.ceil(km / BACKYARD_LAP - 0.01)} rondes` : `${nl(km)} km`;
  const label = RACE_KINDS[kind];
  // Heet de wedstrijd zelf al "Backyard ultra", dan hoeft de soort er niet nog eens bij.
  return [kind === 'other' || name.toLowerCase().includes(label.toLowerCase()) ? '' : label, distance, climb && `${nl(climb)} hoogtemeters`].filter(Boolean).join(' · ');
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** "vandaag", "over 12 dagen" of "over 11 weken". */
export function countdown(date: string, today: string): string {
  const days = daysBetween(today, date);
  return days === 0 ? 'vandaag' : days === 1 ? 'morgen' : days <= 30 ? `over ${days} dagen` : `over ${Math.round(days / 7)} weken`;
}

/** De tijd tussen twee wedstrijden. */
export function gapText(from: string, to: string): string {
  const days = daysBetween(from, to), weeks = Math.round(days / 7);
  return days < 14 ? `${days} ${days === 1 ? 'dag' : 'dagen'} ertussen` : `${weeks} weken ertussen`;
}
