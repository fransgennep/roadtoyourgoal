import type { SupabaseClient } from '@supabase/supabase-js';
import { parseDocument, type UserDocument } from './document';

export interface CloudRecord {
  document: UserDocument;
  /** Kenmerk van deze versie, om te merken dat een ander apparaat intussen iets opsloeg. */
  revision: string;
}

export interface Cloud {
  load(): Promise<CloudRecord | null>;
  /** Slaat alleen op als de cloud nog op `expected` staat. Geeft `null` als dat niet zo is. */
  save(document: UserDocument, expected: string | null): Promise<string | null>;
}

const TABLE = 'app_state';
const STATE_KEY = 'main-v2';
const DUPLICATE = '23505';

export function supabaseCloud(client: SupabaseClient, userId: string): Cloud {
  return {
    async load() {
      const { data, error } = await client.from(TABLE).select('state,updated_at').eq('user_id', userId).eq('state_key', STATE_KEY).maybeSingle();
      if (error) throw new Error(`Gegevens ophalen mislukt: ${error.message}`);
      return data?.state ? { document: parseDocument(data.state), revision: String(data.updated_at) } : null;
    },
    async save(document, expected) {
      const values = { state: document, updated_at: document.updatedAt };
      const query = expected === null
        ? client.from(TABLE).insert({ user_id: userId, state_key: STATE_KEY, ...values })
        : client.from(TABLE).update(values).eq('user_id', userId).eq('state_key', STATE_KEY).eq('updated_at', expected);
      const { data, error } = await query.select('updated_at');
      if (error?.code === DUPLICATE) return null;
      if (error) throw new Error(`Opslaan mislukt: ${error.message}`);
      return data?.[0] ? String(data[0].updated_at) : null;
    },
  };
}
