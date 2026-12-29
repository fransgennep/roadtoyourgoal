import { formatPaceRange, isSprint, type PaceRange } from '../pace';
import { formatTime } from '../time';
import { workoutGuide } from '../workouts';
import type { QualityType, Rating } from '../types';
import { findBlocks, parseStructure, type Block } from './blocks';
import { average, type Sample, type Split } from './series';

export type Verdict = 'good' | 'mixed' | 'bad' | 'unknown';

export interface Review {
  verdict: Verdict;
  title: string;
  /** Wat er is gemeten, belangrijkste eerst. */
  findings: string[];
  /** Concreet voor de volgende keer. */
  advice: string[];
  blocks: Block[];
  target: PaceRange | null;
  /** Voorstel voor de eigen beoordeling. De gebruiker kiest zelf. */
  rating: Rating | null;
  /** Gemiddeld tempo van de snelle delen. */
  fastPace: number | null;
}

const pace = (seconds: number) => `${formatTime(seconds)}/km`;
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const percent = (x: number) => `${Math.round(x * 100)}%`;
/** Kleiner verschil dan dit is meetruis van GPS. */
const NOISE = 3;

export function reviewQuality(input: {
  type: QualityType; title: string; target: PaceRange | null; samples: Sample[]; laps: Split[]; maxHr: number | null;
}): Review {
  const { type, title, target, samples, laps, maxHr } = input;
  const plan = parseStructure(title);
  const blocks = findBlocks(samples, laps, plan);
  if (isSprint(title)) {
    return {
      verdict: 'unknown', title: 'Sprints beoordeel je zelf', blocks: [], target: null, rating: null, fastPace: null,
      findings: ['Sprints van een paar seconden zijn te kort om met GPS betrouwbaar te meten.'],
      advice: ['Voelde de laatste sprint nog net zo snel en ontspannen als de eerste? Dan was het goed. Zo niet, neem dan meer rust of doe er minder.'],
    };
  }
  if (!blocks.length) {
    return {
      verdict: 'unknown', title: 'Snelle delen niet herkend', blocks, target, rating: null, fastPace: null,
      findings: ['In je tempo is geen duidelijk verschil te zien tussen rustige en snelle delen.'],
      advice: ['Druk tijdens de training op de rondeknop bij het begin en einde van elk snel deel. Dan kan ik ze per stuk beoordelen.'],
    };
  }

  const findings: string[] = [], advice: string[] = [];
  const single = blocks.length === 1;
  const fastPace = (blocks.reduce((s, b) => s + (b.pace * b.metres), 0)) / blocks.reduce((s, b) => s + b.metres, 0);

  // 1. Is de training afgemaakt?
  const planned = plan?.repeats ?? blocks.length;
  const totalPlanned = plan ? planned * (plan.metres ?? plan.seconds!) : 0;
  const totalDone = plan ? blocks.reduce((s, b) => s + (plan.metres ? b.metres : b.end - b.start), 0) : 0;
  const completed = plan ? totalDone / totalPlanned : 1;
  const unfinished = completed < 0.85;
  if (plan && planned > 1) findings.push(`${blocks.length} van de ${planned} snelle delen gelopen.`);
  else if (plan) findings.push(`${plan.metres ? `${(totalDone / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(totalDone / 60)} min`} op tempo, gepland was ${plan.metres ? `${(plan.metres / 1000).toLocaleString('nl-NL')} km` : `${plan.seconds! / 60} min`}.`);

  // 2. Tempo ten opzichte van het richttempo.
  const off = (value: number) => (!target ? 0 : value < target.fast - NOISE ? value - target.fast : value > target.slow + NOISE ? value - target.slow : 0);
  const deviation = off(fastPace);
  if (target) {
    const inside = blocks.filter((b) => off(b.pace) === 0).length;
    const range = `${formatTime(target.fast)}–${pace(target.slow)}`;
    findings.push(`Gemiddeld ${pace(fastPace)} op de snelle delen. Je richttempo was ${range}${deviation ? `, dus ${Math.round(Math.abs(deviation))} seconden te ${deviation < 0 ? 'snel' : 'langzaam'}` : ''}.`);
    if (!single) findings.push(`${inside} van de ${blocks.length} delen zaten binnen je richttempo.`);
  } else findings.push(`Gemiddeld ${pace(fastPace)} op de snelle delen.`);

  // 3. Verdeling: hield je het vol?
  let fade: number;
  if (single) {
    const { start, end } = blocks[0]!, middle = (start + end) / 2;
    const half = (from: number, to: number) => 1000 / (average(samples, (s) => s.speed, from, to) ?? NaN);
    fade = half(middle, end) - half(start, middle);
    if (Number.isFinite(fade) && Math.abs(fade) > NOISE) findings.push(`Je tweede helft was ${Math.round(Math.abs(fade))} seconden per km ${fade > 0 ? 'langzamer' : 'sneller'} dan de eerste.`);
    else findings.push('Je liep de eerste en tweede helft even snel.');
  } else {
    const third = Math.max(1, Math.floor(blocks.length / 3));
    fade = mean(blocks.slice(-third).map((b) => b.pace)) - mean(blocks.slice(0, third).map((b) => b.pace));
    const paces = blocks.map((b) => b.pace), spread = Math.max(...paces) - Math.min(...paces);
    findings.push(fade > 5 ? `Je verloor tempo: aan het eind ${Math.round(fade)} seconden per km langzamer dan aan het begin.`
      : fade < -5 ? `Je werd sneller: aan het eind ${Math.round(-fade)} seconden per km vlotter dan aan het begin.`
      : `Goed verdeeld: tussen je snelste en langzaamste deel zat ${Math.round(spread)} seconden per km.`);
  }

  // 4. Inspanning.
  const peaks = blocks.map((b) => b.peakHr).filter((x) => x !== null), averages = blocks.map((b) => b.hr).filter((x) => x !== null);
  const [low, high] = (workoutGuide(title)?.heart ?? (type === 'interval' ? [0.86, 0.97] : [0.8, 0.92])) as [number, number];
  const load = maxHr ? (type === 'interval' ? peaks.length && mean(peaks) / maxHr : averages.length && mean(averages) / maxHr) || null : null;
  if (load) findings.push(`${type === 'interval' ? 'Je hartslag piekte gemiddeld op' : 'Je hartslag was gemiddeld'} ${percent(load)} van je maximum. Passend voor deze training is ongeveer ${percent(low)} tot ${percent(high)}.`);
  const recoveries = blocks.map((b) => b.recovery).filter((x) => x !== null);
  // Bij pauzes tot een minuut hoort je hartslag hoog te blijven.
  const shortRest = (workoutGuide(title)?.recovery ?? 2) <= 1;
  const poorRecovery = type === 'interval' && !shortRest && recoveries.length >= 2 && mean(recoveries) < 15;
  if (recoveries.length >= 2) findings.push(`In de rust zakte je hartslag gemiddeld ${Math.round(mean(recoveries))} slagen.`);

  // 5. Oordeel en advies.
  const tooFastStart = target && off(blocks[0]!.pace) < 0;
  const tooHard = load !== null && load > high, easy = load !== null && load < low;
  const faded = fade > (single ? 6 : 8);
  const slow = deviation > 0, fast = deviation < 0;
  const nextPace = (seconds: number) => pace(Math.round(seconds));

  if (unfinished) advice.push(plan && planned > 1
    ? `Kies de volgende keer liever ${Math.max(2, Math.min(planned - 1, blocks.length + 1))} delen die je helemaal goed loopt. Bouw daarna weer op naar ${planned}.`
    : 'Maak het tempoblok de volgende keer korter, of splits het in twee delen met 2 minuten rustig dribbelen.');
  if (faded && tooFastStart) advice.push(`Je begon te snel (${pace(blocks[0]!.pace)}) en betaalde daar later voor. Start de volgende keer op ${nextPace(target!.slow)} en versnel pas in het laatste deel.`);
  else if (faded) advice.push(`Begin iets rustiger, rond ${nextPace((target?.slow ?? blocks[0]!.pace) + (target ? 0 : 4))}, zodat je het laatste deel even snel kunt lopen.`);
  else if (fast && !easy) advice.push(`Je liep sneller dan nodig. Houd je de volgende keer aan ${formatTime(target!.fast)}–${pace(target!.slow)}: sneller kost extra herstel, maar levert bij deze training weinig op.`);
  else if (fast) advice.push('Je liep sneller dan gepland en je hartslag bleef laag. Mogelijk ben je fitter dan je schema denkt. Werk na een wedstrijd of test je 10 km-tijd bij in je profiel.');
  if (slow && tooHard) advice.push('Je hartslag was hoog terwijl je langzamer liep dan gepland. Dat past bij vermoeidheid, warmte of een tempo dat nu te hoog ligt. Neem eerst een rustige dag.');
  else if (slow && easy) advice.push('Je hartslag liet nog ruimte. Durf de volgende keer vanaf het tweede deel dichter naar je richttempo te gaan.');
  else if (slow && !faded) advice.push(`Richt je eerst op ${nextPace(target!.slow)}. Lukt dat gelijkmatig, dan volgt het snellere tempo vanzelf.`);
  if (tooHard && !slow) advice.push(type === 'tempo' ? 'Voor een tempoloop was dit te zwaar. Je hoort korte zinnen te kunnen zeggen. Loop hem de volgende keer iets rustiger.' : 'Je zat dicht bij je maximum. Laat minstens één rustige dag volgen voor je volgende zware training.');
  if (poorRecovery) advice.push('Je hartslag zakte weinig in de rust. Dribbel rustiger of neem een halve minuut extra.');
  if (!advice.length) advice.push(easy ? 'Netjes uitgevoerd, met ruimte over. Beoordeel hem als "Prima te doen", dan wordt je tempo na een paar goede trainingen iets scherper.' : 'Precies zoals bedoeld. Houd dit tempo de volgende keer vast.');

  const problems = [faded, slow, tooHard, poorRecovery].filter(Boolean).length;
  const verdict: Verdict = unfinished || (slow && (faded || tooHard)) ? 'bad' : problems || fast ? 'mixed' : 'good';
  return {
    verdict, findings, advice, blocks, target, fastPace,
    title: verdict === 'good' ? 'Uitgevoerd volgens plan' : unfinished ? 'Niet helemaal afgemaakt' : verdict === 'bad' ? 'Dit was te zwaar' : faded ? (tooFastStart ? 'Te snel gestart' : 'Je tempo zakte weg') : tooHard ? 'Zwaarder dan bedoeld' : fast && problems === 0 ? 'Sneller dan gepland' : 'Grotendeels volgens plan',
    rating: verdict === 'good' ? 'green' : verdict === 'bad' ? 'red' : problems ? 'orange' : 'green',
  };
}

export interface EasyInput {
  plannedKm: number | null;
  km: number;
  /** Gemiddeld tempo in seconden per km. */
  pace: number | null;
  /** Verwacht rustig tempo; alleen bij een tijdsdoel. */
  expected: PaceRange | null;
  samples: Sample[];
  maxHr: number | null;
}

export function reviewEasy({ plannedKm, km, pace, expected, samples, maxHr }: EasyInput): Review {
  const findings: string[] = [], advice: string[] = [];
  const short = plannedKm !== null && km < plannedKm * 0.92, long = plannedKm !== null && km > plannedKm * 1.15;
  if (plannedKm) findings.push(`${km.toFixed(1).replace('.', ',')} km gelopen, gepland was ${plannedKm.toLocaleString('nl-NL')} km.`);

  // Te snel is iets anders dan zwaar: heuvels, zand of warmte kosten hartslag bij een laag tempo.
  const speed = !pace || !expected ? null : pace < expected.fast - 3 ? 'fast' : pace > expected.slow + 3 ? 'slow' : 'normal';
  if (speed) findings.push(`Je tempo was ${formatTime(Math.round(pace!))}/km, verwacht was ${formatPaceRange(expected!)}.`);

  const hr = average(samples, (s) => s.hr), load = hr && maxHr ? hr / maxHr : null;
  const above = maxHr ? average(samples, (s) => (s.hr === null ? null : Number(s.hr >= maxHr * 0.8))) : null;
  if (load && above !== null) findings.push(`Je hartslag was gemiddeld ${percent(load)} van je maximum, met ${percent(above)} van de tijd boven 80%.`);

  // Loopt de hartslag op bij gelijk tempo? Eerste tien minuten zijn opwarmen.
  const end = samples.at(-1)?.t ?? 0, begin = 600, middle = (begin + end) / 2;
  let drift: number | null = null;
  if (end > 2700) {
    const cost = (from: number, to: number) => {
      const beat = average(samples, (s) => s.hr, from, to), speed = average(samples, (s) => s.speed, from, to);
      return beat && speed ? beat / speed : null;
    };
    const first = cost(begin, middle), second = cost(middle, end);
    if (first && second) drift = second / first - 1;
  }
  if (drift !== null) findings.push(drift > 0.05 ? `In de tweede helft kostte hetzelfde tempo ${percent(drift)} meer hartslag.` : 'Je hartslag bleef stabiel ten opzichte van je tempo.');

  const hard = (load !== null && load > 0.8) || (above !== null && above > 0.35);
  if (hard && speed && speed !== 'fast') {
    advice.push(`Je tempo was ${speed === 'slow' ? 'rustig genoeg' : 'niet te hoog'}, maar je hartslag was hoog. Dat kan komen door heuvels, bospaden, zand, wind, warmte of vermoeidheid. Let op zo’n dag op je ademhaling en niet op je tempo.`);
    advice.push('Heb je bewust stukken hard gelopen, bijvoorbeeld bergop? Dan telt dit als een zware training. Neem daarna een rustige dag.');
  } else if (hard) advice.push(`${speed ? 'Je liep sneller dan nodig is en je hartslag was hoog.' : 'Dit was zwaarder dan een rustige duurloop hoort te zijn.'} Loop de volgende keer zo langzaam dat je hele zinnen kunt praten. Zo blijf je fris voor je interval- en tempotraining.`);
  if (drift !== null && drift > 0.08) advice.push('Je liep hem zwaarder uit dan je begon. Start rustiger en neem op langere duurlopen drinken mee, zeker bij warm weer.');
  if (short) advice.push('Je liep korter dan gepland. Dat is geen probleem als je moe was; haal de kilometers niet in op een andere dag.');
  if (long) advice.push('Je liep flink verder dan gepland. Bouw rustig op, zodat je lichaam kan wennen.');
  if (!advice.length) advice.push(load ? 'Goed rustig gelopen. Zo bouw je uithoudingsvermogen op zonder dat het veel herstel kost.' : maxHr ? 'Er zijn geen hartslagmetingen, dus ik kan niet zien of dit rustig genoeg was. Kon je onderweg gewoon praten? Dan zat je goed.' : 'Vul je maximale hartslag in bij je profiel. Dan kan ik zien of je rustig genoeg liep.');

  const verdict: Verdict = hard || short || long || (drift ?? 0) > 0.08 ? 'mixed' : load === null ? 'unknown' : 'good';
  return {
    verdict, findings, advice, blocks: [], target: null, rating: null, fastPace: null,
    title: hard ? (speed === 'fast' ? 'Te snel voor een rustige loop' : 'Zwaarder dan een rustige loop') : short ? 'Korter dan gepland' : long ? 'Verder dan gepland' : verdict === 'good' ? 'Mooi rustig gelopen' : verdict === 'unknown' ? 'Afstand gehaald' : 'Prima loop, met een zwaar slot',
  };
}
