# Architectuur

```
src/
  content/   Oefeningen en trainingen als gegevens (JSON)
  domain/    Rekenregels. Geen scherm, geen opslag, geen huidige datum
  data/      Bewaren, lezen, wijzigen en synchroniseren
  screens/   Eén bestand of map per scherm
  app/       Opstarten, sessie en bouwstenen voor schermen
  styles/    Kleuren en opmaak
tests/       Tests, met uitkomsten van de oude app in fixtures/
```

`app` en `screens` gebruiken `data` en `domain`, `data` gebruikt `domain`, en `domain` gebruikt alleen `content`. Nooit andersom.

## Zo loopt een wijziging

1. Een scherm roept `store.update(doc => actie(doc, …))` aan.
2. De actie in `data/actions.ts` controleert de invoer en geeft een nieuw document terug.
3. De store bewaart het direct in de browser en kort daarna in Supabase.
4. Schermen die met `store.subscribe` luisteren, tekenen zichzelf opnieuw.

## Waar pas ik iets aan?

| Ik wil… | Bestand |
| --- | --- |
| een oefening toevoegen | `content/exercises.json` |
| een looptraining met eigen uitvoering, pauze of hartslag toevoegen | `content/running-workouts.json` (`how`, `recovery`, `heart`, `fraction`) |
| een intervaltraining of doeltijd wijzigen | `domain/workouts.ts` |
| trainingen zonder tijdsdoel aanpassen | `domain/workouts.ts` (`GENERAL_WORKOUTS`, per soort een eigen lijst) |
| de stappen van een interval of tempoloop aanpassen | `screens/training/steps.ts` |
| bepalen wat er met de voortgang gebeurt bij een nieuwe startdatum | `data/actions.ts` (`followStartDate`) |
| het aantal weken, de wedstrijddatum of de wedstrijdweek aanpassen | `domain/profile.ts` (`weeksFor`), `domain/workouts.ts` (`programTitle`) en `domain/plan.ts` (`weekCategories`) |
| de tempoberekening aanpassen | `domain/pace.ts` |
| de omrekening van loopband naar buiten aanpassen | `domain/treadmill.ts` |
| de opbouw van het schema aanpassen | `domain/plan.ts` |
| de beoordeling van een Garmin-training aanpassen | `domain/garmin/review.ts` |
| het herkennen van snelle delen aanpassen | `domain/garmin/blocks.ts` |
| de doelcheck aanpassen | `domain/goal.ts` |
| de heuvels of tekeningen op het weekscherm aanpassen | `domain/workout-shape.ts` (zwaarte en vorm) en `screens/workout-shape.ts` (tekenen) |
| de wedstrijdkalender aanpassen | `domain/race.ts` en `screens/races.ts` |
| de balken met gepland en gedaan per week aanpassen | `screens/week-bars.ts` (tekenen) en `data/kcal.ts` (`getWeekProgress`) |
| levels van de kcal-ladder aanpassen | `domain/rewards.ts` |
| de kcal-berekening aanpassen | `domain/kcal.ts`. Trainingen die al in het logboek staan (`data/kcal.ts`) veranderen daardoor niet |
| iets nieuws bewaren | `data/keys.ts`, `data/read.ts` en `data/actions.ts` |

## Afspraken

- **Los de oorzaak op.** Geen script of stylesheet dat achteraf corrigeert wat een ander onderdeel maakt.
- **Eén plek per regel.** Het tempo komt altijd uit `qualityWorkout`, de status van een training altijd uit `getWeek`.
- **Opslagsleutels staan alleen in `data/keys.ts`.**
- **Een schema wordt eerst helemaal berekend.** Pas daarna verandert er iets aan de gegevens.
- **Elke gerepareerde fout krijgt een test.**
- **Wat niet meer gebruikt wordt, gaat weg.** Git bewaart de geschiedenis.

## Gegevens

Per gebruiker is er één document in `app_state` (`state_key = main-v2`), in dezelfde vorm als de oude app. v2 laat velden die het niet kent staan.

Bij het opslaan haalt v2 eerst de laatste versie op en voegt wijzigingen per onderdeel samen. Zo overschrijven telefoon en laptop elkaar niet. De oude app doet dit niet: gebruik beide versies dus niet tegelijk om gegevens in te voeren.

## Installeren en zonder internet

- `src/sw.js` bewaart de bestanden van de app op het apparaat. De bouwstap (`vite.config.ts`) vult de lijst en de versie in. Met internet komt de pagina altijd vers van de server; de kopie is een terugval.
- Gegevens staan niet in de service worker maar in `LocalCache` (`src/data/cache.ts`), en worden bij uitloggen gewist.
- `src/app/session-start.ts` laat de laatst ingelogde gebruiker verder werken als de server onbereikbaar is. De server beslist daarna alsnog over de toegang.
- `src/app/install.ts` toont de installatieknop, of uitleg als de browser geen installatievenster aanbiedt.
