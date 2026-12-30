import { plannedTitle, qualityKm } from './load';
import { easyPace, qualityWorkout, raceTime, trainingLevel } from './pace';
import { formatTime, parseTime } from './time';
import type { Profile, WeekPlan } from './types';

export interface GoalCheck {
  state: 'good' | 'warn';
  title: string;
  text: string;
  /** `level` gaat over het haalbare tempo, de rest over het schema zelf. */
  about?: 'level';
}

export interface GoalReview {
  /** Alleen bij een tijdsdoel met een bekende 10 km-tijd. */
  level: { now: number; end: number; goal: number } | null;
  /** Geschatte loopkilometers per week, inclusief in- en uitlopen. */
  weekKm: number[];
  checks: GoalCheck[];
}

const km = (n: number) => `${n.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} km`;
const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);

/**
 * Hoeveel iemand nu loopt, of het profiel zolang er te weinig is ingevuld. Het hoogste telt van de laatste vier en de laatste twee weken:
 * wie net heeft opgebouwd wordt niet afgeremd door een oude rustige week, en wie even rust nam verliest zijn basis niet meteen.
 */
export function currentVolume(profile: Profile, runKm: (number | null)[], week: number): { km: number; weeks: number } {
  const known = (count: number) => runKm.slice(Math.max(0, week - 1 - count), week - 1).filter((x) => x !== null);
  const four = known(4), two = known(2);
  // Oude weken alleen zeggen te weinig: minstens één van de laatste twee moet bekend zijn.
  if (four.length < 2 || !two.length) return { km: profile.currentKm, weeks: 0 };
  return two.length === 2 && average(two) > average(four) ? { km: average(two), weeks: 2 } : { km: average(four), weeks: four.length };
}

/** Past de geplande omvang, vanaf deze week, bij wat iemand nu loopt? */
function volumeCheck(profile: Profile, weekKm: number[], runKm: (number | null)[], week: number): GoalCheck | null {
  const now = currentVolume(profile, runKm, week), last = Math.max(1, profile.weeks - 2), planned = weekKm[week - 1] ?? 0;
  if (!now.km) return null;
  if (week > last) return { state: 'good', title: 'Je bouwt nu af', text: 'In de laatste twee weken loop je bewust minder, zodat je uitgerust aan de start staat.' };
  const round = (n: number) => km(Math.round(n)), ahead = weekKm.slice(week - 1, Math.min(last, week + 2)), next = average(ahead);
  const basis = now.weeks ? `Je liep de laatste ${now.weeks} bijgehouden weken gemiddeld ${round(now.km)} per week.` : `In je profiel staat ${round(now.km)} per week. Er zijn nog te weinig recente weken bijgehouden om met je echte kilometers te rekenen.`;
  // Vuistregel: ruim 30% boven wat je gewend bent is een grote sprong. Bij kleine aantallen telt een paar kilometer niet.
  if (planned > now.km * 1.3 && planned - now.km >= 5) return { state: 'warn', title: 'De stap naar deze week is groot', text: `Deze week staat er ${round(planned)}. ${basis} Kort je rustige duurlopen wat in, tot ongeveer ${round(now.km * 1.2)} in totaal.` };
  if (ahead.length > 1 && next < now.km * 0.9) return { state: 'warn', title: 'Je loopt minder dan je gewend bent', text: `De komende weken staat er gemiddeld ${round(next)} per week. ${basis} Een extra rustige duurloop vult dat aan.` };
  return { state: 'good', title: 'Je kilometers passen bij wat je gewend bent', text: `Deze week staat er ${round(planned)}. ${basis}` };
}

/** Kijkt eerlijk of het schema bij het doel past. Dit zijn vuistregels, geen voorspelling. */
export function reviewGoal(profile: Profile, plans: WeekPlan[], week = 1, runKm: (number | null)[] = []): GoalReview {
  const checks: GoalCheck[] = [];
  const { schedule, goalType, distanceKm, weeks } = profile;
  const runs = schedule.filter((c) => c === 'duurloop' || c === 'interval' || c === 'tempoloop').length;
  const interval = schedule.includes('interval'), tempo = schedule.includes('tempoloop');

  const endurance = plans.map((week) => week.flat().map((label) => Number(label.match(/^(\d+(?:\.\d+)?) km (?:trail )?rustig/)?.[1] ?? 0)).filter(Boolean));
  const weekKm = plans.map((labels, i) => endurance[i]!.reduce((a, b) => a + b, 0)
    + schedule.reduce((sum, c, day) => {
      if (c !== 'interval' && c !== 'tempoloop') return sum;
      const type = c === 'interval' ? 'interval' : 'tempo';
      return sum + qualityKm(profile, i + 1, type, qualityWorkout(profile, i + 1, type, [], plannedTitle(labels[day]?.[0])).title);
    }, 0));
  // De laatste twee weken bouwen af en tellen niet mee voor de opbouw.
  const building = weekKm.slice(0, Math.max(1, weeks - 2));

  let level: GoalReview['level'] = null;
  if (goalType === 'time') {
    const { current, used } = trainingLevel(profile, week);
    if (current === null) checks.push({ about: 'level', state: 'warn', title: 'Je huidige niveau is onbekend', text: 'Zonder recente 10 km-tijd rekent het schema alsof je je doel al kunt lopen. Je tempo’s zijn dan waarschijnlijk te snel. Vul je 10 km-tijd in.' });
    else {
      level = { now: raceTime(used, distanceKm), end: raceTime(trainingLevel(profile, weeks).used, distanceKm), goal: parseTime(profile.targetTime) };
      const gap = level.now - level.goal, left = level.end - level.goal;
      checks.push(gap <= 0
        ? { about: 'level', state: 'good', title: 'Je doel ligt binnen bereik', text: `Op basis van je 10 km-tijd kun je ${profile.targetTime} nu al lopen. Misschien mag je doel wat scherper.` }
        : left / level.goal < 0.01
          ? { about: 'level', state: 'good', title: 'Je doel is dichtbij', text: `Het schema rekent ${profile.raceDate ? 'op je wedstrijddag' : 'aan het eind'} op een niveau van ongeveer ${formatTime(level.end)}. Op een goede dag is je doel haalbaar.` }
          : { about: 'level', state: 'warn', title: 'Je doel is ambitieus voor één schema', text: `Je niveau is nu ongeveer ${formatTime(level.now)}. Bij normale vooruitgang kom je ${profile.raceDate ? 'op je wedstrijddag' : 'aan het eind'} uit op ongeveer ${formatTime(level.end)}, niet op ${profile.targetTime}. Een tussendoel of een extra trainingsblok is verstandig.` });
    }
    if (interval && tempo) checks.push({ state: 'good', title: 'Goede mix van snelle trainingen', text: 'Je hebt elke week een intervaltraining en een tempoloop.' });
    else checks.push({ state: 'warn', title: interval ? 'Je mist een tempoloop' : tempo ? 'Je mist een intervaltraining' : 'Je mist snelle trainingen',
      text: interval || !tempo ? 'Met een tempoloop leer je een stevig tempo lang vasthouden, en dat is precies wat je op je wedstrijd nodig hebt. Laat minstens een rustige dag tussen twee zware looptrainingen.' : 'Met intervallen maak je je motor groter. Laat minstens een rustige dag tussen twee zware looptrainingen.' });
  }
  const longest = Math.max(0, ...endurance.flat()), typical = average(building);
  if (goalType === 'time' && distanceKm > 20) {
    const name = distanceKm > 40 ? 'marathon' : 'halve marathon';
    if (longest && longest < distanceKm * 0.45) checks.push({ state: 'warn', title: 'Dit doel is te groot voor dit schema', text: `Vanaf je huidige kilometers kom je in ${weeks} weken verantwoord tot een langste loop van ${km(longest)}. Bouw eerst een basis op, of kies een kortere afstand of "uitlopen" met meer weken.` });
    const hours = (longest * easyPace(trainingLevel(profile, 1).used).middle) / 3600;
    if (longest < distanceKm * 0.65 && hours > 2.6) checks.push({ state: 'good', title: 'Je langste loop is begrensd op tijd', text: `Je langste training is ${km(longest)}, ongeveer ${km(hours).replace(' km', '')} uur. Nog langer geeft vooral meer vermoeidheid en kans op blessures.` });
    else if (longest < distanceKm * 0.65 && !(longest && longest < distanceKm * 0.45)) checks.push({ state: 'warn', title: 'Je langste loop is aan de korte kant', text: `${longest ? `Je langste training is ${km(longest)}` : 'Er staat geen lange duurloop in je week'}. Voor een ${name} is een lange duurloop je belangrijkste training.` });
    if (typical < distanceKm * 1.2) checks.push({ state: 'warn', title: 'Je 10 km-tijd voorspelt nu te veel', text: `Je loopt gemiddeld ${km(Math.round(typical))} per week. De omrekening van je 10 km-tijd klopt voor een ${name} alleen als je ook genoeg kilometers maakt. Reken bij deze omvang op een langzamere eindtijd, of loop vaker rustig.` });
  } else if (goalType === 'finish') {
    checks.push(longest >= distanceKm * 0.65 || longest === 0
      ? { state: 'good', title: 'Je langste loop past bij je afstand', text: longest ? `Je langste training is ${km(longest)}, voor een doel van ${km(distanceKm)}.` : 'Je bouwt op in minuten, met afwisselend hardlopen en wandelen.' }
      : { state: 'warn', title: 'Je langste loop is aan de korte kant', text: `Je langste training is ${km(longest)}, terwijl je doel ${km(distanceKm)} is. Neem meer weken of bouw de lange duurloop verder op.` });
  }

  if (goalType !== 'fitness') {
    if (runs < 3) checks.push({ state: 'warn', title: `Je loopt ${runs} keer per week`, text: 'Drie keer per week lopen geeft een duidelijk betere basis voor dit doel.' });
    if (endurance.some((x) => x.length)) {
      const volume = volumeCheck(profile, weekKm, runKm, week);
      if (volume) checks.push(volume);
      const start = average(building.slice(0, 2)), end = average(building.slice(-2));
      if (volume?.state === 'good' && week <= building.length && end < start * 1.05) checks.push({ state: 'warn', title: 'Je weekomvang groeit nauwelijks', text: `Je loopt het hele schema ongeveer ${km(Math.round(average(building)))} per week. Vooral extra rustige kilometers kunnen je verder helpen.` });
    }
  }
  return { level, weekKm, checks };
}
