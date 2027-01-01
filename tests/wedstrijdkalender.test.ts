import { describe, expect, it } from 'vitest';
import { generatePlan, removeRace, saveProfile, saveRace } from '../src/data/actions';
import { emptyDocument } from '../src/data/document';
import { mergeDocuments } from '../src/data/merge';
import { getRaces } from '../src/data/read';
import { countdown, gapText, raceDetail, type Race } from '../src/domain/race';
import type { Profile } from '../src/domain/types';

const NOW = '2027-01-01T18:00:00.000Z';
const runner: Profile = { raceTitle: 'Stevensloop', pr10k: '42:00', startDate: '2026-11-30', goalType: 'time', distanceKm: 10, targetTime: '40:00', raceDate: '2027-03-21', terrain: 'road', weeks: 16, currentKm: 45, longestKm: 15, schedule: ['rust', 'duurloop', 'interval', 'rust', 'tempoloop', 'rust', 'duurloop'] };
const race = (date: string, name: string, more: Partial<Race> = {}): Race => ({ date, name, kind: 'trail', km: 50, climb: 1600, note: '', result: '', ...more });
const base = generatePlan(saveProfile(emptyDocument(), runner), 'all', runner.startDate, NOW);
const names = (doc: typeof base) => getRaces(doc).map((r) => r.name);

describe('wedstrijdkalender', () => {
  const both = saveRace(saveRace(base, race('2027-05-15', 'Backyard')), race('2027-01-30', ' Vaals '));
  it('staat op datum, met het hoofddoel uit het profiel erbij', () => {
    expect(names(both)).toEqual(['Vaals', 'Stevensloop', 'Backyard']);
    expect(getRaces(both).filter((r) => r.goal)).toMatchObject([{ date: '2027-03-21', km: 10, note: 'Doel: 40:00' }]);
  });
  it('verplaatsen en verwijderen laat niets achter', () => {
    const moved = saveRace(both, race('2027-01-31', 'Vaals'), '2027-01-30');
    expect(getRaces(moved).map((r) => r.date)).toEqual(['2027-01-31', '2027-03-21', '2027-05-15']);
    expect(names(removeRace(moved, '2027-01-31'))).toEqual(['Stevensloop', 'Backyard']);
  });
  it('weigert een lege naam, een bezette dag en onmogelijke getallen', () => {
    expect(() => saveRace(both, race('2027-02-02', ' '))).toThrow('naam');
    expect(() => saveRace(both, race('', 'X'))).toThrow('datum');
    expect(() => saveRace(both, race('2027-01-30', 'X'))).toThrow('al een wedstrijd');
    expect(() => saveRace(both, race('2027-05-15', 'Vaals'), '2027-01-30')).toThrow('al een wedstrijd');
    expect(() => saveRace(both, race('2027-03-21', 'X'))).toThrow('hoofddoel');
    expect(() => saveRace(both, race('2027-02-02', 'X', { km: NaN }))).toThrow('afstand');
    expect(() => saveRace(both, race('2027-02-02', 'X', { climb: -1 }))).toThrow('hoogtemeters');
  });
  it('blijft staan bij een volledig nieuw schema', () => expect(names(generatePlan(both, 'all', '2027-01-04', NOW))).toEqual(names(both)));
  it('houdt wedstrijden van twee apparaten allebei', () =>
    expect(names(mergeDocuments(base, saveRace(base, race('2027-01-30', 'Vaals')), saveRace(base, race('2027-05-15', 'Backyard'))))).toEqual(['Vaals', 'Stevensloop', 'Backyard']));
  it('telt af en beschrijft', () => {
    expect([countdown('2027-01-01', '2027-01-01'), countdown('2027-01-02', '2027-01-01'), countdown('2027-01-30', '2027-01-01'), countdown('2027-03-21', '2027-01-01')]).toEqual(['vandaag', 'morgen', 'over 29 dagen', 'over 11 weken']);
    expect([gapText('2027-01-30', '2027-03-21'), gapText('2027-01-30', '2027-01-31')]).toEqual(['7 weken ertussen', '1 dag ertussen']);
    expect(raceDetail(race('', ''))).toBe('Trail · 50 km · 1.600 hoogtemeters');
    expect(raceDetail({ name: 'Vaste ronde', kind: 'backyard', km: 80.5, climb: null })).toBe('Backyard ultra · Doel: 80,5 km, 12 rondes');
  });
});
