const IMAGES = import.meta.glob<string>(['../assets/exercises/*.webp', '../assets/exercises/*.svg'], { eager: true, query: '?url', import: 'default' });

/** Een foto, of een tekening van het passenpatroon (links groen, rechts geel). */
export const exerciseImage = (name: string): string => IMAGES[`../assets/exercises/${name}.webp`] ?? IMAGES[`../assets/exercises/${name}.svg`] ?? '';
