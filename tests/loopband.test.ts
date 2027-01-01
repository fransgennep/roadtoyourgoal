import { describe, expect, it } from 'vitest';
import { finishTraining, generatePlan, saveProfile } from '../src/data/actions';
import { emptyDocument } from '../src/data/document';
import { getResult } from '../src/data/read';
import { beltSpeeds, beltText, comparePace, outdoorPace, paceOf } from '../src/domain/treadmill';
import type { Profile } from '../src/domain/types';

const TARGET = { fast: 255, slow: 261 }, NOW = '2027-01-01T18:00:00.000Z', slot = { week: 1, day: 1 };
const runner: Profile = { raceTitle: '', pr10k: '42:00', startDate: '2026-11-30', goalType: 'time', distanceKm: 10, targetTime: '40:00', terrain: 'road', weeks: 10, currentKm: 45, longestKm: 15, schedule: ['rust', 'tempoloop', 'rust', 'duurloop', 'rust', 'rust', 'duurloop'] };

describe('van loopband naar buiten', () => {
  it('1% is gelijk aan buiten, minder helling is lichter en meer is zwaarder', () => {
    expect(outdoorPace(240, 1)).toBe(240);
    expect(outdoorPace(240, 0)).toBeGreaterThan(240);
    expect(outdoorPace(240, 3)).toBeLessThan(240);
    expect(Math.round(outdoorPace(paceOf(16.2), 0))).toBe(227);
  });
  it('geeft de snelheid voor de band bij het richttempo', () => expect(beltSpeeds(TARGET)).toBe('13,8–14,1 km/u'));
  it('legt het verschil met het plan uit', () => {
    expect(comparePace(253, TARGET)).toMatchObject({ state: 'good' });
    expect(comparePace(245, TARGET).text).toBe('Dat is 10 seconden per km sneller dan gepland.');
    expect(comparePace(280, TARGET).text).toContain('19 seconden per km rustiger');
    expect(beltText(paceOf(16.2), 0, TARGET)).toBe('3:42/km op de band, met 0% helling ongeveer 3:47/km buiten. Dat is 28 seconden per km sneller dan gepland. Dus zwaarder dan bedoeld. Ging het makkelijk? Dan geeft de band misschien een te hoge snelheid aan.');
    expect(beltText(paceOf(14), 1, null)).toBe('4:17/km, op 1% helling ongeveer gelijk aan buiten.');
  });
});

it('bewaart snelheid en helling, en het tempo volgt daaruit', () => {
  const doc = generatePlan(saveProfile(emptyDocument(), runner), 'all', runner.startDate, NOW);
  const save = (treadmill: { speed: number | null; incline: number } | null, rating: 'green' | null = 'green') => finishTraining(doc, slot, 'tempoloop', { km: 8, rating, actualPace: '4:20', treadmill }, NOW);
  expect(getResult(save({ speed: 16.2, incline: 0 }), slot)).toMatchObject({ actualPace: '3:42', treadmill: { speed: 16.2, incline: 0 } });
  expect(getResult(save({ speed: null, incline: 1 }), slot)).toMatchObject({ actualPace: '', treadmill: { speed: null, incline: 1 } });
  expect(getResult(finishTraining(doc, slot, 'tempoloop', { km: 8, rating: 'green', target: TARGET }, NOW), slot).target).toEqual(TARGET);
  expect(getResult(save(null), slot)).toMatchObject({ actualPace: '4:20', treadmill: null });
  expect(() => save({ speed: 162, incline: 0 })).toThrow('5 tot 28');
  expect(() => save({ speed: 14, incline: 20 })).toThrow('0 tot 10%');
  expect(() => save({ speed: 14, incline: 1 }, null)).toThrow('hoe zwaar');
});
