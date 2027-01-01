import type { PaceRange } from './pace';
import { formatTime } from './time';

/**
 * Een loopband op 1% kost evenveel energie als buiten op de vlakke weg (Jones & Doust, 1996). Elk procent
 * verschil scheelt volgens de formule van de ACSM ongeveer 4,5% in snelheid. Loopbanden wijken in de praktijk
 * af in helling en snelheid, dus telt de helft mee.
 */
export const slopeEffect = (incline: number) => (incline - 1) * 0.0225;

export const MAX_INCLINE = 10;
/** km/u naar seconden per km en terug. */
export const paceOf = (speed: number) => 3600 / speed;

/** Het tempo buiten dat evenveel moeite kost als dit tempo op de band, in seconden per km. */
export const outdoorPace = (beltPace: number, incline: number) => beltPace / (1 + slopeEffect(incline));

const speedText = (speed: number) => speed.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const inclineText = (incline: number) => `${incline.toLocaleString('nl-NL')}%`;

/** De bandsnelheid bij een tempo voor buiten, op 1% helling: "13,8–14,1 km/u". */
export const beltSpeeds = ({ fast, slow }: PaceRange) => `${speedText(paceOf(slow))}–${speedText(paceOf(fast))} km/u`;

/** Hoe het gelopen tempo (omgerekend naar buiten) zich verhoudt tot het plan. */
export function comparePace(pace: number, target: PaceRange): { state: 'good' | 'fast' | 'slow'; seconds: number; text: string } {
  const faster = Math.round(target.fast - pace), slower = Math.round(pace - target.slow);
  // Binnen een paar seconden is het verschil kleiner dan je kunt sturen.
  if (faster <= 3 && slower <= 3) return { state: 'good', seconds: 0, text: 'Dat past bij je plan.' };
  const state = faster > 0 ? 'fast' : 'slow', seconds = Math.max(faster, slower);
  const big = seconds > 15 ? (state === 'fast' ? ' Dus zwaarder dan bedoeld.' : ' Dus lichter dan bedoeld.') : '';
  return { state, seconds, text: `Dat is ${seconds} seconden per km ${state === 'fast' ? 'sneller' : 'rustiger'} dan gepland.${big}` };
}

/** Uitleg bij een loopbandtraining: wat is dit buiten, en hoe past het bij het plan? */
export function beltText(beltPace: number, incline: number, target: PaceRange | null): string {
  const outside = outdoorPace(beltPace, incline), same = Math.round(outside) === Math.round(beltPace);
  const start = same ? `${formatTime(beltPace)}/km, op ${inclineText(incline)} helling ongeveer gelijk aan buiten.`
    : `${formatTime(beltPace)}/km op de band, met ${inclineText(incline)} helling ongeveer ${formatTime(outside)}/km buiten.`;
  if (!target) return start;
  const { text, state, seconds } = comparePace(outside, target);
  return `${start} ${text}${state === 'fast' && seconds > 15 ? ' Ging het makkelijk? Dan geeft de band misschien een te hoge snelheid aan.' : ''}`;
}
