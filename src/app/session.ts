import type { SupabaseClient } from '@supabase/supabase-js';
import type { HeartRateSettings } from '../data/heart-rate-settings';
import type { Library } from '../data/library';
import type { Store } from '../data/store';

/** Alles wat een scherm nodig heeft voor de ingelogde gebruiker. */
export interface Session {
  client: SupabaseClient;
  userId: string;
  email: string;
  store: Store;
  library: Library;
  /** Melding als de bibliotheek niet geladen is; een schema maken kan dan niet. */
  libraryError: string | null;
  heartRate: HeartRateSettings | null;
}
