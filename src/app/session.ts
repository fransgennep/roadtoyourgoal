import type { SupabaseClient } from '@supabase/supabase-js';
import type { Garmin, GarminActivity } from '../data/garmin';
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
  /** `null` voor iedereen die geen Garmin mag gebruiken. */
  garmin: GarminSession | null;
}

export interface GarminSession {
  service: Garmin;
  /** Gekoppelde activiteit per dag; `null` als er zeker geen is. */
  activities: Map<string, GarminActivity | null>;
  cards: Map<string, HTMLElement>;
  /** Gekoppelde loopafstanden per dag; `null` zolang ze niet (opnieuw) geladen zijn. */
  runKm: Map<string, number> | null;
}
