# ADR-0014 : la documentation de l'API est un document OpenAPI 3.1 écrit à la main, affiché par Swagger UI servi par l'API, et comparé aux routes réelles par les tests

Date : 29 novembre 2026 (ELS-29). Statut : accepté.

## Contexte

La story C12 du PRD demande que « chaque route soit décrite (OpenAPI) ». Le titre CDA demande un code documenté, et le jury doit pouvoir lire cette documentation sur une page. La validation des entrées (Zod, `validate`, 400) et les requêtes paramétrées existent déjà ; il manquait une description de chaque route dans un format standard, et une page pour la lire.

Trois questions : comment écrire le document, comment l'afficher, et comment l'empêcher de vieillir quand une route change.

## Décision

**1. Un document OpenAPI 3.1, écrit à la main en YAML, dans `api/openapi.yaml`.** OpenAPI est le format standard de description d'une API HTTP : chaque adresse, ses paramètres, le corps attendu, chaque réponse possible et sa forme. On y trouve :

- toutes les routes de `api/src/routes/`, avec un résumé et une description en français ;
- des schémas réutilisables (`components/schemas` : `Moment`, `Station`, `Place`, `Theme`, `User`, `Error`…) ;
- des exemples tirés du code et des tests (Lagos, Cool FM, Dakar, les vrais messages d'erreur), jamais inventés : un titre vaut `null` ou un exemple de forme « Artiste – Titre » ;
- le cookie de session décrit comme schéma de sécurité (`apiKey` dans le cookie `elsewhere_session`), appliqué aux routes qui branchent `requireAuth`.

Le fichier est lu par `config/openapi-document.js`, à la fabrication de l'application.

**2. La page est Swagger UI, servie par l'API elle-même** (paquet `swagger-ui-express`, qui embarque les fichiers de `swagger-ui-dist`) :

- `GET /api/docs/` : la page lisible. `/api/docs` sans barre finale redirige vers `/api/docs/`, sinon la page chercherait ses fichiers au mauvais endroit ;
- `GET /api/openapi.json` : le document brut, en JSON.

Publique et en lecture seule, elle marche en préproduction sans rien changer : Render transmet déjà `/api/*` à l'API (`render.yaml`). Tous ses fichiers (HTML, scripts, styles) viennent de l'API : **elle ne charge rien d'un autre site**. Le validateur en ligne de swagger.io, que Swagger UI appelle par défaut pour afficher un badge, est coupé (`validatorUrl: null`). **La page est en lecture seule** : le bouton « Try it out » de Swagger UI est coupé pour toutes les méthodes (`supportedSubmitMethods: []`). Sans cela, il enverrait de vraies requêtes avec le cookie du visiteur : en préproduction, un membre connecté pourrait supprimer ses moments depuis la documentation. Un test vérifie ce réglage. Le script de démarrage de Swagger UI est un fichier à part (`swagger-ui-init.js`), pas un script dans la page : une politique de sécurité du contenu (CSP) qui n'autorise que les scripts du site lui-même la laisse fonctionner.

**3. Des tests empêchent la documentation de vieillir** (`api/src/openapi.test.js`, sans base de données) :

- **concordance des routes, dans les deux sens** : le test parcourt les routes réellement montées dans l'application fabriquée par `createApp` (méthode et chemin), et les compare aux chemins du document. Une route ajoutée sans documentation, ou une documentation sans route, fait échouer `npm test` ;
- **sécurité** : les opérations qui exigent le cookie dans le document sont exactement les routes derrière `requireAuth`. Limite : seul `requireAuth` lui-même est reconnu ; un futur middleware qui l'envelopperait devra être ajouté au test ;
- **validité** : le document est validé contre le schéma officiel d'OpenAPI 3.1 (`@seriousme/openapi-schema-validator`, dépendance de développement) ;
- **cohérence avec Zod**, pour les comptes et les moments : les exemples de corps du document passent la vraie validation de la route (les schémas `registerBody`, `loginBody` et `keepBody` sont exportés pour cela), et un corps invalide reçoit exactement la réponse 400 décrite, messages compris.

Contournement à connaître : Express 5 ne garde pas le chemin sous lequel un sous-routeur est monté (`router.use('/moments', …)`). Le test enveloppe donc `Router.prototype.use` pour le noter, dans son propre processus uniquement (`node --test` lance chaque fichier à part). La page `/api/docs/` est un ensemble de fichiers servis par des middlewares, pas une route de l'API : elle n'est pas dans le document, contrairement à `GET /api/openapi.json`.

**4. Règle de travail** (Definition of Done, `CONTRIBUTING.md`) : une route ajoutée ou changée met à jour `api/openapi.yaml` dans la même pull request.

## Options écartées

- **Générer le document depuis les schémas Zod** (`zod-openapi`, `@asteasolutions/zod-to-openapi`). Il ne pourrait pas vieillir, mais il faudrait annoter chaque schéma et chaque route avec un vocabulaire de plus, et le document ne décrirait que ce que Zod voit : ni les réponses (201, 404, 409, 429), ni les règles métier (« jamais de faux titre », 404 pour le moment d'un autre), ni les exemples. Écrit à la main, le document est relu comme un texte, et les tests donnent la même garantie de fraîcheur sur ce qui compte : les routes, la sécurité et les corps.
- **Des commentaires JSDoc au-dessus des routes** (`swagger-jsdoc`) : le document serait éparpillé dans les fichiers de routes, en YAML dans des commentaires, sans vérification de plus.
- **Une page Redoc** : très lisible, mais sa version simple charge son script depuis un site externe (CDN). Swagger UI s'installe comme une dépendance de l'API, qui sert elle-même tous ses fichiers.
- **Servir la page depuis l'interface React** : la documentation de l'API vit avec l'API, et l'interface n'aurait qu'à la recopier.

## Conséquences

- La page de documentation est en ligne : en local <http://localhost:5173/api/docs/> (par le relais de Vite), en préproduction <https://elsewhere-web-ifej.onrender.com/api/docs/>.
- Deux dépendances de production : `swagger-ui-express` (et `swagger-ui-dist`, environ 13 Mo installés) et `yaml`. Une de développement : `@seriousme/openapi-schema-validator`.
- Le document est lu une fois au démarrage : un YAML mal formé empêche l'API de démarrer et fait échouer les tests, plutôt que de servir une documentation cassée.
- Si ELS-28 ajoute une politique CSP (`helmet`), la page reste compatible avec la politique par défaut (scripts du site seulement, styles en ligne autorisés, images `data:`). À vérifier après la fusion des deux PR.
- Les exemples de réponses autres que les 400 des comptes et des moments ne sont pas comparés automatiquement aux réponses réelles : leur forme est garantie par les schémas, relus à la main.
