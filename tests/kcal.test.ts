import { describe, expect, it } from 'vitest';
import * as actions from '../src/data/actions';
import { emptyDocument, parseDocument, type UserDocument } from '../src/data/document';
import { getKcal, hasKcalLog, kcalOf, syncKcal } from '../src/data/kcal';
import { keys } from '../src/data/keys';
import { mergeDocuments } from '../src/data/merge';
import { distanceNeed, getTally, getWeek } from '../src/data/read';
import { distanceFromLabel, kcalFor, kcalPerKg } from '../src/domain/kcal';
import { readProfile } from '../src/domain/profile';
import { LEVELS, levelName, standingFor, weekStreak } from '../src/domain/rewards';
import legacy from './fixtures/legacy-results.json';

const NOW = '2026-12-01T10:00:00.000Z', TODAY = '2026-12-07', DATE = '2026-12-09';
const profile = readProfile(legacy.plans.time10.profile)!;
const planned = () => actions.generatePlan(actions.saveProfile(emptyDocument(), profile), 'all', TODAY, NOW);
const total = (doc: UserDocument) => getKcal(doc).total;
const run = (doc: UserDocument, week: number, km: number) => actions.finishTraining(doc, { week, day: 1 }, 'duurloop', { km }, NOW);
const weigh = (doc: UserDocument, weightKg: number | null) => actions.saveProfile(doc, { ...profile, weightKg });
const extra = (doc: UserDocument, index: number, type: 'wandelen' | 'kracht' | 'fietsen', km?: number) =>
  actions.finishExtra(actions.addExtra(doc, DATE, { name: type, libraryType: type }), DATE, index, type, { km }, NOW);

describe('berekening', () => {
  it('10 km hardlopen is ongeveer het gewicht keer tien', () => {
    expect(kcalFor(kcalPerKg('interval', 10), 75)).toBe(750);
    expect(kcalFor(kcalPerKg('fietsen', 30), 80)).toBe(720);
    expect(kcalFor(kcalPerKg('kracht', null), 75)).toBe(190);
  });
  it('schat de afstand uit de omschrijving', () => {
    expect(distanceFromLabel('duurloop', '8,5 km rustig')).toBe(8.5);
    expect(distanceFromLabel('duurloop', 'Wedstrijd: 21,1 km')).toBe(21.1);
    expect(distanceFromLabel('wandelen', '30 min wandelen')).toBe(2.5);
    expect(distanceFromLabel('fietsen', '45 min rustig fietsen')).toBe(15);
    expect(distanceFromLabel('duurloop', 'Run-walk opbouw: 5 min wandelen + 6 × (1,5 min rustig hardlopen / 2 min wandelen) + 5 min wandelen')).toBeCloseTo(9 / 7.5 + 22 / 12);
    expect(distanceFromLabel('duurloop', 'Run-walk opbouw: 5 min wandelen + 25 min rustig hardlopen + 5 min wandelen')).toBeCloseTo(25 / 7.5 + 10 / 12);
  });
});

describe('ladder', () => {
  it('loopt steeds op en gaat door na het hoogste level', () => {
    LEVELS.forEach((l, i) => i && expect(l.kcal).toBeGreaterThan(LEVELS[i - 1]!.kcal));
    expect(standingFor(0)).toMatchObject({ number: 1, share: 0 });
    expect(standingFor(18400)).toMatchObject({ number: 5, next: { name: 'Uitblinker', kcal: 30000 } });
    expect(standingFor(149999).number).toBe(9);
    expect(standingFor(150000)).toMatchObject({ number: 10, stars: 0, next: { kcal: 200000 } });
    expect(standingFor(260000)).toMatchObject({ number: 10, stars: 2, share: 0.2, next: { name: '3e ster', kcal: 300000 } });
    expect(levelName(standingFor(260000))).toBe('Goal Master ⭐⭐');
  });
  it('telt volle weken op rij; de lopende week breekt de reeks niet', () => {
    const weeks = (...full: boolean[]) => full.map((done, i) => ({ week: i + 1, done }));
    expect(weekStreak(weeks(true, false, true, true, false), 5)).toBe(2);
    expect(weekStreak(weeks(true, false, true, true, true), 5)).toBe(3);
    expect(weekStreak(weeks(true, false, false), 3)).toBe(0);
    expect(weekStreak([{ week: 1, done: true }, { week: 3, done: true }], 3)).toBe(2);
  });
});

describe('trainingen', () => {
  it('afronden telt op, ongedaan maken haalt het weg, een andere afstand past het aan', () => {
    const doc = run(planned(), 2, 10);
    expect(total(doc)).toBe(750);
    expect(total(run(doc, 2, 12))).toBe(900);
    expect(total(actions.reopenTraining(doc, { week: 2, day: 1 }, NOW))).toBe(0);
  });
  it('extra trainingen tellen mee en blijven bij de juiste training', () => {
    const doc = extra(extra(extra(planned(), 0, 'wandelen', 10), 1, 'kracht'), 2, 'fietsen', 20);
    expect(getKcal(doc).groups.map((g) => [g.name, g.kcal])).toEqual([['Wandelen', 530], ['Fietsen', 450], ['Kracht', 190]]);
    expect(getKcal(actions.removeExtra(doc, DATE, 0)).groups.map((g) => [g.name, g.kcal])).toEqual([['Fietsen', 450], ['Kracht', 190]]);
  });
  it('ook zonder Adventures telt een ingevulde wandelafstand, en kan die achteraf', () => {
    const off = actions.setAdventureEnabled(planned(), false, NOW), id = `extra-${DATE}-0`;
    const walk = actions.addExtra(off, DATE, { name: 'Wandelen', note: '30 min wandelen', libraryType: 'wandelen' });
    const finish = (doc: UserDocument, km: string) => actions.finishExtra(doc, DATE, 0, 'wandelen', { km }, NOW);
    expect(distanceNeed(off, 'wandelen')).toBe('optional');
    expect(kcalOf(walk, id)).toBeNull();
    expect(kcalOf(finish(walk, '5'), id)).toBe(260);
    // Leeg gelaten: geschat uit de omschrijving.
    expect(kcalOf(finish(walk, ''), id)).toBe(130);
    expect(kcalOf(finish(finish(walk, ''), '5'), id)).toBe(260);
  });
  it('een losse testloop telt, maar niet dubbel naast een afgeronde loop', () => {
    const date = getWeek(planned(), 2, '')[1]!.date, test = { date, km: 5, seconds: 1200, place: 'road' as const, incline: 0, allOut: true, note: '', use: true };
    const doc = actions.saveTest(planned(), test, '2027-01-01');
    expect(total(doc)).toBe(380);
    expect(total(run(doc, 2, 10))).toBe(750);
    expect(total(actions.removeTest(doc, date))).toBe(0);
  });
});

describe('gewicht', () => {
  it('het eerste gewicht geldt ook voor eerdere trainingen, een later gewicht alleen voor nieuwe', () => {
    const first = weigh(run(planned(), 3, 10), 80);
    expect(total(first)).toBe(800);
    const later = weigh(first, 60);
    expect(total(later)).toBe(800);
    expect(total(run(later, 2, 10))).toBe(1400);
    // Weer leeg: nieuwe trainingen rekenen met 75 kg.
    expect(total(run(weigh(later, null), 2, 10))).toBe(1550);
    expect(total(weigh(weigh(later, null), 100))).toBe(800);
  });
  it('controleert de invoer', () => {
    expect(() => weigh(planned(), 7)).toThrow('30 tot 250');
    expect(() => weigh(planned(), NaN)).toThrow('30 tot 250');
  });
});

describe('logboek', () => {
  const old = parseDocument(legacy.progress.doc);
  it('neemt eerdere trainingen één keer over', () => {
    expect(hasKcalLog(old)).toBe(false);
    const doc = syncKcal(old);
    expect(hasKcalLog(doc)).toBe(true);
    expect(getKcal(doc)).toEqual(getKcal(old));
    expect(getKcal(doc).groups.reduce((sum, g) => sum + g.count, 0)).toBeGreaterThanOrEqual(getTally(old).done);
    expect(total(doc)).toBeGreaterThan(0);
    expect(syncKcal(doc)).toEqual(doc);
  });
  it('blijft staan bij een volledig nieuw schema en loopt daarna door', () => {
    const doc = actions.generatePlan(run(planned(), 2, 10), 'all', TODAY, NOW);
    expect(getTally(doc).done).toBe(0);
    expect(total(doc)).toBe(750);
    expect(total(run(doc, 2, 10))).toBe(1500);
  });
  it('verandert niet door een ander of korter schema', () => {
    const doc = run(run(planned(), 3, 10), 2, 10);
    const other = actions.saveProfile(doc, { ...profile, goalType: 'fitness', targetTime: '', weeks: 6, schedule: ['rust', 'kracht', 'rust', 'rust', 'rust', 'rust', 'rust'] });
    expect(total(actions.generatePlan(other, 'future', TODAY, NOW))).toBe(1500);
    const resting = actions.generatePlan(other, 'future', '2026-12-09', NOW);
    expect(getWeek(resting, 2, '')[1]!.trainings[0]?.category).not.toBe('duurloop');
    expect(total(syncKcal(resting))).toBe(1500);
    const late = actions.finishTraining(planned(), { week: 9, day: 1 }, 'duurloop', { km: 10 }, NOW);
    expect(total(actions.saveProfile(late, { ...profile, goalType: 'fitness', targetTime: '', weeks: 6 }))).toBe(750);
  });
  it('trainingen van twee apparaten komen samen', () => {
    const base = planned(), merged = mergeDocuments(base, run(base, 3, 10), run(base, 2, 10));
    expect(total(merged)).toBe(1500);
  });
  it('herstelt een training die een oude versie van de app afvinkte', () => {
    const doc = planned();
    const ticked = { ...doc, results: { ...doc.results, [keys.completed({ week: 2, day: 1 })]: 'true' } };
    expect(getKcal(syncKcal(ticked))).toMatchObject({ estimated: 1 });
  });
});
