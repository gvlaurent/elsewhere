# ADR-0022 : l'import teste une fois le flux de chaque station pour savoir si elle donne ses titres, et refait ce test tous les 30 jours

Date : 30 novembre 2026 (ELS-89). Statut : accepté. Prépare ELS-90 (afficher les titres dès l'ouverture d'un lieu).

## Contexte

Depuis l'[ADR-0010](0010-titre-releve-pendant-l-ecoute.md), le titre en cours n'est relevé que pendant qu'on écoute une station. Le tableau du direct affiche donc « titre indisponible » pour presque toutes les stations : la promesse « savoir ce qui passe avant d'écouter » (PRD, section 2), et le moment « waouh » d'Aminata (« elle ouvre Dakar, voit sept radios en direct avec leurs morceaux en cours »), ne sont pas tenus.

ELS-5 (`docs/els-5-metadonnees-icy.md`) a montré deux choses :

- **une station envoie son titre dès la connexion, ou jamais** ;
- **un tiers environ des radios musicales donnent un vrai titre.**

On peut donc repérer ces stations une fois, et ne relire qu'elles (ELS-90). C'est une **exception au gel des fonctionnalités**, demandée par Gabriel le 30 novembre 2026 (`docs/prd.md`, écart n° 14 ; `CONTRIBUTING.md`, section « Gel »).

Contraintes : jamais de faux titre ; le lecteur ICY, la classification stricte et la limite de lectures simultanées existent déjà (ADR-0010) et ne changent pas ; migrations en SQL pur ([ADR-0001](0001-migrations-en-sql-pur.md)) ; seuls les repositories écrivent du SQL.

## Décision

### 1. Deux colonnes sur `stations` (migration 005)

- `gives_titles boolean NULL` : `true` (« oui »), `false` (« non »), `NULL` (« pas encore testé », l'état de toute station tout juste importée) ;
- `titles_checked_at timestamptz NULL` : la date du dernier test.

Une contrainte `CHECK` refuse un état sans date ou une date sans état, comme pour `last_title` et `last_title_read_at`. Les stations déjà en base deviennent « pas encore testées ». L'import (`upsertStations`) ne touche jamais à ces colonnes : une station déjà testée garde son état quand l'annuaire la renvoie.

### 2. Le test, après l'import, dans un service à part

`api/src/services/titles-check-service.js`, fonction `checkStationTitles(db, { readStreamTitle })` :

1. choisit les stations **à tester** : actives, et jamais testées ou testées il y a plus de 30 jours (`findStationsToCheckTitles`). **Une station masquée par un admin n'est jamais testée**, et elle n'est pas comptée dans le rapport (`countTitlesByPlace` ne compte que les stations actives) ;
2. lit **une fois** le flux de chacune avec le lecteur ICY existant (`clients/icy-client.js`) : 5 secondes et 64 Ko au plus par flux. Ces deux limites sont passées explicitement au lecteur par la commande (`TITLES_CHECK_READ_LIMITS`, vérifié par un test), pour qu'un changement des valeurs par défaut du lecteur ne les change pas en silence ;
3. classe le texte avec la classification stricte (`title-classifier.js`) : un titre accepté donne « oui » ; un texte refusé, un flux sans métadonnées, injoignable ou trop lent donnent « non » ;
4. range le résultat (`saveTitlesCheck`) ; un titre accepté devient aussi le dernier titre de la station (`saveStationTitle`, `last_title` et `last_title_read_at`), comme pendant l'écoute. Un « non » n'efface rien : un ancien titre s'éteint seul après 5 minutes (`fresh-title.js`).

**Dix lectures en même temps au plus**, avec une file d'attente (`limitConcurrency`). La valeur, `MAX_CONCURRENT_STREAM_READS`, est rangée dans `limit-concurrency.js` et partagée avec le titre en cours (ELS-71). Contrairement à la route du titre en cours, on n'abandonne pas une lecture de trop : on attend son tour, puisque personne n'attend la réponse.

**Ce plafond est propre au test**, distinct de celui du serveur (ADR-0010) : chaque service a son propre limiteur. Aujourd'hui, le test tourne sur le poste qui lance la commande, donc les deux ne se rencontrent pas. Quand la tâche de chaque nuit (ELS-37) tournera sur le serveur, les deux plafonds pourront s'additionner (jusqu'à 20 lectures en même temps) : c'est à régler dans ELS-37 (un limiteur commun, ou un plafond plus bas pour la nuit).

**Une station injoignable est un « non » et n'arrête rien.** En revanche, **la première écriture en base qui échoue arrête tout le test** (base coupée) : plus aucune nouvelle lecture ne part, les lectures déjà parties (dix au plus, 5 secondes au plus) n'écrivent pas leur résultat, et la commande sort avec le message « Test des titres arrêté : écriture en base impossible (…) ». Sans cet arrêt, les 2 600 tâches en file liraient leurs flux pendant de longues minutes pour des écritures qui échoueraient toutes.

**Pourquoi un service à part**, et pas dans `importStations` : l'import est tout ou rien, dans une transaction de quelques secondes ; le test dure une vingtaine de minutes et enregistre chaque station aussitôt. Une commande arrêtée (à la main, ou par une base coupée) garde les stations déjà enregistrées, et la suivante reprend avec celles qui restent. Les deux services ne connaissent pas HTTP : la commande les appelle l'un après l'autre aujourd'hui, la tâche de chaque nuit (ELS-37) fera de même.

### 3. Retester au bout de 30 jours, pour « oui » comme pour « non »

Constante `TITLES_RECHECK_AFTER_DAYS = 30` dans le service (choix du coordinateur, 30 novembre 2026). Un mois suit les changements d'une radio (nouveau serveur de flux, métadonnées coupées ou ajoutées) sans relire chaque nuit 2 600 flux qui, le plus souvent, n'ont pas bougé. Le même délai pour « oui » et « non » garde la règle simple.

### 4. Une station « oui » qui ne donne plus de titre pendant l'écoute

**Rien ne change dans ce ticket** (choix du coordinateur, 30 novembre 2026). La route du titre en cours (ADR-0010) n'écrit pas `gives_titles` : elle efface seulement `last_title`, et le tableau du direct affiche « titre indisponible ». Le nouveau test, au plus 30 jours plus tard, la repasse à « non ». Une station passée à « non » par erreur (flux en panne le jour du test) est rattrapée de la même façon.

### 5. La commande et son rapport

`npm run stations:import` importe puis teste. Deux options, utiles pour les essais :

- `npm run stations:import -- --sans-test-des-titres` : l'import seul (une vingtaine de secondes) ;
- `npm run stations:import -- --titres-seulement` : le test seul, sans redemander l'annuaire.

Une option inconnue, ou les deux ensemble, arrêtent la commande avant tout accès à la base. Le rapport dit combien de stations ont été testées pendant l'exécution et combien d'entre elles donnent leurs titres, puis le total en base (« oui » sur stations actives, et combien restent à tester), et la même chose pour chacun des six lieux de départ (`CURATED_PLACES`).

### 6. Durée attendue

Environ 2 600 stations, au pire 5 secondes chacune, 10 à la fois : **une vingtaine de minutes pour le premier import** (2 600 × 5 s ÷ 10 ≈ 22 minutes ; moins en pratique, beaucoup de flux répondent vite). Les imports suivants ne testent que les nouvelles stations et celles testées il y a plus de 30 jours : environ 1/30 du catalogue par jour avec une tâche quotidienne (ELS-37).

## Options écartées

- **Tester pendant l'import, dans sa transaction** : une transaction ouverte vingt minutes, et un seul flux lent ou une coupure annulerait tout.
- **Plusieurs lectures par station** (attendre un deuxième bloc de métadonnées) : ELS-5 a montré qu'une station envoie son titre dès la connexion, ou jamais ; une lecture suffit et respecte les limites de 5 secondes et 64 Ko.
- **Retester chaque nuit toutes les stations** : 20 minutes de lectures chaque nuit pour un résultat presque toujours identique.
- **Passer une station à « non » dès qu'elle ne donne plus de titre pendant l'écoute** : une coupure passagère ferait perdre une station « oui » ; à trancher plus tard si ELS-90 le montre utile.
- **Un état à trois valeurs en texte** (`'yes'`, `'no'`, `'untested'`) : un booléen qui accepte NULL dit la même chose, sans liste de valeurs à maintenir.

## Conséquences

- La base sait, pour chaque station testée, si son flux donne ses titres : ELS-90 pourra ne relire que les stations « oui » et montrer leurs titres dès l'ouverture d'un lieu, et ELS-37 reprendra le test chaque nuit.
- La première commande d'import après la migration 005 dure une vingtaine de minutes de plus. `--sans-test-des-titres` garde un import rapide pour les essais.
- Le serveur de l'API n'est pas concerné : le test tourne sur le poste qui lance la commande. Avec ELS-37, il tournera sur le serveur : son plafond de dix lectures s'ajoutera alors à celui du titre en cours, à régler dans ce ticket. Les radios reçoivent une connexion courte par station et par mois.
- Rien ne change à l'écran dans ce ticket : `gives_titles` n'est lu par aucune route.
