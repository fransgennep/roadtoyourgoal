import type { Slot } from '../domain/types';

/**
 * Alle opslagsleutels op één plek. Gebruik nergens anders losse sleutelteksten.
 * De namen komen uit de oude app en mogen niet wijzigen zolang die nog gebruikt wordt.
 */
export const keys = {
  completed: ({ week, day }: Slot) => `act-${week}-${day}-0`,
  skipped: ({ week, day }: Slot) => `rtyg.skip.${week}-${day}`,
  feedback: ({ week, day }: Slot) => `tempo-feedback-${week}-${day}`,
  move: ({ week, day }: Slot) => `rtyg.general.move.${week}-${day}-0`,
  swap: ({ week, day }: Slot) => `rtyg.swap.category.${week}.${day}`,
  runAlternative: ({ week, day }: Slot) => `run-alt-${week}-${day}`,
  exerciseVariant: (kind: string, { week, day }: Slot) => `rtyg.exercise.alt.${kind}.${week}.${day}`,
  strengthLog: ({ week, day }: Slot) => `str-${week}-${day}`,
  extras: (date: string) => `extra-activity-${date}`,
  /** Testloop per datum. De oude app gebruikte `test-<week>`; die worden niet gelezen. */
  test: (date: string) => `test-${date}`,
  /** Wedstrijd per datum. Blijft staan bij een nieuw schema. */
  race: (date: string) => `rtyg.race.${date}`,
  /** Logboek met kcal per afgeronde training. Blijft staan bij een nieuw schema. */
  kcal: 'rtyg.kcal.v1',
  adventure: 'rtyg.adventures.v1',
  showTests: 'rtyg.showTestsForAllGoals.v1',
  /** Per Garmin-activiteit wat er met een hogere maximale hartslag is gedaan. */
  maxHeartRate: 'rtyg.heartRate.fromGarmin.v1',
  personalRuns: 'rtyg.running.personal.v1',
  personalVideos: 'rtyg.personalVideos.v1',
  hiddenVideos: 'rtyg.hiddenVideos.v1',
} as const;

/** Verplaatsingen zijn in de oude app op drie manieren bewaard. v2 leest ze alle drie en schrijft alleen `keys.move`. */
export const oldMoveKeys = ({ week, day }: Slot) => [`replan-${week}-${day}`, `rtyg.tempoMove.v29.${week}.${day}`];

/** Namen van trainingen binnen `keys.adventure` en `keys.kcal`. */
export const plannedEntry = ({ week, day }: Slot) => `planned-${week}-${day}-0`;
export const extraEntry = (date: string, index: number) => `extra-${date}-${index}`;
export const testEntry = (date: string) => `test-${date}`;

/** Alles wat bij één plek in het schema hoort: voorvoegsel, week en de rest. */
const SLOT_KEY = /^(act-|rtyg\.skip\.|tempo-feedback-|rtyg\.general\.move\.|rtyg\.swap\.category\.|run-alt-|rtyg\.exercise\.alt\.[^.]+\.|str-|replan-|rtyg\.tempoMove\.v29\.)(\d+)([-.])(\d)(.*)$/;
export function parseSlotKey(key: string): { slot: Slot; at: (week: number | string) => string } | null {
  const [, prefix, week, mark, day, rest] = key.match(SLOT_KEY) ?? [];
  return prefix ? { slot: { week: Number(week), day: Number(day) }, at: (to) => `${prefix}${to}${mark}${day}${rest}` } : null;
}
/** Wat de gebruiker deed, blijft bewaard als het schema waar het bij hoorde vervalt. */
export const isWorthKeeping = (key: string) => /^(act-|tempo-feedback-|str-)/.test(key);

const RESULT_KEYS = /^(act-|rtyg\.skip\.|result-|test-|tempo-feedback-)/;
export const isResultKey = (key: string) => RESULT_KEYS.test(key);

/** Deze gegevens stonden in de oude app alleen in de browser en werden nooit gesynchroniseerd. */
export const isDeviceOnlyKey = (key: string) => /^(str-\d|rtyg\.exercise\.alt\.)/.test(key);

const PROGRESS_PREFERENCES =
  /^(rtyg\.general\.move\.|rtyg\.swap\.category\.|run-alt-|replan-|rtyg\.tempo(Move|Alt)|rtyg\.exercise\.alt\.|extra-activity-|str-|progress-weight-|rtyg\.dailyHealthcheck\.)/;
/** Voortgang wordt gewist bij een volledig nieuw schema; instellingen blijven staan. */
export const isProgressKey = (key: string) => isResultKey(key) || PROGRESS_PREFERENCES.test(key);
