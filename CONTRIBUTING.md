# Contribuer à Elsewhere

Ce fichier fixe les conventions du dépôt. Elles s'appliquent à tout le code, qu'il soit écrit à la main ou avec un agent.

## Nommage dans le code

| Élément | Convention | Exemple |
| --- | --- | --- |
| Variables et fonctions JavaScript | camelCase | `currentTrack`, `getStationById()` |
| Composants React | PascalCase, un composant par fichier | `StationCard.jsx` |
| Constantes globales | MAJUSCULES_AVEC_TIRETS_BAS | `MAX_STATIONS_PER_PAGE` |
| Fichiers JavaScript hors composants | kebab-case | `station-service.js` |
| Fichiers de test | nom du fichier testé + `.test.js`, à côté de lui ; `.test.jsx` pour un composant React | `station-service.test.js`, `LoginPage.test.jsx` |
| Tables SQL | snake_case, au pluriel | `users`, `list_stations` |
| Colonnes SQL | snake_case, au singulier | `created_at`, `station_id` |
| Clés étrangères | `<table au singulier>_id` | `user_id` |
| Variables d'environnement | MAJUSCULES_AVEC_TIRETS_BAS | `DATABASE_URL` |
| Routes de l'API | kebab-case, ressources au pluriel | `GET /api/stations/:id` |

Les noms du code sont en anglais, les commentaires en français (voir `CLAUDE.md`).

## Branches

Une branche par ticket Linear, créée depuis `main`. On utilise le nom proposé par Linear (bouton « Copy git branch name ») :

```
gvlaurent/els-<numéro>-<titre-du-ticket>
```

Linear reconnaît ce format et relie tout seul la branche et la pull request au ticket.

Chaque ticket a son propre **worktree** : un dossier séparé, relié au même dépôt Git, qui a sa branche à lui. On le crée avec Orca. Son nom affiché suit le ticket, puis sa pull request :

- à la création : `ELS-<numéro> — <sujet court>` ;
- dès que la PR est ouverte : `ELS-<numéro> · PR #<numéro de PR> — <sujet court>`. On relie aussi la PR au worktree, pour qu'Orca affiche son état :

```
orca worktree set --worktree branch:<branche> --pr <numéro de PR> --display-name "ELS-<numéro> · PR #<numéro de PR> — <sujet court>"
```

- On ne change jamais de branche dans un dossier pour passer à un autre ticket : on ouvre le worktree du ticket.
- Une fois la PR fusionnée, on supprime le worktree, puis la branche locale. GitHub supprime la branche distante tout seul.
- Pour la branche locale, il faut `git branch -D` (D majuscule) : après un squash, Git ne retrouve pas les commits de la branche dans `main` et refuse la suppression prudente `git branch -d`.

## Commits

Format court inspiré de *Conventional Commits* : un type, un résumé en français, l'identifiant du ticket.

```
<type>: <ce que fait le commit> (ELS-<numéro>)
```

| Type | Usage |
| --- | --- |
| `feat` | nouvelle fonctionnalité |
| `fix` | correction de bug |
| `test` | ajout ou modification de tests |
| `docs` | documentation seule |
| `refactor` | réorganisation du code sans changement de comportement |
| `chore` | outillage, configuration, dépendances |

Exemple : `feat: affiche le titre en cours d'une station (ELS-21)`

## Pull requests

- Jamais de push direct sur `main` : tout passe par une pull request, même en solo.
- Le titre de la PR reprend le format des commits.
- Les PR sont fusionnées en squash : tous leurs commits deviennent un seul commit sur `main`, dont le message est le titre de la PR, suivi de son numéro ajouté par GitHub (par exemple `(#3)`). On obtient ainsi une ligne par ticket dans l'historique. GitHub est configuré pour n'autoriser que ce mode.
- La description suit le modèle `.github/pull_request_template.md`, qui contient la Definition of Done. Une PR n'est fusionnée que lorsque toutes ses cases sont cochées.
- Par défaut, la fusion d'une PR clôt son ticket dans Linear. Si le ticket demande plusieurs PR, on écrit `Part of ELS-<numéro>` dans la description de chaque PR sauf la dernière : Linear relie la PR au ticket sans le fermer. La dernière PR reprend le format habituel.
- Une case qui ne s'applique pas est cochée et suivie de la mention `(sans objet : documentation uniquement)`. Seules les cases liées au code (tests, commentaires, explication Notion) peuvent l'être, et seulement si le diff ne contient que de la documentation.
- Une route de l'API ajoutée ou changée met à jour `api/openapi.yaml` dans la même PR (Definition of Done, ELS-29) : sinon `npm test` échoue, car `api/src/openapi.test.js` compare le document aux routes réellement montées. La page qui l'affiche est `/api/docs/` ([ADR-0014](docs/adr/0014-documentation-openapi-ecrite-a-la-main-et-verifiee-par-les-tests.md)).
- Un « script d'enquête » est un script ponctuel, rangé dans `scripts/`, que l'application n'utilise pas. Pour lui, seule la case « tests » peut être cochée avec la mention `(sans objet : script d'enquête hors application)`. Les commentaires et l'explication Notion restent obligatoires.

## Tests

Trois séries de tests, toutes rejouées par la CI à chaque push (voir `docs/plan-de-tests.md`) :

- `api/` : `npm run lint` puis `npm test` (tests unitaires et d'intégration avec la base jetable) ;
- `web/` : `npm run lint`, `npm test`, puis `npm run build` ;
- `e2e/` : `npm run lint` puis `npm test`, les tests de bout en bout et de sécurité dans Chromium (ELS-28). Un changement d'écran, de parcours ou de règle de sécurité les met à jour dans la même PR. Deux séries en même temps, dans deux worktrees : donner d'autres ports à la seconde (`E2E_API_PORT=3200 E2E_WEB_PORT=4273 npm test`, voir `e2e/README.md`).

En CI, les tests de l'API et de bout en bout tournent sur une base PostgreSQL lancée par la CI, pas sur Supabase ([ADR-0028](docs/adr/0028-base-postgresql-dans-la-ci-et-ports-de-bout-en-bout-reglables.md)). En local, ils passent toujours par la base Supabase de `api/.env`, celle du site en ligne : plusieurs agents qui les lancent en même temps la ralentissent.

La case « tests » de la Definition of Done n'est cochée que si les trois séries passent en CI.

## Gel des fonctionnalités (jusqu'au 14 décembre 2026)

Depuis le 29 novembre 2026 (ELS-30) et jusqu'à la soutenance Jedha du 14 décembre 2026, **aucune fonction nouvelle n'entre dans le code**. La version en ligne est celle qui sera présentée : on la stabilise, on ne l'agrandit plus.

Seules ces pull requests sont acceptées :

- **les corrections de défauts** (`fix`), chacune avec un test qui reproduit le défaut ;
- **la documentation** (`docs`) ;
- **les réglages de mise en ligne** (`chore`) : `render.yaml`, la CI, les variables d'environnement, l'offre de Render (voir `docs/mise-en-production.md`).

**Exception décidée par Gabriel le 29 novembre 2026 : ELS-70**, la capitale de chaque pays devient un lieu ([ADR-0019](docs/adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md), PRD écart n° 10). Seule cette fonction entre malgré le gel ; elle ne vaut pas pour d'autres villes.

**Seconde exception décidée par Gabriel le 29 novembre 2026 : ELS-85**, un drapeau en pixels pour chaque pays, tiré de flag-icons ([ADR-0020](docs/adr/0020-drapeaux-en-pixels-de-tous-les-pays-tires-de-flag-icons.md), PRD écart n° 11). Elle ne vaut que pour les drapeaux.

**Troisième exception décidée par Gabriel le 29 novembre 2026 : ELS-86**, sur ordinateur, tout se passe sur la page Lieux : le bandeau de lecture porte tout le lecteur, l'écran Lecteur, le tableau du direct d'un lieu et les pages Thèmes (ELS-87) ramènent à la page Lieux, un filtre « Thème » restreint les menus, et un moment gardé avec ce filtre enregistre son thème ([ADR-0021](docs/adr/0021-page-lieux-ecran-unique-sur-ordinateur.md), PRD écart n° 12). Seule cette fonction entre malgré le gel ; le téléphone ne change pas.

**Quatrième exception décidée par Gabriel le 30 novembre 2026 : ELS-92**, chercher un lieu par son nom sur téléphone : un champ filtre la page Lieux dans le navigateur, sur le nom du lieu et du pays, sans accents ni majuscules (PRD écart n° 13, story A1 d'Aminata ; aucun ADR, aucune migration). Seule cette fonction entre malgré le gel ; l'ordinateur ne change pas.

**Cinquième exception décidée par Gabriel le 30 novembre 2026 : ELS-89**, repérer les stations qui donnent leurs titres : la commande d'import teste une fois le flux de chaque station, et le refait tous les 30 jours ([ADR-0022](docs/adr/0022-test-des-titres-a-l-import.md), PRD écart n° 14). Elle prépare ELS-90, le moment « waouh » d'Aminata (les titres dès l'ouverture d'un lieu). Rien ne change à l'écran dans ELS-89.

**Sixième exception décidée par Gabriel le 30 novembre 2026 : ELS-90**, les titres en cours dès l'ouverture d'un lieu, le moment « waouh » d'Aminata : sur téléphone, le tableau du direct et la page d'un thème demandent une fois le titre des stations qui donnent leurs titres, et sur ordinateur il s'écrit dans le menu « Radio » ; l'ordre des radios ne bouge pas ; la route du titre en cours est limitée par visiteur ([ADR-0023](docs/adr/0023-titres-en-cours-des-l-ouverture-d-un-ecran.md), PRD écart n° 15 ; aucune migration). Seule cette fonction entre malgré le gel.

**Gel levé pour la refonte Atlas, décision de Gabriel du 1er décembre 2026 : le ticket parent ELS-95 et ses sous-tickets, sauf ELS-108 qui reste en attente**, la carte au centre et un seul passeport, sur ordinateur et sur téléphone ([ADR-0026](docs/adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md), PRD écart n° 16). Toute la refonte entre dans le code sans attendre le 14 décembre ; ses sous-tickets n'ont pas besoin d'exception chacun. Garde-fous : chaque pull request laisse le site utilisable, sur ordinateur et sur téléphone ; l'ordinateur d'abord, puis le téléphone, qui garde sa navigation actuelle jusqu'à ELS-110. Hors de cette refonte, le gel tient.

Toute idée nouvelle, même petite, devient un ticket du Backlog dans Linear, à reprendre après le 14 décembre. Ce qui est livré et ce qui est reporté est dans `docs/bilan-mvp.md`.
