# Wie mag bij de Garmin-gegevens?

De app toont Garmin alleen aan de accounts in `GARMIN_ACCOUNTS` (`src/app/config.ts`). **Dat is geen beveiliging**: wie technisch handig is, kan de Supabase-functies ook buiten de app om aanroepen. De controle hoort daarom ook in Supabase.

## 1. Functies `garmin-personal` en `garmin-extended`

Zet dit bovenaan de afhandeling van elk verzoek, na het `OPTIONS`-antwoord en vóór er iets bij Garmin wordt opgehaald:

```ts
import { createClient } from 'npm:@supabase/supabase-js@2';

const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
const auth = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!).auth;
const { data: { user } } = await auth.getUser(token);
if (!user || user.id !== Deno.env.get('GARMIN_OWNER_ID')) {
  return new Response(JSON.stringify({ error: 'Geen toegang tot Garmin' }), { status: 403, headers: corsHeaders });
}
```

- `GARMIN_OWNER_ID` is je gebruikers-ID (Supabase, Authentication, Users). Voeg het toe bij de secrets van de Edge Functions.
- `corsHeaders` heet in de bestaande functie misschien anders.

## 2. Tabellen

Voer dit uit in de SQL Editor. Het verandert niets, het laat alleen zien hoe het nu staat:

```sql
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and (tablename like 'garmin%' or tablename = 'user_heart_rate_settings');

select tablename, policyname, cmd, qual, with_check from pg_policies
where schemaname = 'public' and (tablename like 'garmin%' or tablename = 'user_heart_rate_settings');
```

Goed is: `rowsecurity` staat overal op `true`, en elke regel bevat `auth.uid() = user_id`.
