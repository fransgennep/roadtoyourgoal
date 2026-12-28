# Account verwijderen

De app roept de databasefunctie `rtyg_delete_my_account` aan. Die moet zelf met `auth.uid()` bepalen wie er is
ingelogd en geeft alleen `true` terug als alles is gewist. De app stuurt nooit een gebruikersnummer mee.

De code van de functie staat alleen in Supabase. Bekijk hem zo in de SQL Editor (dit verandert niets):

```sql
select pg_get_functiondef(p.oid) as code, p.proacl as rechten
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'rtyg_delete_my_account';
```

En welke tabellen vanzelf meegaan als het account verdwijnt (`c` = wordt meegewist):

```sql
select conrelid::regclass as tabel, confdeltype as bij_verwijderen
from pg_constraint where contype = 'f' and confrelid = 'auth.users'::regclass and connamespace = 'public'::regnamespace;
```

Te wissen: `app_state`, `user_exercise_preferences`, `custom_exercises`, `user_heart_rate_settings`,
`garmin_activities`, `garmin_training_links`, `garmin_activity_extras`, `nutrition_logs` en het account zelf.
