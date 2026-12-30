const IMAGES = import.meta.glob<string>('../assets/exercises/*.svg', { eager: true, query: '?url', import: 'default' });

/** De tekening bij een oefening: links groen, rechts geel. */
export const exerciseImage = (name: string): string => IMAGES[`../assets/exercises/${name}.svg`] ?? '';
