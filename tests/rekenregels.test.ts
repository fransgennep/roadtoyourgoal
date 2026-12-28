import { describe, expect, it } from 'vitest';
import legacy from './fixtures/legacy-results.json';
import { allFeedback, getTally, getWeek } from '../src/data/read';
import { emptyDocument, parseDocument } from '../src/data/document';
import { slotDate, weekOf } from '../src/domain/calendar';
import { formatPaceRange, qualityWorkout, schemaPace } from '../src/domain/pace';
import { generateWeek } from '../src/domain/plan';
import { readProfile } from '../src/domain/profile';
import { RACE_PROGRAMS, type RaceDistance } from '../src/domain/workouts';
import type { Profile } from '../src/domain/types';

/**
 * legacy-results.json bevat uitkomsten van de oude app zelf. Deze tests bewijzen dat v2 hetzelfde rekent.
 */
const GENERATED = '2026-12-01T10:00:00.000Z';

describe('schema gelijk aan de oude app', () => {
  for (const [name, { profile: raw, weeks }] of Object.entries(legacy.plans)) {
    it(name, () => {
      const profile = readProfile(raw)!;
      weeks.forEach((expected, i) => {
        const week = generateWeek(profile, i + 1, GENERATED);
        // Welke wandeling of fietstocht het wordt is toeval; alleen de soort moet kloppen.
        const anyActivity = (days: string[][]) => days.map((labels) => labels.map((l) => l.replace(/^\d+ min (rustig )?(wandelen|fietsen)$/, '$2')));
        const shown = week.map((labels, day) => {
          const category = profile.schedule[day]!;
          if (!labels.length || (category !== 'interval' && category !== 'tempoloop')) return labels;
          const { title, target } = qualityWorkout(profile, i + 1, category === 'interval' ? 'interval' : 'tempo', []);
          return [target ? `${title} @ ${formatPaceRange(target)} (voorlopig schematempo)` : title];
        });
        expect(anyActivity(shown), `week ${i + 1}`).toEqual(anyActivity(expected));
      });
    });
  }
});

it('schematempo is gelijk voor alle doeltijden, met en zonder 10 km-tijd', () => {
  const base = readProfile(legacy.plans.time10.profile)!;
  for (const { km, time, pr, labels } of legacy.pace) {
    const { weeks, interval, tempo } = RACE_PROGRAMS[km as RaceDistance];
    const profile: Profile = { ...base, distanceKm: km, targetTime: time, pr10k: pr, weeks };
    const actual = labels.map((_, i) => [
      formatPaceRange(schemaPace(profile, i + 1, 'interval', interval[i]!)!),
      formatPaceRange(schemaPace(profile, i + 1, 'tempo', tempo[i]!)!),
    ].map((x) => x.replace('–', '-')));
    expect(actual, `${km} km in ${time}, 10 km ${pr || 'onbekend'}`).toEqual(labels);
  }
});

it('evaluaties passen het tempo even veel aan', () => {
  const profile = readProfile(legacy.plans.time10.profile)!;
  for (const { ratings, results, seconds, interval, tempo } of legacy.feedback) {
    const feedback = allFeedback({ ...emptyDocument(), results });
    const i = qualityWorkout(profile, 3, 'interval', feedback, '5 x 1 km');
    const t = qualityWorkout(profile, 3, 'tempo', feedback, '20 min tempo');
    expect(i.correction.seconds, ratings.join()).toBe(seconds);
    expect(interval).toContain(formatPaceRange(i.target!));
    expect(tempo).toContain(formatPaceRange(t.target!));
  }
});

describe('voortgang uit bestaande gegevens', () => {
  const doc = parseDocument(legacy.progress.doc);

  it('XP en aantallen zijn gelijk', () => expect(getTally(doc)).toEqual(legacy.progress.tally));

  it('status per dag is gelijk', () => {
    const actual = legacy.progress.status.map((_, i) => getWeek(doc, i + 1, legacy.progress.today).map((d) => (d.status === 'none' ? 'rest' : d.status)));
    expect(actual).toEqual(legacy.progress.status);
  });
});

it('wandelingen wisselen elkaar af', () => {
  const profile: Profile = { ...readProfile(legacy.plans.fitness.profile)!, schedule: Array.from({ length: 7 }, () => 'wandelen') };
  for (let week = 2; week < 40; week++) {
    const labels = generateWeek(profile, week, GENERATED).flat();
    // Drie varianten over zeven dagen: nooit twee keer dezelfde rond de overgang tussen twee rondes.
    expect(labels[3], `week ${week}`).not.toBe(labels[2]);
    expect(new Set(labels.slice(0, 3)).size).toBe(3);
  }
});

it('weken lopen van maandag tot en met zondag, ook als je midden in de week start', () => {
  expect(slotDate('2026-12-02', { week: 1, day: 0 })).toBe('2026-11-30');
  expect(weekOf('2026-12-02', '2026-12-06')).toBe(1);
  expect(weekOf('2026-12-02', '2026-12-07')).toBe(2);
  // Zomertijd gaat in op 28 maart 2027.
  expect(slotDate('2027-03-22', { week: 2, day: 0 })).toBe('2027-03-29');
});
