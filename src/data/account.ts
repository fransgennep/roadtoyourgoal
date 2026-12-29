import type { SupabaseClient } from '@supabase/supabase-js';
import { isProgressKey, isResultKey } from './keys';

/**
 * Verwijdert het account met alle gegevens. De databasefunctie bepaalt zelf wie er is ingelogd;
 * de app stuurt bewust geen gebruiker mee. Zie docs/ACCOUNT-VERWIJDEREN.md.
 */
export async function deleteAccount(client: SupabaseClient): Promise<void> {
  const { data, error } = await client.rpc('rtyg_delete_my_account');
  if (error?.code === 'PGRST202') throw new Error('Verwijderen staat op de server nog niet aan. Je account is niet gewijzigd.');
  if (error) throw new Error(`Verwijderen is niet bevestigd. Je account bestaat mogelijk nog. ${error.message}`);
  if (data !== true) throw new Error('De server heeft het verwijderen niet bevestigd. Je account bestaat mogelijk nog.');
}

/** Wist wat de oude app van deze gebruiker in de browser bewaarde, zodat een volgend account dat niet overneemt. */
export function clearLegacyCopies(storage: Storage, userId: string) {
  if (storage.getItem('rts40.activeUser') !== userId) return;
  const all = Array.from({ length: storage.length }, (_, i) => storage.key(i)!);
  for (const key of all) {
    if (key.startsWith('rts40.') || (key.startsWith('rtyg.') && !key.startsWith('rtyg.v2.')) || isResultKey(key) || isProgressKey(key)) storage.removeItem(key);
  }
}
