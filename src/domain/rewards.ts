import { CATEGORIES, type Category } from './categories';

export interface Level {
  name: string;
  xp: number;
  icon: string;
}

export interface RewardSettings {
  points: Partial<Record<Category, number>>;
  weekBonus: number;
  levels: Level[];
}

export const DEFAULT_REWARDS: RewardSettings = {
  points: { wandelen: 20, fietsen: 25, kracht: 30, plyometrisch: 30, duurloop: 30, interval: 35, tempoloop: 35 },
  weekBonus: 50,
  levels: [
    { name: 'Beginner', xp: 0, icon: '🌱' }, { name: 'Starter', xp: 100, icon: '👟' },
    { name: 'Doorzetter', xp: 250, icon: '🔥' }, { name: 'Volhouder', xp: 500, icon: '💪' },
    { name: 'Energiebundel', xp: 850, icon: '⚡' }, { name: 'Uitblinker', xp: 1300, icon: '🏅' },
    { name: 'Grenzenverlegger', xp: 1900, icon: '🚀' }, { name: 'Elite', xp: 2700, icon: '💎' },
    { name: 'Kampioen', xp: 3700, icon: '🦁' }, { name: 'Goal Master', xp: 5000, icon: '👑' },
  ],
};

/** Opgeslagen instellingen aanvullen met standaardwaarden. Onbekende velden, zoals voeding, tellen niet mee. */
export function readRewardSettings(raw: unknown): RewardSettings {
  const stored = raw as Partial<RewardSettings> | null;
  if (!stored || typeof stored !== 'object' || !stored.points || !Array.isArray(stored.levels) || !stored.levels.length) return DEFAULT_REWARDS;
  const points: RewardSettings['points'] = {};
  for (const { id } of CATEGORIES) {
    const value = Number(stored.points[id]);
    if (id !== 'rust' && Number.isFinite(value)) points[id] = value;
  }
  const levels = stored.levels
    .map((l) => ({ name: String(l.name || 'Level'), xp: Math.max(0, Number(l.xp) || 0), icon: String(l.icon || '⭐') }))
    .sort((a, b) => a.xp - b.xp);
  return { points, weekBonus: Math.max(0, Number(stored.weekBonus) || 0), levels };
}

/** Eén geplande training die meetelt voor de voortgang. */
export interface CountedTraining {
  week: number;
  category: Category;
  done: boolean;
}

export interface Tally {
  xp: number;
  done: number;
  total: number;
  completedWeeks: number;
}

export function tally(trainings: readonly CountedTraining[], settings: RewardSettings): Tally {
  const weeks = new Map<number, boolean>();
  let xp = 0, done = 0;
  for (const t of trainings) {
    weeks.set(t.week, (weeks.get(t.week) ?? true) && t.done);
    if (!t.done) continue;
    done++;
    xp += settings.points[t.category] ?? 0;
  }
  const completedWeeks = [...weeks.values()].filter(Boolean).length;
  return { xp: Math.max(0, xp + completedWeeks * settings.weekBonus), done, total: trainings.length, completedWeeks };
}

export function levelFor(xp: number, levels: readonly Level[]) {
  let index = 0;
  levels.forEach((level, i) => { if (xp >= level.xp) index = i; });
  return { number: index + 1, level: levels[index]!, next: levels[index + 1] ?? null };
}
