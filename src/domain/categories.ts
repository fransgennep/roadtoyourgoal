export const CATEGORIES = [
  { id: 'wandelen', label: 'Wandelen', icon: '🚶', distance: true },
  { id: 'duurloop', label: 'Duurloop', icon: '🏃', distance: true },
  { id: 'interval', label: 'Intervaltraining', icon: '⚡', distance: true },
  { id: 'tempoloop', label: 'Tempoloop', icon: '💨', distance: true },
  { id: 'kracht', label: 'Kracht', icon: '🏋️', distance: false },
  { id: 'plyometrisch', label: 'Plyometrisch', icon: '🤸', distance: false },
  { id: 'fietsen', label: 'Fietsen', icon: '🚴', distance: true },
  { id: 'thuisvideo', label: 'Video Training', icon: '🎬', distance: false },
  { id: 'rust', label: 'Geen activiteit', icon: '🛏️', distance: false },
] as const;

export type Category = (typeof CATEGORIES)[number]['id'];

const byId = new Map<string, (typeof CATEGORIES)[number]>(CATEGORIES.map((c) => [c.id, c]));

export const isCategory = (id: unknown): id is Category => typeof id === 'string' && byId.has(id);
export const categoryInfo = (id: Category) => byId.get(id)!;

/** Namen uit oudere versies die nog in opgeslagen profielen en activiteiten voorkomen. */
const OLD_NAMES: Record<string, Category> = {
  kracht_leg_core: 'kracht',
  kracht_chest_arm: 'kracht',
  krachttraining: 'kracht',
  thuis: 'kracht',
  intervaltraining: 'interval',
  hardlopen: 'duurloop',
  'video training': 'thuisvideo',
};

export function toCategory(value: unknown): Category | null {
  const id = String(value ?? '').trim().toLowerCase();
  return isCategory(id) ? id : (OLD_NAMES[id] ?? null);
}

export const isRestLabel = (label: string) => /^(rust|geen activiteit)/i.test(label.trim());
