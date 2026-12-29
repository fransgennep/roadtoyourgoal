# Wie mag bij de Garmin-gegevens?

- **App:** toont Garmin alleen aan de accounts in `GARMIN_ACCOUNTS` (`src/app/config.ts`). Dat verbergt alleen de knoppen.
- **Functies:** `garmin-personal` en `garmin-extended` controleren de sessie bij Supabase en weigeren iedereen behalve `GARMIN_ALLOWED_USER_ID`. Ontbreekt die instelling, dan krijgt niemand toegang. Nagelopen op 28 december 2026; houd deze controle in stand bij wijzigingen.
- **Tabellen:** al opgehaalde trainingen staan in de database en hebben hun eigen toegangsregels. Controleer die met de query hieronder. Hij verandert niets.

```sql
select t.tablename, t.rowsecurity, p.policyname, p.cmd, p.roles, p.qual, p.with_check
from pg_tables t
left join pg_policies p on p.schemaname = t.schemaname and p.tablename = t.tablename
where t.schemaname = 'public'
order by t.tablename, p.cmd;
```

Goed is: `rowsecurity` is overal `true`, en bij persoonlijke tabellen bevat elke regel `auth.uid() = user_id`.
