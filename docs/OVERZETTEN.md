# Overzetten

## Klaar

- [x] Basis: TypeScript, Vite, tests en automatische controle op GitHub
- [x] Rekenregels: schema, tempo, evaluaties, levels, Adventures, hartslagzones, oefeningen kiezen
- [x] Opslag: bestaande gegevens lezen, alle wijzigingen als actie, synchroniseren, werken zonder verbinding
- [x] Inloggen en uitloggen
- [x] Weekoverzicht als tijdlijn (de healthcheck is op verzoek vervallen; oude metingen blijven ongebruikt in het document staan)
- [x] Profiel met hartslaginstellingen, schema maken en vernieuwen
- [x] Training: afronden en beoordelen, verplaatsen, vervangen, overslaan, uitleg, extra training, gewichten noteren
- [x] Menu, prestaties met kcal-ladder
- [x] Registreren, e-mailadres bevestigen, wachtwoord herstellen en wijzigen
- [x] Mijn koers (alleen bij een tijdsdoel): tussenstand, testlopen met verwachting, omrekening naar het doel en aanpassing van de tempo's
- [x] Account verwijderen, inclusief de kopieën in de browser
- [x] Garmin bij een training: route, grafieken, zones, herkende snelle delen en beoordeling
- [x] Mijn oefeningen: kiezen wat je wel en niet doet, eigen oefeningen, looptrainingen en video's
- [x] Tempo per persoon en per duur van het snelle deel, met tempolijn die meebeweegt met beoordelingen
- [x] Schema per persoon bij een tijdsdoel: omvang, lange duurloop en zwaarte van interval en tempo
- [x] Controle of het schema bij het doel past, met kilometers per week; bij een ander doel te openen via Schema maken
- [x] Openingsscherm met nieuwe tune: één keer per start van de app, niet na uitloggen

## Nog te doen

- [ ] Adventures
- [ ] Coach en uitleg
- [ ] Beheer van gedeelde video's en verplichte trainingen
- [x] Installeren als app en offline openen
- [ ] Databasestructuur, toegangsregels en Garmin-functies in deze repository opnemen
- [x] Live op het hoofdadres; `/v2/` stuurt door

## Vervalt

- Garmin in het profiel. Ook het tempo-advies op basis van Garmin vervalt; dat kreeg in de oude app al geen gegevens meer. Garmin bij een training blijft.
- Voeding: snoep- en alcoholvragen, het bijbehorende logboek en de punten. Opgeslagen voedingsgegevens blijven in de database staan, maar tellen nergens meer voor mee.

## Bewust anders dan de oude app

| Oude app | v2 |
| --- | --- |
| Schema maken loopt vast (`previous is not defined`); bij "hele schema" is de voortgang dan al gewist | Eerst het hele schema berekenen, dan pas wijzigen |
| Coach en verplichte trainingen werken niet door ontbrekende code (`goal`, `loadRequirements`) | Rekenregels hersteld, scherm volgt |
| Evaluaties werden in het weekoverzicht dubbel verrekend in het tempo | Eén berekening, overal hetzelfde tempo |
| Een week loopt voor de voortgang vanaf de startdatum, in het schema vanaf maandag | Altijd maandag tot en met zondag |
| Van een Garmin-training worden alleen de eerste 2000 meetpunten bewaard (ongeveer 33 minuten) | De hele training telt mee; afgekapte trainingen worden opnieuw opgehaald |
| Een uitgezette looptraining komt toch in het schema | Wordt vanaf vandaag vervangen door een training die er het meest op lijkt |
| Intervaltempo hangt af van de afstand, met sprongen | Hangt vloeiend af van hoe lang één herhaling duurt, per persoon; sprints tot 100 m krijgen een inspanning in plaats van een tempo |
| Schema schuift 35% op naar het doel | Hoogstens 0,2 VDOT-punt per week, tot het doel |
| M- en HM-tempo is het doeltempo | Wedstrijdtempo dat past bij het niveau van die week |
| Iedereen met dezelfde afstand krijgt dezelfde trainingen en kilometers | Omvang en zwaarte volgen uit huidige kilometers, langste loop en tempo (`src/domain/load.ts`) |
| Pas vanaf 3 keer groen of 2 keer rood verandert het tempo | Elke groene (−1) of rode (+2) beoordeling telt; patronen houden hun oude gewicht |
| Meetmomenten: drie vaste tests zonder gevolg | Mijn koers (`src/domain/test-run.ts`): testloop in week 4 en 8, met verwachting vooraf en effect op het niveau. Oude meetmomenten worden niet overgenomen |
| XP per training, met eigen punten en levels | Kcal-ladder op basis van afstand en gewicht. Extra trainingen tellen mee, en de ladder blijft staan bij een volledig nieuw schema |
| Krachtregistraties en andere oefenkeuzes blijven op één apparaat | Worden gesynchroniseerd |
| "Hele schema opnieuw" wist ook instellingen | Alleen voortgang wordt gewist |
| Tijden op andere afstanden uit oude profielen tellen onzichtbaar mee | Alleen de 10 km-tijd uit het profiel telt |

Zonder tijdsdoel zijn de interval- en tempotraining in één week gelijk aan elkaar. Dat is in de oude app ook zo en nog niet aangepast.
