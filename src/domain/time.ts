/** "mm:ss" of "u:mm:ss" naar seconden; 0 als de invoer niet klopt. */
export function parseTime(value: string | null | undefined): number {
  const parts = String(value ?? '').trim().split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  const [a = 0, b = 0, c = 0] = parts;
  if (parts.length === 3) return a * 3600 + b * 60 + c;
  if (parts.length === 2) return a * 60 + b;
  return 0;
}

/** Seconden naar "m:ss". */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
