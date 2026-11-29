# Plan de tests d'Elsewhere

État au 29 novembre 2026 (ELS-28, puis ELS-76, puis ELS-79, puis ELS-80, puis ELS-30 avec ELS-69 et ELS-75, puis ELS-70, puis ELS-85). Ce document dit **ce qui est testé, comment, et où lire le résultat**. Il sert de preuve pour la compétence du titre CDA « Préparer et exécuter les plans de tests d'une application », sécurité comprise. Les choix techniques sont expliqués dans [ADR-0002](adr/0002-tests-de-base-dans-un-schema-jetable.md) (base jetable) et [ADR-0013](adr/0013-tests-de-bout-en-bout-avec-playwright.md) (bout en bout).

## Les quatre niveaux de tests

Chaque niveau répond à une question différente. Plus on monte, plus le test est proche de ce que vit l'auditeur, et plus il est lent.

```mermaid
flowchart BT
    U["1. Unitaires<br/>une règle seule, sans base ni réseau<br/>(node:test, Vitest)"]:::code
    I["2. Intégration avec la base<br/>une route HTTP de l'API jusqu'à PostgreSQL<br/>(node:test, schéma jetable)"]:::code
    F["3. Interface<br/>un écran React, l'API simulée<br/>(Vitest + Testing Library)"]:::code
    E["4. Bout en bout<br/>un vrai navigateur, l'interface, l'API et la base<br/>(Playwright + Chromium)"]:::code
    U --> I --> E
    U --> F --> E

    classDef code fill:#d3f9d8,stroke:#2b8a3e,color:#000
```

| Niveau | Où | Outil | Ce qu'il couvre | Nombre de tests |
| --- | --- | --- | --- | --- |
| 1. Unitaires | `api/src/**/*.test.js` (services, modules purs, clients), `web/src/**/*.test.js` | `node:test`, Vitest | Les règles métier seules, avec des données simulées : « jamais de faux titre » (classification, règle des 5 minutes), choix du thème voisin, tri des stations à l'importation, heure locale, radio suivante, moment en attente. Aucun réseau : les clients extérieurs (Radio Browser, flux ICY) reçoivent un faux `fetch` ou un faux `https.get`. | compris dans les totaux ci-dessous |
| 2. Intégration avec la base | `api/src/routes/*.test.js`, `api/src/repositories/*.test.js`, `api/src/db/*.test.js` | `node:test` + PostgreSQL chez Supabase | Chaque route de l'API par HTTP, l'application assemblée (`createApp`) branchée à un schéma jetable : codes 200, 201, 204, 400, 401, 404, 409, 429 ; SQL paramétré ; contraintes de la base (dont la position d'un lieu, bornée et jamais à moitié remplie) ; migrations rejouées de zéro, et la migration 004 rejouée sur une base qui contient déjà les lieux (ELS-80). La capitale de chaque pays (ELS-70) : le script qui tire la liste de Natural Earth, testé sur un extrait des sources rangé dans `api/scripts/fixtures/` (règle de capitale, pays à plusieurs capitales, territoires écartés, noms en français, fuseau valide, alias écartés) ; la liste réunie (un lieu par pays parmi les capitales, fuseau valide, position dans les bornes, aucun doublon avec les six lieux) ; trois pays à la fois au plus vers l'annuaire, la pause demandée par l'annuaire (429 + `Retry-After`), la liste complète d'un pays (`limit`), le bilan chiffré du rapport ; l'ordre des lieux par pays en français ; `GET /api/places/random` (tirage, 404 sans radio, 400 sur un paramètre, `no-store`). | API : **326** tests (niveaux 1 et 2) |
| 3. Interface | `web/src/**/*.test.jsx` | Vitest + Testing Library (jsdom) | Chaque écran et composant React : ce qui s'affiche, les formulaires et leurs erreurs, le consentement jamais pré-coché, le lecteur, l'écran d'entrée (une fois par séance, seulement par « / », au clavier), le drapeau en pixels de chaque pays, les états de chargement et d'erreur, une seule navigation lue avant le contenu et la barre de lecture de l'ordinateur et la consigne de l'écran d'entrée selon le pointeur (ELS-79) ; la projection de la carte (chaque lieu de départ dans son pays), les antennes, leur bulle, les menus « Lieu » et « Radio » et leurs états, le son lancé seulement par « Écouter » ou « Surprends-moi », l'écran d'entrée à chaque visite sur ordinateur (ELS-80) ; avec environ 200 lieux (ELS-70) : un point par case de la carte, regroupés quand ils tombent dans la même case, hors de l'ordre de tabulation, l'antenne seulement sur le lieu choisi et au survol, la bulle fermée par Échap, 200 options dans le menu, la liste du téléphone dans l'ordre de l'API avec l'antenne de repli pour un pays sans drapeau, « Surprends-moi » qui lit un seul tirage d'avance, joue pendant le clic et en relit un après chaque clic ; le serveur injoignable au chargement (ELS-69) : message annoncé et « Réessayer » sur « Mon compte » et les écrans privés, sans renvoi vers la connexion ni par l'écran ni par l'onglet « Compte », un message distinct pour une autre réponse inattendue (400, 429), écrans publics toujours utilisables, et un vrai 401 traité en visiteur (`web/src/auth/session-load-error.test.jsx`) ; les drapeaux de tous les pays (ELS-85) : un code connu donne `/flags/<code>.svg` chargé à la demande, un code inconnu, mal formé ou absent donne l'antenne, chaque pays des lieux a son drapeau et chaque code son fichier, le drapeau devant le menu « Lieu » suit le choix, la bulle montre le drapeau de chaque lieu ; et le script des drapeaux (`web/scripts/build-pixel-flags.test.js`), sur un petit extrait écrit dans le test : 18 × 12 pixels, une seule couleur par pixel, couleurs et formes de la source, petit emblème gardé sans déplacer les bandes, coins transparents d'un drapeau non rectangulaire (Népal), six dessins faits à la main jamais remplacés, régions et codes spéciaux écartés. L'API et la largeur de l'écran (`matchMedia`) sont simulées. | Interface : **273** tests (niveaux 1 et 3) |
| 4. Bout en bout | `e2e/tests/*.test.js` | Playwright + Chromium | Le parcours principal et l'entrée par thème dans un vrai navigateur en écran de téléphone (390 px), la version ordinateur en grand écran (1280 × 800, ELS-79 et ELS-80 ; 1280 × 800 et 1440 × 900 pour la carte dense, ELS-70), et les tests de sécurité vus de l'extérieur. Seuls le son et le titre lu dans le flux sont simulés (voir plus bas). La même série porte aussi les 10 tests sans navigateur de la vérification en ligne (ELS-30, plus bas). | **38** tests (28 dans le navigateur, 10 sans) |

## Comment les lancer

**Délai des tests d'interface** : les recherches asynchrones de Testing Library (`findBy…`, `waitFor`) attendent jusqu'à 3 secondes au lieu de 1 (`web/src/test-setup.js`). Un écran privé enchaîne deux réponses simulées ; sur une machine chargée, il dépassait parfois 1 seconde (1 échec sur 12 séries lancées en parallèle, `PassportCountryPage.test.jsx`, ELS-30). Ce n'est pas une nouvelle tentative : 20 séries en parallèle sont ensuite passées sans échec.

Les tests qui touchent la base ont besoin de `DATABASE_URL` dans `api/.env` (voir `api/.env.example`). Sans elle, ils sont **sautés avec un message**, pas en échec. Ils tournent chacun dans un schéma PostgreSQL au nom tiré au hasard, effacé à la fin : les vraies tables ne sont jamais touchées.

```bash
# 1 et 2 : API (lint, puis tests unitaires et d'intégration)
cd api && npm run lint && npm test

# 1 et 3 : interface (lint, tests, construction)
cd web && npm run lint && npm test && npm run build

# 4 : bout en bout (api/ et web/ doivent avoir fait npm install)
cd e2e && npm install && npx playwright install chromium   # la première fois
npm test              # démarre l'API (port 3100) et l'interface (port 4173), puis lance Chromium
npm run report        # ouvre le rapport HTML du dernier lancement
npm run test:ui       # mode visuel : suivre chaque étape à l'écran
```

## Où lire le résultat en CI

À chaque push, GitHub Actions (`.github/workflows/ci.yml`) lance trois travaux sur une machine neuve : « API (lint et tests) », « Interface (lint et construction) » et « Bout en bout (Playwright) ». Une croix rouge sur la pull request veut dire « ne pas fusionner », et Render ne déploie `main` que si tous les contrôles sont verts (story C13).

Le **rapport de Playwright** est publié par le travail « Bout en bout », même quand un test échoue :

1. ouvrir la pull request, onglet **Checks**, puis l'exécution « CI » (ou l'onglet **Actions** du dépôt) ;
2. en bas de la page **Summary**, section **Artifacts**, télécharger `rapport-playwright` ;
3. décompresser, puis ouvrir `index.html` dans un navigateur.

Chaque test y porte un nom qui dit ce qu'il prouve, avec ses étapes ; un test en échec a sa capture d'écran et sa trace (chaque action, l'écran et les requêtes). Le rapport est gardé 30 jours. Il ne contient ni l'adresse de la base ni aucun secret.

## Les tests de bout en bout

| Fichier | Test | Ce qu'il prouve |
| --- | --- | --- |
| `parcours-principal.test.js` | Un auditeur écoute sans compte, garde un moment, crée son compte, le retrouve dans son passeport, le supprime et se déconnecte | Le parcours de Julien (PRD) d'un bout à l'autre : accueil → lieu → tableau du direct → écoute → lecteur avec titre en cours → « Garder ce moment » sans compte → inscription, consentement coché à la main → moment gardé sans ressaisie, titre compris → passeport, sous son pays → « Mes moments » → suppression confirmée (vérifiée après rechargement) → déconnexion. |
| `entree-par-theme.test.js` | Un thème montre ses stations, et « Radio suivante » ne quitte jamais le thème | Thème Jazz : deux stations de deux lieux, puis « Radio suivante » passe de l'une à l'autre et revient à la première, jamais à une station hors du thème. |
| `version-ordinateur.test.js` | En grand écran : menu à gauche, deux colonnes, barre de lecture en bas ; lien d'évitement ; retour au téléphone sous 1024 px ou zoomé à 200 % (3 tests, ELS-79) | 1280 × 800, souris et clavier : « Cliquez sur l'antenne » à l'entrée ; une seule navigation, collée à gauche sur toute la hauteur, entrée courante annoncée ; carte du monde en grand et barre « Lieux en direct » dessous (ELS-80) ; antenne de Lagos → « Voir tout le direct » → station → barre de lecture en bas sur toute la largeur, qui ne cache jamais le contenu → pause et reprise au clavier → radio suivante du même lieu → lecteur en deux colonnes, barre effacée. Le lien d'évitement est le premier arrêt de Tab et mène au contenu. À 1023 px et à 640 px (1280 px zoomé à 200 %), la barre d'onglets revient en bas, sans défilement de côté. |
| `carte-des-lieux.test.js` | Sur ordinateur : l'entrée à chaque visite, la carte et ses antennes, les menus, « Écouter » et « Surprends-moi » (ELS-80) | 1280 × 800, souris : l'écran d'entrée s'affiche à « / », puis de nouveau à la réouverture de « / » dans le même onglet ; la carte prend toute la largeur et la page ne défile pas ; un point par lieu qui a une position (pas pour le lieu piégé), d'une case de large, hors de l'ordre de tabulation, aucune antenne avant le survol, puis l'antenne et la bulle au survol (ELS-70) ; un clic sur le point de Lagos choisit Lagos, garde son antenne et donne le focus au menu « Radio », sans changer d'adresse ; choisir une radio (souris et flèches) ne lance aucun son, « Écouter » la lance et fait apparaître la barre de lecture, sans défilement ; « Surprends-moi » lance une radio. |
| `icone-onglet.test.js` | L'icône de l'onglet (1 test, ELS-84) | La page déclare `/favicon.svg` en SVG ; l'adresse répond une image SVG de 27 × 27 pixels en bleu nuit, sans le violet de l'éclair de Vite. |
| `carte-dense.test.js` | Sur ordinateur, la carte avec la vraie liste des 196 lieux (2 tests, ELS-70) | 1280 × 800 et 1440 × 900 : la réponse de `GET /api/places` (et le tableau du direct de ces lieux) est remplacée par la liste de `api/src/config/starting-places.js`, le reste est réel. Aucun point ne chevauche un autre, la page ne défile pas, le menu « Lieu » liste les 196 lieux par pays, choisir Abuja montre ses ondes, le survol de Paris ouvre sa bulle. Les captures sont jointes au rapport (`docs/images/els-70-carte-*.png`). |
| `drapeaux.test.js` | Les drapeaux en pixels devant les lieux, avec la vraie liste des 196 lieux (3 tests, ELS-85) | Même liste simulée que `carte-dense.test.js`. Sur téléphone (390 × 844) : chaque lieu montre un drapeau, jamais l'antenne ; celui de Kaboul (tiré de flag-icons) et celui de Lagos (dessiné à la main) se chargent depuis `/flags/<code>.svg` ; le navigateur demande moins de la moitié des drapeaux à l'ouverture (le nombre est noté dans le rapport : 39 le 29/11/2026). Un lieu au code sans drapeau (`XK`) garde l'antenne, sans aucune requête de drapeau. Sur ordinateur (1280 × 800) : le drapeau devant le menu « Lieu » suit le choix (antenne, Japon, Brésil) et se charge ; le menu reste en texte ; la bulle de Paris montre le drapeau de la France. Les captures sont jointes au rapport (`docs/images/els-85-lieux-*.png`) ; la planche de tous les drapeaux est `docs/images/els-85-planche-drapeaux.png`. |
| `planche-drapeaux.test.js` | La planche des 249 drapeaux (1 test, ELS-85) | Chaque code de `web/src/components/flag-codes.js` a son drapeau servi à `/flags/<code>.svg`, chargé et lisible (`naturalWidth > 0`). La capture de la planche, jointe au rapport, refait `docs/images/els-85-planche-drapeaux.png` (ADR-0020). |
| `verification-en-ligne.test.js` | La logique du script de vérification en ligne, sans réseau (10 tests, ELS-30) | Un faux `fetch` simule une version qui marche (7 vérifications réussies, seulement des GET et HEAD), puis chaque panne à repérer : politique de contenu sur `/api/docs/`, en-tête de `render.yaml` absent ou différent, lieu sans position, adresse profonde en 404, panne réseau sur une vérification, API qui ne se réveille pas. Les en-têtes attendus sont lus dans le vrai `render.yaml`. Aucun navigateur, aucune base. |
| `securite-*.test.js` | Voir le tableau suivant | Les tests de sécurité. Les deux tests de la politique de contenu (`securite-en-tetes.test.js`) tournent sur téléphone et en grand écran (ELS-79) ; en grand écran, ils passent par les points de la carte, placés par le code, et vérifient le chargement du dé (ELS-80) ; la carte n'a plus d'image de mât depuis ELS-83. |

**Ce qui est simulé, et pourquoi.** Le son : un test ne peut pas dépendre d'une vraie radio (hors ligne, autre morceau) et la machine de CI n'a pas de carte son. La méthode `play()` de l'élément audio est remplacée par une version qui note le flux demandé et annonce « le son est arrivé » ; tout le reste du lecteur est réel. Le titre lu dans le flux : l'API de test reçoit un faux client ICY qui répond le texte prévu ; la classification, l'écriture en base, la règle des 5 minutes et la vérification du titre au moment de garder sont réelles. Les stations, lieux et thèmes de test sont écrits dans le schéma jetable (`e2e/support/test-data.js`), sans appel à Radio Browser.

## Tests de sécurité

Résultat : tous réussis le 29 novembre 2026 en local ; le résultat en CI est dans le rapport de chaque pull request.

| Menace | Test | Résultat attendu (et obtenu) |
| --- | --- | --- |
| **Injection de script (XSS)** : un nom de station, de lieu, de pays ou un titre venu de l'annuaire ou d'un flux contient du HTML ou du script (`<img src=x onerror=alert(…)>`, `<script>`) | `e2e/tests/securite-xss.test.js` | Le texte s'affiche tel quel dans la liste des lieux, le tableau du direct, le lecteur, le passeport, la page du pays et « Mes moments » ; aucune boîte de dialogue, aucun élément `<img>` ni `<script>` créé. |
| **Accès sans compte** aux écrans et aux données privés | `e2e/tests/securite-acces.test.js` | `/passeport`, `/passeport/NG` et `/moments` invitent à se connecter et ne montrent aucune liste ; l'API répond 401 « Connexion requise ». |
| **Accès d'un membre aux données d'un autre** (lire, supprimer) | `e2e/tests/securite-acces.test.js`, et `api/src/routes/moments-routes.test.js`, `passport-routes.test.js` | Le membre B voit un passeport vide ; `GET /api/passport/NG` et `DELETE /api/moments/:id` du moment de A répondent 404, comme un moment inexistant (ADR-0009) ; le moment de A est intact. |
| **Vol de session par un script** (XSS) | `e2e/tests/securite-session.test.js` | Le cookie `elsewhere_session` est `HttpOnly` : `document.cookie` ne le montre pas. |
| **Falsification de requête depuis un autre site** (CSRF) | `e2e/tests/securite-session.test.js`, `api/src/routes/auth-routes.test.js` | Le cookie est `SameSite=Lax` et limité à `/api`. |
| **Cookie lu sur le réseau** | `e2e/tests/securite-session.test.js`, `api/src/config/session.test.js` | Le cookie est `Secure` partout : `secure: true` est écrit en dur dans `api/src/config/session.js`, et `api/src/config/session.test.js` vérifie qu'il le reste quel que soit `NODE_ENV` (un réglage conditionnel casserait la CI). Donc aussi en production : il ne voyage qu'en HTTPS (et sur `localhost` en développement). |
| **Cookie réutilisé après la déconnexion** | `e2e/tests/securite-session.test.js`, `api/src/routes/auth-routes.test.js` | Après « Se déconnecter », l'ancien cookie renvoyé par un autre client reçoit 401 : la session est supprimée en base. |
| **Données invalides et fuite d'informations techniques** | `e2e/tests/securite-entrees.test.js`, `api/src/middlewares/*.test.js`, `api/src/app.test.js` | Refus 400 « Requête invalide » avec la liste des champs fautifs, ou « JSON mal formé » ; aucune pile d'erreur, aucun chemin de fichier, aucun mot de SQL dans la réponse ; à l'écran, le message s'affiche sous le champ. |
| **Injection SQL par l'adresse** (`1;DROP TABLE stations`) | `e2e/tests/securite-entrees.test.js`, `api/src/repositories/users-repository.test.js` | Refus 400 par la validation, avant le contrôleur, donc avant toute requête sur la ressource visée ; les stations sont toujours là. Preuve indirecte : le test ne compte pas les requêtes SQL, et pour une route protégée la session est d'abord lue en base (requête paramétrée sur les sessions, sans l'identifiant piégé). Que les données reçues n'entrent jamais dans le texte SQL est prouvé par les tests des repositories (requêtes paramétrées). |
| **Mots de passe** : vol de la base, essais en série | `api/src/routes/auth-routes.test.js` | Mot de passe gardé en hash Argon2id ; 12 caractères au moins ; après 10 échecs sur un e-mail, 429 pendant 15 minutes ; même réponse pour un e-mail inconnu et un mauvais mot de passe. |
| **Page affichée dans le cadre d'un autre site** (clickjacking), type de fichier deviné | `e2e/tests/securite-en-tetes.test.js`, `api/src/app.test.js` | L'API répond avec `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` (la même que l'interface : une seule politique pour tout le site), HSTS, sans `X-Powered-By` (`helmet`). L'interface reçoit de Render (`render.yaml`) les mêmes protections et `frame-ancestors 'none'`. |
| **Script injecté qui se charge d'ailleurs ou envoie des données ailleurs** | `e2e/tests/securite-en-tetes.test.js` | La politique de contenu (CSP) de `render.yaml` n'autorise que les scripts et les appels d'Elsewhere, et le son en HTTPS. Rejouée sur l'application : écoute d'une radio HTTPS sans aucun blocage, écran d'entrée et lecteur avec leurs illustrations en pixel art sans aucun blocage (ELS-78), dont le drapeau du Nigeria (dessiné à la main) et celui de l'Afghanistan (tiré de flag-icons), servis à `/flags/ng.svg` et `/flags/af.svg` et bien chargés (ELS-85), et un script écrit dans la page est bloqué et signalé. |
| **Documentation de l'API sous la politique du site** (pire cas : Render applique la règle `/*` de `render.yaml` aux réponses relayées sous `/api/*`, ce que sa documentation ne précise pas) | `e2e/tests/securite-en-tetes.test.js` | `/api/docs/` s'affiche (titre et routes visibles). **Blocage connu et accepté** : les styles que Swagger UI écrit dans la page (`style-src-elem` et `style-src-attr` inline) sont bloqués, donc la mise en forme est partielle. Aucun script n'est bloqué et aucun autre site n'est appelé. La politique du site n'est pas affaiblie pour une page de documentation. **Vérifié en préproduction le 29/11/2026 (ELS-75) : ce pire cas ne se produit pas** (voir plus bas) ; le test reste, il protège contre un changement de comportement de Render. |

## Vérification de la version en ligne (ELS-30)

Les quatre niveaux tournent **avant** la mise en ligne. Après, le script `e2e/scripts/verifier-en-ligne.js` vérifie la version servie par Render, en lectures seulement, sans secret ([ADR-0018](adr/0018-verification-en-ligne-a-la-main-apres-chaque-mise-en-ligne.md)) :

```bash
cd e2e && npm run verifier:en-ligne                 # la préproduction
cd e2e && npm run verifier:en-ligne -- <adresse>    # une autre adresse
```

Il attend le réveil de l'API gratuite (2 minutes au plus), puis vérifie : `/api/health` (200) ; `/api/places` (au moins un lieu, latitude et longitude en nombres) ; `/api/themes` ; `/api/docs/` (200, sans `Content-Security-Policy`, ELS-75) ; `/api/openapi.json` (200) ; les en-têtes de `render.yaml` sur `/`, valeur exacte ; `/passeport` (même page que l'accueil). Il affiche un tableau et sort en erreur si un point échoue. Il ne tourne pas en CI (il dépend d'Internet et de Render) ; sa logique, elle, est testée sans réseau (`verification-en-ligne.test.js`, ci-dessus). Résultat du 29 novembre 2026 : **7 vérifications sur 7 réussies** (pull request d'ELS-30). La marche à suivre complète est dans [`docs/mise-en-production.md`](mise-en-production.md).

## Ce qui n'est pas testé automatiquement

- **Les vrais téléphones** (iPhone avec Safari, Android avec Chrome), l'écran verrouillé et les écouteurs : essais à la main par Gabriel, ELS-65. Playwright simule seulement la taille d'écran et le toucher, dans Chromium. **Essais du 29 novembre 2026 en préproduction** : tout marche sur les deux téléphones, sauf sur Android, où la radio et ses boutons disparaissaient de l'écran verrouillé au moment de la pause (l'iPhone les gardait). Corrigé par ELS-76 (la pause garde la source de l'élément audio, testé dans `web/src/pages/PlayerPage.test.jsx`). **Nouvel essai le 29 novembre 2026, sur Android et sur iPhone** : les commandes de l'écran verrouillé restent présentes après la pause.
- **Les vrais flux** des radios : le son réel, sa qualité, et les métadonnées ICY réelles. Le client ICY est testé avec un faux `https.get` (`api/src/clients/icy-client.test.js`) ; le relevé réel des titres a été mesuré une fois par ELS-5 (`scripts/test-icy-metadata.js`).
- **L'annuaire Radio Browser réel** : l'importation est testée avec un annuaire simulé ; elle se lance à la main (`npm run stations:import`).
- **Les en-têtes réellement servis par Render** : la CI rejoue ceux de `render.yaml`, mais ne voit pas ce que Render renvoie en ligne. Ils sont vérifiés après chaque mise en ligne par le script de la section précédente, et ont été relevés à la main le **29 novembre 2026** (ELS-75) :

  ```bash
  curl -sI https://elsewhere-web-ifej.onrender.com/
  curl -sI https://elsewhere-web-ifej.onrender.com/api/docs/
  ```

  Sur `/` : `Content-Security-Policy` présente (la politique stricte de `render.yaml`) et `Referrer-Policy: strict-origin-when-cross-origin`. Sur `/api/docs/` : statut 200, **pas de** `Content-Security-Policy`, une seule `Referrer-Policy` (`strict-origin-when-cross-origin`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (les en-têtes de `helmet`, posés par l'API). Render n'applique donc pas la règle `path: /*` de `render.yaml` aux réponses relayées sous `/api/*` : **le défaut connu (styles de Swagger UI bloqués) ne se produit pas en préproduction**. Le test du pire cas (`securite-en-tetes.test.js`) reste : il protège contre un changement de comportement de Render.
- **Les autres navigateurs** (Firefox, Safari) : Chromium seulement, choix d'ADR-0013.
- **La charge** (beaucoup d'auditeurs en même temps) et **l'accessibilité automatique** : vérifiées à la main pour l'instant (RGAA, maquettes ELS-7).
