export interface Level {
  name: string;
  kcal: number;
  icon: string;
  /** Ongeveer hoeveel eten dat is: een zak chips naturel van 200 gram is zo'n 1.000 kcal, een dag eten 2.500 kcal. */
  food: string;
}

export const LEVELS: readonly Level[] = [
  { name: 'Beginner', kcal: 0, icon: '🌱', food: 'De eerste stap' },
  { name: 'Starter', kcal: 1000, icon: '👟', food: 'Een zak chips naturel' },
  { name: 'Doorzetter', kcal: 3000, icon: '🔥', food: '20 stroopwafels' },
  { name: 'Volhouder', kcal: 7500, icon: '💪', food: '7 zakken chips naturel' },
  { name: 'Energiebundel', kcal: 15000, icon: '⚡', food: '15 zakken chips naturel' },
  { name: 'Uitblinker', kcal: 30000, icon: '🏅', food: '30 zakken chips naturel' },
  { name: 'Grenzenverlegger', kcal: 50000, icon: '🚀', food: '50 zakken chips naturel' },
  { name: 'Elite', kcal: 75000, icon: '💎', food: 'Een maand eten' },
  { name: 'Kampioen', kcal: 110000, icon: '🦁', food: '110 zakken chips naturel' },
  { name: 'Goal Master', kcal: 150000, icon: '👑', food: '150 zakken chips naturel' },
];
/** Na het hoogste level komt er steeds een ster bij, zodat de ladder doorloopt. */
export const STAR_KCAL = 50000;

export interface Standing {
  /** Plek op de ladder, vanaf 1. */
  number: number;
  level: Level;
  stars: number;
  next: { name: string; icon: string; kcal: number };
  /** Hoe ver je bent van dit level naar het volgende, van 0 tot 1. */
  share: number;
}

export function standingFor(kcal: number): Standing {
  const index = Math.max(0, LEVELS.filter((l) => kcal >= l.kcal).length - 1), level = LEVELS[index]!, above = LEVELS[index + 1];
  const stars = above ? 0 : Math.floor((kcal - level.kcal) / STAR_KCAL);
  const from = level.kcal + stars * STAR_KCAL;
  const next = above ?? { name: `${stars + 1}e ster`, icon: '⭐', kcal: from + STAR_KCAL };
  return { number: index + 1, level, stars, next, share: (kcal - from) / (next.kcal - from) };
}

export const levelName = ({ level, stars }: Standing) => `${level.name}${stars ? ` ${stars > 3 ? `${stars} × ⭐` : '⭐'.repeat(stars)}` : ''}`;

/** Eén geplande training die meetelt voor de voortgang. */
export interface CountedTraining {
  week: number;
  done: boolean;
}

export interface Tally {
  done: number;
  total: number;
  completedWeeks: number;
}

const weekResults = (trainings: readonly CountedTraining[]) => {
  const weeks = new Map<number, boolean>();
  for (const t of trainings) weeks.set(t.week, (weeks.get(t.week) ?? true) && t.done);
  return weeks;
};

export const tally = (trainings: readonly CountedTraining[]): Tally => ({
  done: trainings.filter((t) => t.done).length,
  total: trainings.length,
  completedWeeks: [...weekResults(trainings).values()].filter(Boolean).length,
});

/** Volle weken op rij tot nu toe. De lopende week telt mee zodra hij vol is, en breekt de reeks nog niet. Weken zonder training tellen niet. */
export function weekStreak(trainings: readonly CountedTraining[], currentWeek: number): number {
  const weeks = weekResults(trainings);
  let streak = 0;
  for (let week = currentWeek; week >= 1; week--) {
    const full = weeks.get(week);
    if (full) streak++;
    else if (full === false && week < currentWeek) break;
  }
  return streak;
}
