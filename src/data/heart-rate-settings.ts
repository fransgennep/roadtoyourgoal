import type { SupabaseClient } from '@supabase/supabase-js';

export interface HeartRateSettings {
  max: number | null;
  resting: number | null;
}

const TABLE = 'user_heart_rate_settings';

export async function loadHeartRate(client: SupabaseClient, userId: string): Promise<HeartRateSettings> {
  const { data, error } = await client.from(TABLE).select('max_hr,resting_hr').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(`Hartslaggegevens niet geladen: ${error.message}`);
  return { max: data?.max_hr ?? null, resting: data?.resting_hr ?? null };
}

export function validateHeartRate({ max, resting }: HeartRateSettings): string | null {
  const between = (n: number, low: number, high: number) => Number.isInteger(n) && n >= low && n <= high;
  if (max === null) return resting === null ? null : 'Vul ook je maximale hartslag in.';
  if (!between(max, 100, 240)) return 'De maximale hartslag moet tussen 100 en 240 liggen.';
  if (resting !== null && !between(resting, 25, 120)) return 'De rusthartslag moet tussen 25 en 120 liggen.';
  if (resting !== null && resting >= max) return 'De rusthartslag moet lager zijn dan de maximale hartslag.';
  return null;
}

export async function saveHeartRate(client: SupabaseClient, userId: string, { max, resting }: HeartRateSettings): Promise<void> {
  const { error } = await client.from(TABLE).upsert({ user_id: userId, max_hr: max, resting_hr: resting }, { onConflict: 'user_id' });
  if (error) throw new Error(`Hartslaggegevens niet opgeslagen: ${error.message}`);
}
