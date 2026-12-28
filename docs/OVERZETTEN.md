# Overzetten

## Klaar

- [x] Basis: TypeScript, Vite, tests en automatische controle op GitHub
- [x] Rekenregels: schema, tempo, evaluaties, XP en levels, Adventures, hartslagzones, oefeningen kiezen
- [x] Opslag: bestaande gegevens lezen, alle wijzigingen als actie, synchroniseren, werken zonder verbinding
- [x] Inloggen en uitloggen
- [x] Weekoverzicht met oefeningen en healthcheck (gewicht)
- [x] Profiel met hartslaginstellingen, schema maken en vernieuwen
- [x] Training: afronden en beoordelen, verplaatsen, vervangen, overslaan, uitleg, extra training, gewichten noteren
- [x] Menu, prestaties en punten per training
- [x] Registreren, e-mailadres bevestigen, wachtwoord herstellen en wijzigen
- [x] Garmin bij een training: route, grafieken, zones, herkende snelle delen en beoordeling
- [x] Mijn oefeningen: kiezen wat je wel en niet doet, eigen oefeningen, looptrainingen en video's
- [x] Mijn doel: doelcheck en uitleg van schematempo en richttempo
- [x] Openingsscherm met nieuwe tune: één keer per start van de app, niet na uitloggen

## Nog te doen

- [ ] Account verwijderen
- [ ] Adventures
- [ ] Meetmomenten, coach en uitleg
- [ ] Beheer van gedeelde video's en verplichte trainingen
- [ ] Installeren als app en offline openen
- [ ] Databasestructuur, toegangsregels en Garmin-functies in deze repository opnemen
- [ ] Publiceren op GitHub Pages

## Vervalt

- Garmin in het profiel. Ook het tempo-advies op basis van Garmin vervalt; dat kreeg in de oude app al geen gegevens meer. Garmin bij een training blijft.
- Voeding: snoep- en alcoholvragen, het bijbehorende logboek en de punten. Opgeslagen voedingsgegevens blijven in de database staan, maar tellen niet meer mee voor XP.

## Bewust anders dan de oude app

| Oude app | v2 |
| --- | --- |
| Schema maken loopt vast (`previous is not defined`); bij "hele schema" is de voortgang dan al gewist | Eerst het hele schema berekenen, dan pas wijzigen |
| Coach en verplichte trainingen werken niet door ontbrekende code (`goal`, `loadRequirements`) | Rekenregels hersteld, scherm volgt |
| Evaluaties werden in het weekoverzicht dubbel verrekend in het tempo | Eén berekening, overal hetzelfde tempo |
| Een week loopt voor de voortgang vanaf de startdatum, in het schema vanaf maandag | Altijd maandag tot en met zondag |
| Van een Garmin-training worden alleen de eerste 2000 meetpunten bewaard (ongeveer 33 minuten) | De hele training telt mee; afgekapte trainingen worden opnieuw opgehaald |
| Een uitgezette looptraining komt toch in het schema | Wordt vanaf vandaag vervangen door een training die er het meest op lijkt |
| Krachtregistraties en andere oefenkeuzes blijven op één apparaat | Worden gesynchroniseerd |
| "Hele schema opnieuw" wist ook instellingen | Alleen voortgang wordt gewist |
| Tijden op andere afstanden uit oude profielen tellen onzichtbaar mee | Alleen de 10 km-tijd uit het profiel telt |

Zonder tijdsdoel zijn de interval- en tempotraining in één week gelijk aan elkaar. Dat is in de oude app ook zo en nog niet aangepast.
