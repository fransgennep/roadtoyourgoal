import type { Slot } from './types';

/** Datums zijn overal tekst (jjjj-mm-dd). Zo spelen tijdzones en zomertijd geen rol. */
const DAY = 86_400_000;
const toMs = (date: string) => Date.parse(`${date}T00:00:00Z`);
const toText = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const DAY_NAMES = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'] as const;

export const isDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(toMs(value)) && toText(toMs(value)) === value;

export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 0 = maandag. */
export const weekday = (date: string) => (new Date(toMs(date)).getUTCDay() + 6) % 7;

const firstMonday = (startDate: string) => toMs(startDate) - weekday(startDate) * DAY;

/** Week 1 is de kalenderweek (maandag t/m zondag) waarin de startdatum valt. */
export const slotDate = (startDate: string, { week, day }: Slot) =>
  toText(firstMonday(startDate) + ((week - 1) * 7 + day) * DAY);

export const weekOf = (startDate: string, date: string) =>
  Math.floor((toMs(date) - firstMonday(startDate)) / (7 * DAY)) + 1;

export const currentWeek = (startDate: string, weeks: number, date: string) =>
  Math.max(1, Math.min(weeks, weekOf(startDate, date)));
