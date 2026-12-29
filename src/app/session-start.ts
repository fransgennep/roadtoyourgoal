import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import { isObject } from '../data/document';

/** De gebruiker die op dit apparaat is ingelogd, zonder de server te vragen. */
export function storedUser(storage: Pick<Storage, 'getItem'>, supabaseUrl: string): User | null {
  try {
    const raw: unknown = JSON.parse(storage.getItem(`sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`) ?? 'null');
    return isObject(raw) && isObject(raw.user) && typeof raw.user.id === 'string' && !!raw.refresh_token ? (raw.user as unknown as User) : null;
  } catch {
    return null;
  }
}

/**
 * Wie is er ingelogd? Een verlopen sessie moet bij de server worden vernieuwd. Lukt dat niet door een slechte verbinding,
 * dan gaat de app verder met de gebruiker van dit apparaat. De server beslist later alsnog wie er bij de gegevens mag.
 */
export async function currentUser(client: SupabaseClient, storage: Pick<Storage, 'getItem'>, supabaseUrl: string, online: boolean, waitMs = 4000): Promise<{ user: User | null; session: Session | null }> {
  const known = storedUser(storage, supabaseUrl);
  if (known && !online) return { user: known, session: null };
  const asked = client.auth.getSession().then(({ data }) => data.session, () => null);
  const session = await (known ? Promise.race([asked, new Promise<null>((resolve) => setTimeout(resolve, waitMs, null))]) : asked);
  // Heeft de server de sessie echt ingetrokken, dan is hij intussen ook van dit apparaat verwijderd.
  return { user: session?.user ?? storedUser(storage, supabaseUrl), session };
}
