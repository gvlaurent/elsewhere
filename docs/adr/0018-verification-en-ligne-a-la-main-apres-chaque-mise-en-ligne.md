# ADR-0018 : la version en ligne est vérifiée par un script lancé à la main après chaque mise en ligne, pas par la CI

Date : 29 novembre 2026 (ELS-30). Statut : accepté.

## Contexte

La CI (ELS-14, ELS-28) prouve que le code marche **avant** la mise en ligne, sur une machine de GitHub, avec une base jetable et une interface servie par Vite. Elle ne voit pas ce que Render sert vraiment : la réécriture de `/api/*` vers l'API, les en-têtes de `render.yaml`, la réécriture des adresses profondes vers `index.html`, l'API qui s'endort en offre gratuite. Jusqu'ici, ces points se vérifiaient à la main, au navigateur ou avec `curl` (ELS-75 : en-têtes de `/api/docs/`).

Pour la soutenance du 14 décembre 2026 et le jury du RNCP, il faut une preuve **écrite et rejouable** que la version en ligne marche, sans écrire dans la base en ligne ni manipuler de secret.

## Décision

- Un script, `e2e/scripts/verifier-en-ligne.js`, lancé par `npm run verifier:en-ligne [-- <adresse>]` dans `e2e/`, adresse par défaut : la préproduction. Il attend le réveil de l'API (2 minutes au plus), fait **seulement des lectures** (GET et HEAD) sur 7 points (santé, lieux avec leur position, thèmes, documentation sans politique de contenu, document OpenAPI, en-têtes de la page d'accueil lus dans `render.yaml`, adresse profonde), affiche un tableau Markdown et sort en erreur si un point échoue.
- **Lancé à la main** par Gabriel ou le coordinateur, après chaque mise en ligne ; sa sortie est collée dans la pull request ou le Journal comme preuve.
- **Sa logique est testée sans réseau** (`e2e/support/online-checks.js`, `e2e/tests/verification-en-ligne.test.js`) : un faux `fetch` simule une version qui marche, puis chaque panne à repérer. Ces tests tournent dans la CI avec la série de bout en bout.
- Rangé dans `e2e/` : ce dossier a déjà la bibliothèque `yaml` (lecture de `render.yaml`) et une série de tests lancée par la CI ; l'API et l'interface n'ont pas à le connaître. Aucune dépendance nouvelle (le `fetch` de Node 24).

## Options écartées

- **Le lancer dans la CI à chaque push** : la CI passe avant la mise en ligne, donc elle vérifierait l'ancienne version ; et un test qui dépend d'Internet et de Render rendrait la CI rouge pour une raison extérieure au code, ce qui bloquerait les déploiements (`checksPass`).
- **Un travail GitHub Actions déclenché après le déploiement de Render** (crochet de déploiement ou tâche planifiée) : la bonne cible pour la version complète, mais il faut relier Render à GitHub (crochet, jeton) et décider qui est prévenu d'un échec. Trop pour le temps qui reste avant le gel.
- **Des tests Playwright contre la préproduction** : un vrai navigateur verrait plus (son, écrans), mais le parcours principal crée un compte et garde un moment, donc écrirait dans la base en ligne (déjà écarté par [ADR-0013](0013-tests-de-bout-en-bout-avec-playwright.md)).
- **Un service de surveillance extérieur** (sonde de disponibilité) : il dirait si `/api/health` répond, pas si les en-têtes et les réécritures sont justes ; et il réveillerait l'API gratuite à intervalles réguliers, ce qui détourne l'offre.

## Conséquences

- La preuve de la mise en ligne est un tableau daté, rejouable par n'importe qui sans secret. Premier passage : 7 vérifications sur 7 réussies le 29 novembre 2026 (pull request d'ELS-30).
- La vérification dépend d'une personne qui la lance : elle est écrite dans `docs/mise-en-production.md`, section 7. Une mise en ligne sans vérification reste possible ; l'automatiser après le déploiement est une piste pour la version complète.
- Le son réel, l'inscription et la connexion ne sont pas vérifiés par le script (ce serait écrire dans la base) : ils restent des essais à la main avant une démonstration.
