import { describe, expect, it } from 'vitest';
import { easyHeartRate, higherMax } from '../src/domain/heart-rate';
import { lapsFromGarmin, pointsFromGarmin, readZones } from '../src/data/garmin';
import { findBlocks, parseStructure } from '../src/domain/garmin/blocks';
import { reviewEasy, reviewQuality } from '../src/domain/garmin/review';
import { isIncomplete, kilometreSplits, thinOut, timeInZones, toSamples, type Sample } from '../src/domain/garmin/series';
import { zonesFromMax } from '../src/domain/heart-rate';

const MAX = 190;
/** Bouwt een training uit delen van [seconden, tempo per km, hartslag], met ruis zoals een echte GPS. */
function run(parts: [seconds: number, pace: number, hr: number][], step = 1): Sample[] {
  const raw: Record<string, number>[] = [];
  let t = 0, distance = 0, hr = 110, seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  for (const [seconds, pace, target] of parts) {
    for (let i = 0; i < seconds; i += step, t += step) {
      hr += (target - hr) * (1 - Math.exp(-step / 25));
      const speed = (1000 / pace) * (1 + noise() * 0.05);
      distance += speed * step;
      raw.push({ time: 1.7e12 + t * 1000, speed, hr, distance, lat: 51.8, lon: 5.8 });
    }
  }
  return toSamples(raw);
}
const WARM: [number, number, number] = [900, 340, 135], COOL: [number, number, number] = [600, 350, 140], REST: [number, number, number] = [120, 420, 140];
/** Training van herhalingen met een vaste afstand. */
const intervals = (metres: number, paces: number[], hr = 175) =>
  run([WARM, ...paces.flatMap((p): [number, number, number][] => [[Math.round((metres * p) / 1000), p, hr], REST]), COOL]);
const target = { fast: 238, slow: 244 };
const review = (samples: Sample[], title = '5 x 1,2 km', extra = {}) =>
  reviewQuality({ type: 'interval', title, target, samples, laps: [], maxHr: MAX, ...extra });

describe('hele training telt mee', () => {
  const long = run([[4500, 330, 145]]);
  it('hartslagzones gaan over alle 75 minuten', () => {
    const total = timeInZones(long, zonesFromMax(MAX))!.reduce((s, z) => s + z.seconds, 0);
    expect(total / 60).toBeCloseTo(75, 0);
  });
  it('uitdunnen houdt begin en eind', () => {
    const thin = thinOut(long);
    expect([thin.length, thin[0]!.t, thin.at(-1)!.t]).toEqual([3600, 0, 4499]);
    expect(timeInZones(thin, zonesFromMax(MAX))!.reduce((s, z) => s + z.seconds, 0) / 60).toBeCloseTo(75, 0);
  });
  it('herkent trainingen die de oude app na 2000 punten afkapte', () => {
    expect(isIncomplete(long.slice(0, 2000), 4500)).toBe(true);
    expect(isIncomplete(thinOut(long), 4500)).toBe(false);
  });
  it('maakt splits per kilometer', () => {
    const splits = kilometreSplits(long);
    expect(splits).toHaveLength(13);
    for (const s of splits) expect(Math.abs(s.seconds - 330)).toBeLessThan(5);
  });
});

it('leest de opbouw van een training', () => {
  expect(parseStructure('5 x 1,2 km')).toEqual({ repeats: 5, metres: 1200, seconds: null });
  expect(parseStructure('12 × 400 meter')).toEqual({ repeats: 12, metres: 400, seconds: null });
  expect(parseStructure('10 × 2 minuten fartlek')).toEqual({ repeats: 10, metres: null, seconds: 120 });
  expect(parseStructure('20 min tempo')).toEqual({ repeats: 1, metres: null, seconds: 1200 });
  expect(parseStructure('8 km HM-tempo')).toEqual({ repeats: 1, metres: 8000, seconds: null });
  expect(parseStructure('Piramide 1-2-3-4-3-2-1')).toBeNull();
});

describe('snelle delen herkennen', () => {
  it.each([[1200, 5, 241], [400, 10, 225], [2000, 3, 250], [600, 8, 235]])('%i m × %i', (metres, n, pace) => {
    const blocks = findBlocks(intervals(metres, Array(n).fill(pace)), [], { repeats: n, metres, seconds: null });
    expect(blocks).toHaveLength(n);
    for (const b of blocks) {
      expect(Math.abs(b.pace - pace)).toBeLessThan(5);
      expect(Math.abs(b.metres / metres - 1)).toBeLessThan(0.07);
    }
  });
  it('ook als het tempo inzakt of er versnellingen in de warming-up zitten', () => {
    expect(findBlocks(intervals(1200, [235, 240, 248, 256, 264]), [], parseStructure('5 x 1,2 km'))).toHaveLength(5);
    const strides = run([[600, 340, 135], [25, 200, 150], [60, 400, 140], [25, 200, 150], [120, 400, 135], ...[1, 2, 3, 4].flatMap((): [number, number, number][] => [[241, 241, 175], REST]), COOL]);
    expect(findBlocks(strides, [], parseStructure('4 x 1 km'))).toHaveLength(4);
  });
  it('ziet geen blokken in een gelijkmatige duurloop', () => {
    expect(findBlocks(run([[3000, 330, 145]]), [], parseStructure('5 x 1 km'))).toEqual([]);
    expect(review(run([[3000, 330, 145]])).verdict).toBe('unknown');
  });
  it('heeft geen rondes nodig: één split over de hele training is genoeg', () => {
    const samples = intervals(1200, [241, 240, 242, 241, 240]);
    const oneSplit = [{ distance: 11000, seconds: samples.at(-1)!.t, hr: 160 }];
    expect(review(samples, '5 x 1,2 km', { laps: oneSplit })).toMatchObject({ verdict: 'good', blocks: { length: 5 } });
  });
  it('werkt ook als het horloge geen snelheid meestuurt', () => {
    const samples = intervals(1200, [241, 240, 242, 241, 240]).map((s) => ({ time: s.t, distance: s.distance, hr: s.hr }));
    const blocks = findBlocks(toSamples(samples), [], parseStructure('5 x 1,2 km'));
    expect(blocks).toHaveLength(5);
    for (const b of blocks) expect(Math.abs(b.pace - 241)).toBeLessThan(6);
  });
  it('trapt niet in automatische ronden van 1 km', () => {
    const samples = intervals(800, Array(5).fill(241));
    const laps = kilometreSplits(samples);
    expect(findBlocks(samples, laps, parseStructure('5 x 800 m'))).toHaveLength(5);
  });
});

describe('beoordeling interval', () => {
  it('volgens plan', () => {
    const r = review(intervals(1200, [241, 240, 242, 241, 240]));
    expect(r).toMatchObject({ verdict: 'good', rating: 'green' });
    expect(r.findings[0]).toBe('5 van de 5 snelle delen gelopen.');
    expect(Math.abs(r.fastPace! - 241)).toBeLessThan(4);
  });
  it('te snel gestart en ingezakt', () => {
    const r = review(intervals(1200, [226, 232, 242, 250, 256]));
    expect(r).toMatchObject({ verdict: 'mixed', title: 'Te snel gestart' });
    expect(r.advice[0]).toMatch(/begon te snel .* Start de volgende keer op 4:04\/km/);
  });
  it('niet afgemaakt', () => {
    const r = review(intervals(1200, [241, 243, 246]));
    expect(r).toMatchObject({ verdict: 'bad', rating: 'red', title: 'Niet helemaal afgemaakt' });
  });
  it('te langzaam met hoge hartslag wijst op vermoeidheid', () => {
    const r = review(intervals(1200, [258, 259, 258, 260, 259], 188));
    expect(r.verdict).toBe('bad');
    expect(r.advice.join()).toContain('vermoeidheid');
  });
  it('sneller met lage hartslag wijst op meer vorm', () => {
    expect(review(intervals(1200, [230, 230, 231, 229, 230], 156)).advice.join()).toContain('fitter dan je schema');
  });
  it('werkt zonder richttempo en zonder hartslag', () => {
    const samples = intervals(1200, [241, 240, 242, 241, 240]).map((s) => ({ ...s, hr: null }));
    expect(review(samples, '5 x 1,2 km', { target: null, maxHr: null }).verdict).toBe('good');
  });
});

describe('beoordeling tempoloop', () => {
  const tempo = (parts: [number, number, number][]) =>
    reviewQuality({ type: 'tempo', title: '20 min tempo', target: { fast: 262, slow: 268 }, samples: run([WARM, ...parts, COOL]), laps: [], maxHr: MAX });
  it('volgens plan', () => expect(tempo([[1200, 265, 165]])).toMatchObject({ verdict: 'good', rating: 'green' }));
  it('tweede helft ingezakt', () => {
    const r = tempo([[600, 255, 168], [600, 275, 174]]);
    expect(r.findings.join()).toMatch(/tweede helft was \d+ seconden per km langzamer/);
    expect(r.advice[0]).toContain('Begin iets rustiger');
  });
  it('te zwaar voor een tempoloop', () => expect(tempo([[1200, 265, 184]]).advice.join()).toContain('korte zinnen'));
  it('half afgemaakt', () => expect(tempo([[600, 265, 168]]).verdict).toBe('bad'));
});

describe('beoordeling duurloop', () => {
  const easy = (samples: Sample[], km = 10) => reviewEasy({ plannedKm: 10, km, pace: null, expected: null, samples, maxHr: MAX });
  it('rustig', () => expect(easy(run([[3300, 330, 138]])).verdict).toBe('good'));
  it('zwaar is alleen te snel als ook het tempo te hoog was', () => {
    const hard = (pace: number | null) => reviewEasy({ plannedKm: 10, km: 10, pace, expected: { fast: 319, slow: 348 }, samples: run([[3300, 290, 166]]), maxHr: MAX });
    expect(hard(290).title).toBe('Te snel voor een rustige loop');
    expect(hard(379).title).toBe('Zwaarder dan een rustige loop');
    expect(hard(379).advice.join()).toContain('heuvels');
    expect(hard(330).advice.join()).toContain('niet te hoog');
    expect(easy(run([[3300, 290, 166]])).title).toBe('Zwaarder dan een rustige loop');
  });
  it('hartslag loopt op', () => expect(easy(run([[2000, 330, 132], [2000, 330, 150]])).advice.join()).toContain('Start rustiger'));
  it('zonder maximale hartslag', () => expect(reviewEasy({ plannedKm: 10, km: 10, pace: null, expected: null, samples: run([[3300, 330, 138]]), maxHr: null }).advice[0]).toContain('maximale hartslag'));
});

describe('antwoord van Garmin lezen', () => {
  it('volgt metricsIndex, ook als de beschrijving in een andere volgorde staat', () => {
    const answer = { charts: { metricDescriptors: [{ metricsIndex: 2, key: 'directHeartRate' }, { metricsIndex: 0, key: 'directTimestamp' }, { metricsIndex: 1, key: 'directSpeed' }], activityDetailMetrics: [{ metrics: [1000, 3.5, 150] }] } };
    expect(pointsFromGarmin(answer)[0]).toMatchObject({ time: 1000, speed: 3.5, hr: 150, lat: null });
  });
  it('leest ook meetpunten uit het FIT-bestand', () => {
    const keys = ['directTimestamp', 'latitude', 'longitude', 'heartRate', 'speed', 'distance'].map((key) => ({ key }));
    expect(pointsFromGarmin({ charts: { metricDescriptors: keys, activityDetailMetrics: [{ metrics: [1000, 51.8, 5.8, 150, 3.5, 12] }] } })[0])
      .toEqual({ time: 1000, lat: 51.8, lon: 5.8, hr: 150, speed: 3.5, distance: 12 });
    expect(lapsFromGarmin({ detail: { splitSummaries: [{ splitData: [{ distance: 1200, duration: 290, averageHR: 170 }] }] } })).toEqual([{ distance: 1200, seconds: 290, hr: 170 }]);
  });
  it('gebruikt je eigen hartslagzones voor hardlopen', () => {
    const zones = { zone1Floor: 95, zone2Floor: 114, zone3Floor: 133, zone4Floor: 152, zone5Floor: 171, maxHeartRateUsed: 190 };
    const result = readZones([{ sport: 'DEFAULT', ...zones }, { sport: 'RUNNING', ...zones, zone5Floor: 175 }])!;
    expect(result.map((z) => z.low)).toEqual([95, 114, 133, 152, 175]);
    expect(readZones({ available: false, status: 404 })).toBeNull();
    expect(readZones([])).toBeNull();
  });
});

describe('maximale hartslag', () => {
  const at = (peak: number, seconds: number): Sample[] => Array.from({ length: 600 }, (_, t) => ({ t, speed: 3, hr: t < seconds ? peak : 150, distance: null, lat: null, lon: null }));
  it('neemt een kleine, vastgehouden stap over', () => expect(higherMax(173, 175, at(175, 10))).toEqual({ max: 175, sure: true }));
  it('vraagt het bij een korte piek, een grote sprong of zonder meetpunten', () => {
    expect(higherMax(173, 175, at(175, 2))).toEqual({ max: 175, sure: false });
    expect(higherMax(173, 190, at(190, 30))).toEqual({ max: 190, sure: false });
    expect(higherMax(173, 175, [])).toEqual({ max: 175, sure: false });
  });
  it('verlaagt nooit en negeert onmogelijke waarden', () => {
    expect(higherMax(173, 173, at(173, 60))).toBeNull();
    expect(higherMax(173, 160, at(160, 60))).toBeNull();
    expect(higherMax(173, 250, [])).toBeNull();
  });
  it('rustige duurloop blijft onder 80%, net als in de beoordeling', () => expect(easyHeartRate(173)).toEqual({ low: 112, high: 130, limit: 138 }));
});
