import { describe, expect, it } from 'vitest';
import * as actions from '../src/data/actions';
import { emptyDocument, parseDocument, readKey, type UserDocument } from '../src/data/document';
import { isRunningActivity } from '../src/data/garmin';
import { keys } from '../src/data/keys';
import { getAdventure, getCoachFacts, getExtras, getMove, getProfile, getResult, getRunKm, getStrengthLogs, getTally, getWeek, isCompleted, planIsOutdated } from '../src/data/read';
import { readProfile } from '../src/domain/profile';
import legacy from './fixtures/legacy-results.json';

const NOW = '2026-12-01T10:00:00.000Z', TODAY = '2026-12-07';
const slot = { week: 2, day: 1 };
const profile = readProfile(legacy.plans.time10.profile)!;
const planned = (): UserDocument => actions.generatePlan(actions.saveProfile(emptyDocument(), profile), 'all', TODAY, NOW);
const day = (doc: UserDocument, d: number, week = 2) => getWeek(doc, week, TODAY)[d]!;

it('een nieuw schema heeft alle weken', () => {
  expect(getTally(planned())).toMatchObject({ xp: 0, done: 0, total: 58 });
});

describe('afronden', () => {
  it('vraagt een afstand en telt die bij Adventures op', () => {
    expect(() => actions.finishTraining(planned(), slot, 'duurloop', { km: '' }, NOW)).toThrow('geldige afstand');
    const doc = actions.finishTraining(planned(), slot, 'duurloop', { km: '8,5' }, NOW);
    expect(day(doc, 1).status).toBe('done');
    expect(Object.values(getAdventure(doc).entries).map((e) => e.km)).toEqual([8.5]);
    const undone = actions.reopenTraining(doc, slot, NOW);
    expect(day(undone, 1).status).toBe('planned');
    expect(getAdventure(undone).entries).toEqual({});
  });

  it('vraagt geen afstand bij kracht, of als Adventures uit staat', () => {
    expect(isCompleted(actions.finishTraining(planned(), { week: 2, day: 0 }, 'kracht', { km: undefined }, NOW), { week: 2, day: 0 })).toBe(true);
    const off = actions.setAdventureEnabled(planned(), false, NOW);
    expect(isCompleted(actions.finishTraining(off, slot, 'duurloop', { km: undefined }, NOW), slot)).toBe(true);
  });
});

it('overslaan kan niet na afronden', () => {
  const doc = actions.finishTraining(planned(), slot, 'duurloop', { km: 8 }, NOW);
  expect(() => actions.skipTraining(doc, slot, true)).toThrow('voltooiing');
  expect(day(actions.skipTraining(planned(), slot, true), 1).status).toBe('skipped');
});

it('bewaart de beoordeling, en die telt mee voor volgende trainingen', () => {
  const s = { week: 2, day: 3 };
  const rated = actions.finishTraining(planned(), s, 'interval', { km: 9, rating: 'red', actualPace: '4:20', note: 'zwaar' }, NOW);
  expect(day(rated, 3).status).toBe('done');
  expect(getResult(rated, s)).toEqual({ km: 9, rating: 'red', actualPace: '4:20', treadmill: null, target: null, note: 'zwaar' });
  expect(getResult(actions.reopenTraining(rated, s, NOW), s)).toEqual({ km: null, rating: null, actualPace: '', treadmill: null, target: null, note: '' });
  expect(() => actions.finishTraining(planned(), s, 'interval', { km: 9, rating: 'red', actualPace: 'snel' }, NOW)).toThrow('m:ss');
  const twice = actions.finishTraining(rated, { week: 3, day: 3 }, 'interval', { km: 9, rating: 'red' }, NOW);
  expect(day(twice, 3, 5).trainings[0]!.quality!.correction).toEqual({ seconds: 5, count: 2 });
});

it('krachtregistraties toevoegen en verwijderen', () => {
  const s = { week: 2, day: 0 };
  const log = { exercise: 'Squat', sets: [{ reps: 8, weight: 60 }], note: '' };
  const doc = actions.addStrengthLog(planned(), s, log);
  expect(getStrengthLogs(doc, s)).toEqual([log]);
  expect(getStrengthLogs(actions.removeStrengthLog(doc, s, 0), s)).toEqual([]);
  expect(() => actions.addStrengthLog(planned(), s, { ...log, sets: [{ reps: 0, weight: 60 }] })).toThrow('herhalingen');
});

describe('verplaatsen', () => {
  it('toont de training op de nieuwe dag en telt hem één keer', () => {
    const doc = actions.moveTraining(planned(), slot, 2, TODAY, NOW);
    expect(day(doc, 1).trainings).toEqual([]);
    expect(day(doc, 2).trainings[0]!.slot).toEqual(slot);
    expect(getTally(doc).total).toBe(58);
    expect(getMove(actions.moveTraining(doc, slot, null, TODAY, NOW), slot)).toBeNull();
  });
  it('kan niet naar een dag die voorbij is', () => {
    expect(() => actions.moveTraining(planned(), slot, 0, '2026-12-08', NOW)).toThrow('latere dag');
  });
  it('leest ook verplaatsingen van de oude app en ruimt ze op', () => {
    const doc = planned();
    const old = { ...doc, preferences: { ...doc.preferences, 'replan-2-3': '{"target":4}' } };
    expect(getMove(old, { week: 2, day: 3 })).toBe(4);
    expect(getMove(actions.moveTraining(old, { week: 2, day: 3 }, null, TODAY, NOW), { week: 2, day: 3 })).toBeNull();
  });
});

it('vervangen bewaart wat er oorspronkelijk stond', () => {
  const doc = actions.swapTraining(planned(), { week: 2, day: 3 }, { type: 'wandelen', label: '30 min wandelen' }, NOW);
  expect(day(doc, 3).trainings[0]).toMatchObject({ label: '30 min wandelen', category: 'wandelen', replaces: '7 x 2 min', quality: null });
  const alternative = actions.chooseQualityAlternative(planned(), { week: 2, day: 3 }, 1);
  expect(day(alternative, 3).trainings[0]!.label).toBe('12 × 400 meter');
  const restored = actions.swapTraining(alternative, { week: 2, day: 3 }, null, NOW);
  expect(day(restored, 3).trainings[0]).toMatchObject({ label: '7 x 2 min', replaces: null });
});

it('verwijderen van een extra training houdt de andere afstanden bij de juiste training', () => {
  const date = '2026-12-09';
  let doc = planned();
  for (const name of ['A', 'B', 'C']) doc = actions.addExtra(doc, date, { name, libraryType: 'wandelen' });
  doc = actions.completeExtra(doc, date, 0, 'wandelen', true, 1, NOW);
  doc = actions.completeExtra(doc, date, 2, 'wandelen', true, 3, NOW);
  doc = actions.removeExtra(doc, date, 1);
  expect(getExtras(doc, date).map((x) => [x.name, x.completed])).toEqual([['A', true], ['C', true]]);
  expect(Object.entries(getAdventure(doc).entries).map(([k, e]) => [k, e.km])).toEqual([[`extra-${date}-0`, 1], [`extra-${date}-1`, 3]]);
});

describe('schema opnieuw maken', () => {
  const withProgress = () => actions.finishTraining(planned(), { week: 1, day: 3 }, 'interval', { km: 6 }, NOW);
  const later = '2026-12-08T10:00:00.000Z';

  it('"future" behoudt voortgang, eerdere weken en hun trainingssoort', () => {
    const doc = withProgress();
    const changed = actions.saveProfile(doc, { ...profile, schedule: ['rust', 'duurloop', 'rust', 'kracht', 'rust', 'tempoloop', 'rust'] });
    const next = actions.generatePlan(changed, 'future', TODAY, later);
    expect(getWeek(next, 1, TODAY)).toEqual(getWeek(doc, 1, TODAY));
    expect(day(next, 3).trainings[0]!.category).toBe('kracht');
    expect(getTally(next).xp).toBe(getTally(doc).xp);
  });

  it('"all" wist voortgang maar niet het profiel en de instellingen', () => {
    const doc = withProgress();
    const settings = { ...doc, preferences: { ...doc.preferences, [keys.rewardSettings]: '{"x":1}', [keys.showTests]: 'true' } };
    const next = actions.generatePlan(settings, 'all', TODAY, later);
    expect(getTally(next)).toMatchObject({ xp: 0, done: 0, total: 58 });
    expect(getAdventure(next).entries).toEqual({});
    expect(readKey(next, keys.showTests)).toBe(true);
    expect(getProfile(next)).toEqual({ ...profile, tests: [] });
  });

  it('wist niets als het profiel niet klopt', () => {
    const doc = withProgress();
    const broken = { ...doc, profile: { ...doc.profile, targetTime: '1:23' } };
    const before = JSON.stringify(broken);
    expect(() => actions.generatePlan(broken, 'all', TODAY, later)).toThrow('doeltijd');
    expect(JSON.stringify(broken)).toBe(before);
  });
});

it('verplichte trainingen worden gecontroleerd', () => {
  expect(() => actions.saveProfile(emptyDocument(), profile, ['fietsen'])).toThrow('fietsen');
});

it('de coach kijkt naar de laatste vier trainingen en de eerstvolgende', () => {
  const facts = getCoachFacts(parseDocument(legacy.progress.doc), '2026-12-10')!;
  expect(facts).toMatchObject({ recent: 4, recentDone: 3 });
  expect(facts.next!.date).toBe('2026-12-11');
});

it('merkt dat het schema niet meer bij het profiel past', () => {
  const doc = planned();
  expect(planIsOutdated(doc)).toBe(false);
  const changed = actions.saveProfile(doc, { ...profile, targetTime: '45:00' });
  expect(planIsOutdated(changed)).toBe(true);
  expect(planIsOutdated(actions.generatePlan(changed, 'future', TODAY, NOW))).toBe(false);
  // Schema's van de oude app hebben een korter kenmerk.
  const old = { ...doc, trainingPlan: { ...doc.trainingPlan, profileFingerprint: JSON.stringify({ startDate: profile.startDate, weeks: profile.weeks }) } };
  expect(planIsOutdated(old)).toBe(false);
  expect(planIsOutdated(actions.saveProfile(old, { ...profile, longestKm: 14 }))).toBe(true);
});

describe('gelopen kilometers per week', () => {
  const day = (doc: UserDocument, week: number, category: string) => getWeek(doc, week, '').flatMap((d) => d.trainings).find((t) => t.category === category)!;
  const later = (week: number) => getWeek(planned(), week, '')[0]!.date;
  const run = (doc: UserDocument, week: number, km: string) => actions.finishTraining(doc, day(doc, week, 'duurloop').slot, 'duurloop', { km }, NOW);
  it('telt afgeronde lopen en extra lopen, geen wandelingen', () => {
    let doc = run(planned(), 1, '12,5');
    const date = getWeek(doc, 1, '')[0]!.date;
    for (const [i, type] of (['duurloop', 'wandelen'] as const).entries()) {
      doc = actions.addExtra(doc, date, { name: type, libraryType: type });
      doc = actions.completeExtra(doc, date, i, type, true, '5', NOW);
    }
    expect(getRunKm(doc, later(3)).slice(0, 4)).toEqual([{ km: 17.5, estimated: false }, null, { km: 0, estimated: false }, null]);
  });
  it('zonder ingevulde afstand telt Garmin, en anders de geplande afstand', () => {
    const doc = run(actions.setAdventureEnabled(planned(), false, NOW), 1, ''), t = day(doc, 1, 'duurloop');
    const date = getWeek(doc, 1, '').find((d) => d.trainings.includes(d.trainings.find((x) => x.slot.day === t.slot.day)!))!.date, plan = Number(t.label.match(/^[\d.]+/)![0]);
    expect(getRunKm(doc, later(2))[0]).toEqual({ km: plan, estimated: true });
    expect(getRunKm(doc, later(2), new Map([[date, 21.1]]))[0]).toEqual({ km: 21.1, estimated: false });
    expect(getRunKm(run(doc, 1, '9'), later(2), new Map([[date, 21.1]]))[0]).toEqual({ km: 9, estimated: false });
    // Gekoppeld maar niet afgevinkt telt ook.
    expect(getRunKm(planned(), later(2), new Map([[date, 21.1]]))[0]).toEqual({ km: 21.1, estimated: false });
  });
  it('herkent een loop aan het tempo', () => {
    expect(isRunningActivity({ name: 'Nijmegen Hardlopen', km: 21.1, seconds: 6600 })).toBe(true);
    expect(isRunningActivity({ name: 'Nijmegen', km: 5, seconds: 3600 })).toBe(false);
    expect(isRunningActivity({ name: 'Fietsen', km: 20, seconds: 3600 })).toBe(false);
  });
  it('een losse testloop telt mee', () => {
    const doc = run(planned(), 1, '10'), date = getWeek(doc, 1, '').find((d) => !d.trainings.some((t) => t.status === 'done'))!.date;
    expect(getRunKm(actions.saveTest(doc, { date, km: 3, seconds: 700, place: 'treadmill', incline: 2, allOut: true, note: '', use: true }, later(2)), later(2))[0]!.km).toBe(13);
  });
});
