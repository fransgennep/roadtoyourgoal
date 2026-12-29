const IMAGES = import.meta.glob<string>('../assets/exercises/*.webp', { eager: true, query: '?url', import: 'default' });

export const exerciseImage = (name: string): string => IMAGES[`../assets/exercises/${name}.webp`] ?? '';
