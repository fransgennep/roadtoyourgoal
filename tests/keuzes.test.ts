import { describe, expect, it } from 'vitest';
import * as actions from '../src/data/actions';
import { applyLibrary, closestTraining } from '../src/data/apply-library';
import { emptyDocument, type UserDocument } from '../src/data/document';
import { EMPTY_LIBRARY, libraryItems, runItems, type Library } from '../src/data/library';
import { getWeek } from '../src/data/read';
import { currentVolume, reviewGoal } from '../src/domain/goal';
import { qualityWorkout, raceTime, vdot } from '../src/domain/pace';
import { generateWeek } from '../src/domain/plan';
import { readProfile } from '../src/domain/profile';
import type { Profile } from '../src/domain/types';
import legacy from './fixtures/legacy-results.json';

const NOW = '2026-12-01T10:00:00.000Z', TODAY = '2026-12-07';
const profile = readProfile(legacy.plans.time10.profile)!;
const plan = (p: Profile = profile) => actions.generatePlan(actions.saveProfile(emptyDocument(), p), 'all', TODAY, NOW);
const apply = (doc: UserDocument, library: Library = EMPTY_LIBRARY, today = TODAY) => applyLibrary(doc, library, today, NOW);
const titles = (doc: UserDocument, category: string) => Array.from({ length: 10 }, (_, i) => getWeek(doc, i + 1, TODAY)).flat().flatMap((d) => d.trainings).filter((t) => t.category === category).map((t) => t.label);
const idOf = (doc: UserDocument, title: string) => runItems(doc, 'interval').find((x) => x.title === title)!.id;

describe('uitgezette trainingen verdwijnen uit het schema', () => {
  it('vervangt ze door iets vergelijkbaars en zet ze ook weer terug', () => {
    const doc = plan();
    // De standaardlijst schrijft "3 × 1 km", het programma "3 x 1 km".
    expect(titles(doc, 'interval').filter((x) => x === '3 x 1 km')).toHaveLength(3);
    const off = apply(actions.setRunEnabled(doc, idOf(doc, '3 × 1 km'), false));
    // Week 1 begint op woensdag 2 december en ligt voor vandaag: die blijft staan.
    expect(titles(off, 'interval')[0]).toBe('3 x 1 km');
    expect(titles(off, 'interval')[6]).not.toBe('3 x 1 km');
    expect(getWeek(off, 7, TODAY)[3]!.trainings[0]).toMatchObject({ replaces: '3 x 1 km', category: 'interval' });
    expect(titles(apply(actions.setRunEnabled(off, idOf(doc, '3 × 1 km'), true)), 'interval')).toEqual(titles(doc, 'interval'));
  });
  it('trainingen uit het programma staan ook in de lijst', () => {
    const doc = plan(), item = runItems(doc, 'interval').find((x) => x.id.startsWith('program-'))!;
    expect(titles(doc, 'interval')).toContain(item.title);
    expect(titles(apply(actions.setRunEnabled(doc, item.id, false)), 'interval')).not.toContain(item.title);
  });
  it('laat eigen keuzes en afgeronde trainingen met rust', () => {
    let doc = actions.swapTraining(plan(), { week: 7, day: 3 }, { type: 'fietsen', label: '45 min rustig fietsen' }, NOW);
    doc = actions.finishTraining(doc, { week: 3, day: 3 }, 'interval', { km: 9 }, NOW);
    const off = actions.setRunEnabled(doc, idOf(doc, '3 × 1 km'), false);
    const result = apply(off);
    expect(getWeek(result, 7, TODAY)[3]!.trainings[0]!.label).toBe('45 min rustig fietsen');
    expect(getWeek(result, 3, TODAY)[3]!.trainings[0]!.label).toBe('3 x 1 km');
  });
  it('geldt ook voor wandelen', () => {
    const library = { ...EMPTY_LIBRARY, enabled: { wandelen: ['60 min wandelen'] } };
    const week = getWeek(apply(plan(), library), 4, TODAY)[4]!;
    expect(week.trainings[0]!.label).toBe('60 min wandelen');
  });
  it('kiest op zwaarte, en heuvels alleen voor heuvels', () => {
    expect(closestTraining('5 x 1 km', ['10 × 1 min', '6 × 4 min heuvelop', '6 × 4 min', '3 × 1 km'])).toBe('6 × 4 min');
    expect(closestTraining('5 x 1 km', [])).toBeNull();
  });
  it('nieuw schema wist oude aanpassingen in de nieuwe weken', () => {
    const doc = actions.moveTraining(plan(), { week: 4, day: 3 }, 2, TODAY, NOW);
    expect(getWeek(actions.generatePlan(doc, 'future', TODAY, NOW), 4, TODAY)[3]!.trainings).toHaveLength(1);
  });
});

it('eigen looptraining en video toevoegen en weghalen', () => {
  let doc = actions.addRun(plan(), 'personal-1', 'interval', '7 × 90 sec');
  expect(runItems(doc, 'interval').at(-1)).toEqual({ id: 'personal-1', title: '7 × 90 sec', own: true, enabled: true });
  expect(runItems(actions.setRunEnabled(doc, 'personal-1', false), 'interval').at(-1)!.enabled).toBe(false);
  expect(runItems(actions.removeRun(doc, 'personal-1'), 'interval').some((x) => x.own)).toBe(false);
  doc = actions.addVideo(doc, 'abcdefghijk', 'Yoga', '');
  const library = { ...EMPTY_LIBRARY, enabled: { thuisvideo: ['video:personal-abcdefghijk'] }, videos: [{ id: '9', title: 'Dubbel', description: '', url: 'https://youtu.be/abcdefghijk' }] };
  expect(libraryItems(doc, library, 'thuisvideo')).toMatchObject([{ name: 'Yoga', own: true, enabled: true }]);
  expect(libraryItems(actions.removeVideo(doc, 'abcdefghijk'), library, 'thuisvideo')).toEqual([]);
});

it('heuveltraining krijgt geen tempo per kilometer', () => {
  expect(qualityWorkout(profile, 3, 'interval', [], '8 × 2 min heuvelop').target).toBeNull();
});

describe('doelcheck', () => {
  const review = (changes: Partial<Profile>) => {
    const p: Profile = { ...profile, targetTime: '40:00', pr10k: '42:00', currentKm: 36, longestKm: 15, ...changes };
    return reviewGoal(p, Array.from({ length: p.weeks }, (_, i) => generateWeek(p, i + 1, NOW)));
  };
  const own: Profile['schedule'] = ['plyometrisch', 'duurloop', 'interval', 'rust', 'kracht', 'plyometrisch', 'duurloop'];
  it('omrekenen naar een wedstrijdtijd klopt', () => expect(raceTime(vdot(10, 2520), 10)).toBeCloseTo(2520, 0));
  it('zegt eerlijk dat het schema niet op het doel uitkomt', () => {
    const { level, checks } = review({ schedule: own });
    expect(Math.round(level!.end)).toBe(40 * 60 + 44);
    expect(checks.map((c) => c.title)).toEqual(['Je doel is ambitieus voor één schema', 'Je mist een tempoloop', 'Je kilometers passen bij wat je gewend bent']);
  });
  it('vergelijkt de omvang vanaf deze week met wat je echt liep', () => {
    const p: Profile = { ...profile, targetTime: '40:00', pr10k: '42:00', currentKm: 35, longestKm: 15, schedule: ['kracht', 'duurloop', 'interval', 'rust', 'tempoloop', 'rust', 'duurloop'] };
    const plans = Array.from({ length: p.weeks }, (_, i) => generateWeek(p, i + 1, NOW));
    const titles = (run: (number | null)[], week = 5) => reviewGoal(p, plans, week, run).checks.map((c) => c.title);
    expect(titles([35, 37, 39, 31])).toContain('Je kilometers passen bij wat je gewend bent');
    expect(titles([20, 24, 25, 18])).toContain('De stap naar deze week is groot');
    expect(titles([55, 60, 58, 56])).toContain('Je loopt minder dan je gewend bent');
    expect(titles([20, 24, 25, 18], p.weeks)).toContain('Je bouwt nu af');
    expect(currentVolume(p, [90, null, 30, null, 40, 99], 6)).toEqual({ km: 35, weeks: 2 });
    // Net opgebouwd: een oude rustige week telt niet meer mee. Net rust gehad: de basis blijft staan.
    expect(titles([8, 26, 36, 37])).toContain('Je kilometers passen bij wat je gewend bent');
    expect(currentVolume(p, [8, 26, 36, 38], 5)).toEqual({ km: 37, weeks: 2 });
    expect(currentVolume(p, [40, 40, 40, 10], 5)).toEqual({ km: 32.5, weeks: 4 });
    expect(currentVolume(p, [null, null, null, 20], 5)).toEqual({ km: 35, weeks: 0 });
    expect(currentVolume(p, [8, 26, null, null], 5)).toEqual({ km: 35, weeks: 0 });
  });
  it('ziet een doel dat dichtbij ligt of al gehaald is', () => {
    expect(review({ pr10k: '40:20' }).checks[0]!.state).toBe('good');
    expect(review({ pr10k: '39:30' }).checks[0]!.title).toBe('Je doel ligt binnen bereik');
    expect(review({ pr10k: '' }).checks[0]!.title).toContain('onbekend');
  });
  it.each([[5, '22:00', 8], [10, '45:00', 10], [21.1, '1:45:00', 12], [42.2, '3:45:00', 12]])('werkt voor %s km in %s', (distanceKm, targetTime, weeks) => {
    const { level, weekKm, checks } = review({ distanceKm, targetTime, weeks, pr10k: '49:00', schedule: ['rust', 'interval', 'duurloop', 'rust', 'tempoloop', 'rust', 'duurloop'] });
    expect(level!.goal).toBeLessThan(level!.now);
    expect(level!.end).toBeLessThan(level!.now);
    expect(weekKm).toHaveLength(weeks);
    expect(checks.length).toBeGreaterThan(1);
  });
  it('telt kilometers van een tempoloop of testloop maar één keer', () => {
    const p: Profile = { ...profile, distanceKm: 42.2, targetTime: '3:30:00', weeks: 12, pr10k: '46:00', currentKm: 50, longestKm: 22, schedule: ['rust', 'interval', 'duurloop', 'rust', 'tempoloop', 'rust', 'duurloop'] };
    const { weekKm } = reviewGoal(p, Array.from({ length: 12 }, (_, i) => generateWeek(p, i + 1, NOW)));
    expect(Math.max(...weekKm)).toBeLessThan(50 * 1.45);
    weekKm.forEach((km, i) => { if (i && (i + 1) % 4 !== 1) expect(km / weekKm[i - 1]!, `week ${i + 1}`).toBeLessThan(1.15); });
  });
  it('waarschuwt voor een marathon met te weinig kilometers', () => {
    const titles = review({ distanceKm: 42.2, targetTime: '3:30:00', weeks: 12, currentKm: 20, longestKm: 10, schedule: ['rust', 'interval', 'rust', 'rust', 'rust', 'rust', 'duurloop'] }).checks.map((c) => c.title);
    expect(titles).toContain('Je 10 km-tijd voorspelt nu te veel');
    expect(titles).toContain('Je loopt 2 keer per week');
  });
  it('werkt ook voor uitlopen en fitter worden', () => {
    expect(review({ goalType: 'finish', distanceKm: 21.1, weeks: 12, targetTime: '' }).checks.length).toBeGreaterThan(0);
    expect(review({ goalType: 'fitness', targetTime: '' }).checks).toEqual([]);
  });
});
