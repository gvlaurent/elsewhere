# Mise en production d'Elsewhere

État au 29 novembre 2026 (ELS-30). Ce document dit **comment une modification du code arrive en ligne, comment vérifier qu'elle marche, et comment revenir en arrière**. Il sert de preuve pour le bloc 3 du titre CDA, « Préparer le déploiement d'une application sécurisée » : environnement de déploiement, mise en production continue, documentation de mise en production. Les choix sont expliqués dans [ADR-0003](adr/0003-hebergement-sur-render.md) (hébergement chez Render) et [ADR-0018](adr/0018-verification-en-ligne-a-la-main-apres-chaque-mise-en-ligne.md) (vérification en ligne).

Adresse en ligne (préproduction, celle de la soutenance) : <https://elsewhere-web-ifej.onrender.com>.

## 1. La chaîne complète, du push à la mise en ligne

Personne ne dépose de fichier à la main sur un serveur : tout part de GitHub, et chaque étape peut arrêter la suivante.

```mermaid
flowchart TD
    A["Push sur la branche du ticket"] --> B["CI GitHub Actions, 3 travaux :<br/>API (lint et tests), Interface (lint et construction),<br/>Bout en bout (Playwright)"]
    B -- "rouge" --> X1["Fusion refusée<br/>(protection de main)"]
    B -- "verte" --> C["Pull request relue,<br/>fusion en squash sur main"]
    C --> D["CI rejouée sur main"]
    D -- "rouge" --> X2["Render ne déploie rien :<br/>l'ancienne version reste en ligne"]
    D -- "verte" --> E["Render construit les deux services<br/>(autoDeployTrigger: checksPass)"]
    E -- "construction en échec" --> X3["Ancienne version en ligne"]
    E --> F["API : npm run db:migrate,<br/>puis npm start"]
    F -- "migration en échec :<br/>le serveur ne démarre pas" --> X4["Ancienne version en ligne"]
    F --> G["Render vérifie GET /api/health"]
    G -- "pas de 200" --> X5["Ancienne version en ligne"]
    G -- "200" --> H["Bascule : la nouvelle version<br/>reçoit les visites"]
    H --> I["Vérification en ligne à la main :<br/>npm run verifier:en-ligne (e2e/)"]

    classDef stop fill:#ffe3e3,stroke:#c92a2a,color:#000
    class X1,X2,X3,X4,X5 stop
```

1. **Push** : chaque ticket a sa branche (`CONTRIBUTING.md`). Chaque push lance la CI (`.github/workflows/ci.yml`) sur une machine neuve, en trois travaux : « API (lint et tests) », « Interface (lint et construction) » (qui lance aussi les tests de l'interface) et « Bout en bout (Playwright) ». Les tests qui touchent la base tournent dans un schéma jetable ([ADR-0002](adr/0002-tests-de-base-dans-un-schema-jetable.md)), sur une base PostgreSQL lancée par la CI elle-même, effacée à la fin du travail (ELS-117, [ADR-0028](adr/0028-base-postgresql-dans-la-ci-et-ports-de-bout-en-bout-reglables.md)). La CI ne touche plus Supabase : plusieurs CI en même temps ne prennent plus les connexions ni le budget d'accès disque du site en ligne, et un échec de `main` sur `EMAXCONNSESSION` ne peut plus bloquer la mise en ligne.
2. **Fusion** : jamais de push direct sur `main`. La pull request n'est fusionnée qu'avec une CI verte et toutes les cases de sa Definition of Done cochées.
3. **Render attend la CI verte** : les deux services ont `autoDeployTrigger: checksPass` dans `render.yaml`. Render ne déploie un commit de `main` que si tous ses contrôles GitHub sont verts (story C13).
4. **Construction** : `npm ci` pour l'API ; `npm ci && npm run build` pour l'interface (Vite produit des fichiers statiques dans `web/dist/`).
5. **Migration au démarrage** : l'API démarre par `npm run db:migrate && npm start`. L'offre gratuite de Render n'a pas de commande d'avant-déploiement : la migration tourne donc au démarrage. Elle ne fait rien si la base est à jour. Si elle échoue, elle est annulée en entier et le serveur ne démarre pas.
6. **Vérification de santé** : Render appelle `GET /api/health` sur la nouvelle version (`healthCheckPath`). Tant qu'elle ne répond pas 200, il ne bascule pas.
7. **Bascule** : la nouvelle version reçoit les visites ; l'ancienne s'arrête.
8. **Vérification en ligne** : à la main, avec le script de la section 7.

**Si une étape échoue, l'ancienne version reste en ligne.** Une CI rouge, une construction cassée, une migration qui échoue ou une API qui ne répond pas à `/api/health` laissent en place la dernière version qui marchait. Render affiche l'échec dans l'onglet « Events » du service, avec son journal.

## 2. Ce qui tourne en ligne

| Élément | Où | Rôle |
| --- | --- | --- |
| `elsewhere-api` | Render, service web Node 24, Francfort, **offre gratuite** | L'API Express. Adresse propre : `https://elsewhere-api-ypk5.onrender.com` (le navigateur ne l'appelle jamais directement). |
| `elsewhere-web` | Render, site statique | L'interface React construite par Vite. C'est la seule adresse que connaît le navigateur. |
| Base PostgreSQL | Supabase (Irlande) | Les 9 tables du modèle, les sessions et le suivi des migrations. Supabase sert **seulement de base** : son API automatique est fermée par la sécurité au niveau des lignes (RLS) ; l'authentification et les règles d'accès sont dans l'API. |
| Flux des radios | Chez chaque radio | Le navigateur lit le son directement, en HTTPS seulement (ADR-0005, ADR-0011). |

Les deux services sont décrits dans [`render.yaml`](../render.yaml), un « Blueprint » : Render lit ce fichier et crée ou met à jour les services. Changer l'hébergement, c'est donc changer ce fichier par une pull request, relue et testée comme le code.

**Une seule adresse pour le navigateur.** Le site statique a deux règles de réécriture, lues dans l'ordre :

1. `/api/*` est transmis à l'API (`https://elsewhere-api-ypk5.onrender.com/api/*`). L'interface appelle `/api/…` sur sa propre adresse : pas d'autorisation entre deux sites (CORS) à ouvrir, et le cookie de session reste sur un seul site.
2. Toute autre adresse renvoie `index.html` : c'est React qui affiche le bon écran. Une adresse profonde comme `/passeport`, ouverte directement ou rechargée, ne donne donc pas une erreur 404.

**Les en-têtes de sécurité.** Render pose sur les pages de l'interface les en-têtes écrits dans `render.yaml` : une politique de contenu stricte (`Content-Security-Policy` : seuls les scripts et les appels d'Elsewhere, le son des radios en HTTPS), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` et `Referrer-Policy: strict-origin-when-cross-origin`. L'API pose les siens avec `helmet` (sans politique de contenu, voir `docs/architecture.md`). Vérifié en ligne le 29 novembre 2026 : Render ne pose pas la politique de contenu de l'interface sur `/api/docs/` (ELS-75, `docs/plan-de-tests.md`).

**Les en-têtes de cache** (ELS-119, [ADR-0029](adr/0029-memoire-courte-du-serveur-et-cache-du-navigateur.md)). `render.yaml` pose aussi `Cache-Control: public, max-age=31536000, immutable` sur `/assets/*` (les fichiers à empreinte de Vite, gardés un an par le navigateur) et `Cache-Control: no-cache` sur `/` et `/index.html` (la page, toujours revérifiée) ; les adresses profondes gardent la valeur par défaut de Render (`max-age=0`). Côté API, `GET /api/places` et `GET /api/themes` répondent avec `Cache-Control: public, max-age=60`, et le serveur garde ces deux listes 5 minutes en mémoire.

**Synchroniser le blueprint après la fusion d'ELS-119.** Le déploiement automatique reconstruit le site, mais les `headers` d'un service statique sont des réglages du Blueprint : si les nouveaux en-têtes n'apparaissent pas (`npm run verifier:en-ligne` en échec sur `HEAD /` ou `HEAD /assets/…`), Gabriel ouvre dans Render le Blueprint d'Elsewhere et lance la synchronisation (*Manual sync*), puis relance la vérification. Rien d'autre ne change : ni variable d'environnement, ni migration.

## 3. Variables d'environnement

Les valeurs ne sont **jamais** écrites dans le dépôt ni dans ce document : seulement les noms.

| Variable | Service | Où elle est réglée | Rôle |
| --- | --- | --- | --- |
| `DATABASE_URL` | API | Tableau de bord de Render (`sync: false` dans `render.yaml` : Render la demande à la création) ; `api/.env` sur le poste. La CI ne s'en sert plus depuis ELS-117 (base PostgreSQL lancée par la CI, [ADR-0028](adr/0028-base-postgresql-dans-la-ci-et-ports-de-bout-en-bout-reglables.md)) : le secret GitHub `DATABASE_URL` ne sert plus, Gabriel décidera de le supprimer | Adresse de la base Supabase, mot de passe compris : c'est le seul secret. |
| `DATABASE_CA_CERT` | API | `render.yaml` (valeur écrite : un chemin) ; `api/.env` (plus dans la CI depuis ELS-117) | Chemin du certificat public de Supabase, versionné dans `api/certs/`. Pas un secret. |
| `NODE_VERSION` | API et interface | `render.yaml` | Version de Node utilisée par Render pour construire et lancer. |
| `PORT` | API | Posée par Render ; `api/.env` en local | Port d'écoute de l'API (3000 par défaut en local). |
| `TRUST_PROXY_HOPS` | API | Tableau de bord de Render (**6**, mesuré le 1er décembre 2026, section 7) ; `api/.env` en local (0) | Nombre de relais de Render dont l'API croit l'en-tête `X-Forwarded-For`, pour trouver l'adresse du visiteur (ELS-93, [ADR-0025](adr/0025-adresse-du-visiteur-derriere-les-relais-de-render.md)). Entier de 0 à 10, 0 par défaut (aucun relais cru) ; une valeur invalide arrête l'API au démarrage. Pas un secret. |
| `LOG_PROXY_HOPS` | API | Tableau de bord de Render, le temps de la mesure seulement | Diagnostic : `true` écrit dans le journal, pour les seules demandes marquées `?relais=<étiquette>`, l'étiquette et le **nombre** d'adresses de `X-Forwarded-For`, jamais les adresses (section 7). `false` par défaut ; à retirer après la mesure. |
| `API_PROXY_TARGET` | Interface, développement et tests seulement | `e2e/playwright.config.js` | Où Vite relaie `/api` en local ; inutile en ligne (c'est la réécriture de Render). |

L'application ne lit pas `NODE_ENV` : aucune règle de sécurité ne dépend du mode de Node (le cookie de session reste `Secure` partout, testé par `api/src/config/session.test.js`).

Le modèle à copier sur un poste est [`api/.env.example`](../api/.env.example). Une variable ajoutée y est décrite dans la même pull request (Definition of Done). `api/.env` est ignoré par Git.

## 4. Les migrations de la base

- **Uniquement vers l'avant.** Une migration est un fichier SQL numéroté (`api/src/db/migrations/001_…` à `005_…`), appliqué une seule fois et jamais modifié ensuite ([ADR-0001](adr/0001-migrations-en-sql-pur.md)). La table `schema_migrations` garde la liste de celles déjà passées.
- **Appliquées au démarrage de l'API**, à chaque mise en ligne (section 1, étape 5). Personne ne lance de migration à la main contre la base en ligne.
- **Testées avant** : chaque série de tests rejoue toutes les migrations de zéro dans un schéma jetable, la migration 004 est aussi rejouée sur une base qui contient déjà des lieux, et la 005 sur une base qui contient déjà des stations.
- **Une migration ratée** est annulée en entier (elle tourne dans une transaction) : la base reste dans l'état d'avant, le serveur ne démarre pas, l'ancienne version reste en ligne. On corrige par une nouvelle pull request.

## 5. Revenir en arrière

- **Le code** : dans le tableau de bord de Render, service concerné, onglet « Events » (liste des déploiements), bouton **« Rollback »** sur un déploiement précédent qui marchait. Render relance cette version sans reconstruire depuis GitHub. Render peut désactiver le déploiement automatique après un retour arrière : vérifier ce réglage, puis corriger `main` par une pull request (par exemple un `git revert` du commit fautif), qui repassera par la CI.
- **La base** : une migration déjà appliquée **n'est pas défaite**. Pour revenir sur un changement de structure, on écrit une **nouvelle migration** qui le corrige. C'est pourquoi les migrations d'Elsewhere ajoutent sans retirer (la 004 et la 005 ajoutent chacune deux colonnes facultatives) : une version précédente du code continue de marcher avec la base plus récente.

## 6. Le catalogue des stations

L'importation (`npm run stations:import`, [ADR-0005](adr/0005-importation-des-stations-depuis-radio-browser.md)) recopie depuis Radio Browser les stations des lieux de départ (`api/src/config/starting-places.js` : six lieux choisis et la capitale de chaque pays, 196 lieux depuis ELS-70, [ADR-0019](adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md)) et les rattache aux thèmes. Elle interroge trois pays à la fois et dure une vingtaine de secondes (mesuré sur un schéma jetable le 29/11/2026). Ensuite, elle **teste les titres** (ELS-89, [ADR-0022](adr/0022-test-des-titres-a-l-import.md)) : elle lit une fois le flux de chaque station jamais testée ou testée il y a plus de 30 jours, dix à la fois, et note si elle donne ses titres. **Le premier test dure une vingtaine de minutes** (environ 2 600 stations, 5 secondes au pire chacune) ; les suivants ne lisent que les nouvelles stations et celles du mois écoulé. Elle n'a pas de route HTTP et ne tourne pas toute seule (la tâche de chaque nuit viendra avec ELS-37).

- **Quand la relancer** : après avoir recréé la base, après un changement de la liste des lieux ou des thèmes (`config/starting-places.js`, `config/themes.js`), ou pour rafraîchir le catalogue (des radios ferment, d'autres ouvrent).
- **Comment** : depuis un poste, dans `api/`, avec dans `api/.env` la `DATABASE_URL` de la base visée, puis `npm run stations:import`. Elle peut être relancée sans risque : une station déjà présente est mise à jour, pas dupliquée. Elle commence par un bilan (pays demandés, lieux avec au moins une station, stations gardées), puis affiche ce qu'elle a gardé et écarté, et pourquoi, et enfin le bilan des titres : stations testées pendant l'exécution, stations qui donnent leurs titres au total et pour chacun des six lieux de départ.
- **Options** (après `--`) : `npm run stations:import -- --sans-test-des-titres` importe sans tester les flux (une vingtaine de secondes) ; `npm run stations:import -- --titres-seulement` teste les flux sans redemander l'annuaire. Le test peut être interrompu (Ctrl+C) sans dommage : chaque station testée est enregistrée aussitôt, et la commande suivante reprend avec celles qui restent.
- **Après la fusion d'ELS-89** (migration 005), depuis un poste : `cd api && npm run db:migrate`, puis `npm run stations:import`, qui remplit l'état « donne ses titres ». Si la base coupe pendant le test des titres, la commande s'arrête vite avec « Test des titres arrêté : écriture en base impossible (…) » ; on la relance, elle reprend avec les stations qui restent.
- **Qui** : Gabriel seulement. Les agents de code ne lancent ni migration ni importation contre la base en ligne.

## 7. Vérifier la version en ligne après chaque mise en ligne

Le script `e2e/scripts/verifier-en-ligne.js` vérifie, en quelques secondes, que la version servie par Render marche ([ADR-0018](adr/0018-verification-en-ligne-a-la-main-apres-chaque-mise-en-ligne.md)) :

```bash
cd e2e
npm run verifier:en-ligne                      # la préproduction
npm run verifier:en-ligne -- https://autre.adresse.exemple
```

Il ne fait **que des lectures** (GET et HEAD) : aucun compte créé, aucune donnée écrite, aucun secret. Il attend d'abord que l'API se réveille (offre gratuite, jusqu'à 2 minutes, avec un message), puis vérifie :

| Vérification | Ce qui est attendu |
| --- | --- |
| `GET /api/health` | 200 : l'API répond, à travers la réécriture de Render. |
| `GET /api/places` | Au moins un lieu, chacun avec sa latitude et sa longitude en nombres (la carte des lieux, ELS-80). |
| `GET /api/themes` | La liste des thèmes. |
| `GET /api/docs/` | 200, **sans** `Content-Security-Policy` (ELS-75). |
| `GET /api/openapi.json` | 200, un document OpenAPI. |
| `HEAD /` | Les en-têtes de `render.yaml` pour `/`, valeur exacte, lus dans le fichier plutôt que recopiés : sécurité, et `Cache-Control: no-cache` (ELS-119). |
| `GET /passeport` | La même page que l'accueil (réécriture vers `index.html`). |
| `HEAD /passeport` | Une page toujours revérifiée : `no-cache` ou `max-age=0`, jamais `immutable` (ELS-119). |
| `HEAD /assets/…` | Un fichier `.js` trouvé dans la page d'accueil porte le `Cache-Control` de `render.yaml` pour `/assets/*`, valeur exacte (ELS-119). |

Il affiche un tableau « vérification / résultat », à coller dans la pull request, et sort en erreur (code 1) si une vérification échoue. Sa logique (`e2e/support/online-checks.js`) est testée sans réseau dans la série de bout en bout (`e2e/tests/verification-en-ligne.test.js`). Le script lui-même ne tourne pas en CI : il dépend d'Internet et de Render, et la CI passe **avant** la mise en ligne.

Ce que le script ne vérifie pas : le son réel d'une radio, l'inscription et la connexion (ce serait écrire dans la base en ligne). Ceux-là se vérifient à la main dans le navigateur, sur téléphone et sur ordinateur, avant une démonstration.

**La limite par visiteur du titre en cours et les relais de Render** (ELS-90, puis ELS-93 ; [ADR-0023](adr/0023-titres-en-cours-des-l-ouverture-d-un-ecran.md), [ADR-0025](adr/0025-adresse-du-visiteur-derriere-les-relais-de-render.md)). L'API compte les demandes de `GET /api/stations/<id>/now-playing` par adresse IP. Derrière Render, elle lit cette adresse dans `X-Forwarded-For`, en ne croyant que les `TRUST_PROXY_HOPS` dernières entrées, écrites par les relais de Render : ce qu'un client écrit lui-même au début de l'en-tête n'est jamais lu.

**Valeur mesurée : `TRUST_PROXY_HOPS` = 6.** Mesure du 1er décembre 2026 (ELS-102, [ADR-0025](adr/0025-adresse-du-visiteur-derriere-les-relais-de-render.md), décision 5) : 6 entrées par le site statique (N, sur 4 demandes), 3 en direct (M, sur 2 demandes), toujours les mêmes nombres. C'est le cas « M < N » de l'étape 4 ci-dessous : la limite connue du chemin direct est notée dans l'ADR-0025. **La mesure est à refaire si Render change son réseau** : un autre nombre dans le journal, ou la vérification de la limite (plus bas) qui échoue.

*Mesurer le nombre de relais* (fait le 1er décembre 2026 ; à refaire si Render change son réseau), par le coordinateur avec l'accord de Gabriel. **Ce déroulé est la seule source** : l'ADR-0025 et les PR d'ELS-93 et d'ELS-102 y renvoient.

Le diagnostic `LOG_PROXY_HOPS` ne note que les demandes marquées d'un repère `?relais=<étiquette>` (lettres minuscules, 12 au plus) : le contrôle de santé de Render et les vrais visiteurs n'en ont pas, et chaque ligne dit de quel chemin elle vient. Il note l'étiquette et le nombre d'entrées de `X-Forwarded-For`, jamais une adresse, 20 lignes au plus depuis le démarrage.

1. Render → service `elsewhere-api` → *Environment* : ajouter `LOG_PROXY_HOPS` = `true`, puis enregistrer. Render redémarre l'API (avant la fusion d'ELS-93, la version en ligne ignore la variable : on peut la poser d'avance).
2. Depuis un poste, **sans** ajouter d'en-tête, une demande par chaque chemin :

   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' 'https://elsewhere-web-ifej.onrender.com/api/health?relais=site'
   curl -s -o /dev/null -w '%{http_code}\n' 'https://elsewhere-api-ypk5.onrender.com/api/health?relais=direct'
   ```

   Chacune doit afficher `200` (la première peut attendre le réveil de l'API, jusqu'à une minute).
3. Render → `elsewhere-api` → *Logs* : lire les deux lignes

   ```
   [relais] site : X-Forwarded-For contient N adresse(s)
   [relais] direct : X-Forwarded-For contient M adresse(s)
   ```

   Aucune ligne `[relais]` : le diagnostic n'est pas actif (étape 1), ou la version en ligne est antérieure à ELS-93.
4. Régler `TRUST_PROXY_HOPS` = **N, le nombre du site statique** : c'est le chemin de l'interface.
   - **Si M = N** : les deux chemins sont couverts, aucune limite connue.
   - **Si M < N** : un script qui appelle l'API directement peut encore choisir son adresse en écrivant N − M fausses entrées de plus. Écrire cette limite connue, avec N et M, dans l'ADR-0025 ; le plafond de 10 lectures simultanées du service (ADR-0010) reste la vraie barrière.
   - **Si M > N** : en direct, l'adresse lue est celle d'un relais, et tous les appels directs partagent un compteur. Sans effet sur l'interface ; l'écrire aussi dans l'ADR-0025.
5. **Retirer `LOG_PROXY_HOPS`** (supprimer la variable sur Render), dans le même enregistrement que l'étape 4. Render redémarre l'API.
6. Faire la vérification de la limite ci-dessous, puis noter N et M dans l'ADR-0025 (le nombre n'est pas un secret : il pourra s'écrire dans `render.yaml`, `value: "N"`).

Tant que `TRUST_PROXY_HOPS` n'est pas réglé, tous les visiteurs partagent un seul compteur de 300 par minute, et les journaux de Render montrent `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR` : à régler avant toute démonstration.

*Vérifier la limite*, avec l'identifiant d'une station en ligne :

```bash
curl -s -D - -o /dev/null https://elsewhere-web-ifej.onrender.com/api/stations/<id>/now-playing | grep -i '^ratelimit:'
curl -s -D - -o /dev/null -H 'X-Forwarded-For: 203.0.113.7' https://elsewhere-web-ifej.onrender.com/api/stations/<id>/now-playing | grep -i '^ratelimit:'
```

Le compte restant (`r=`) doit baisser de 1 à chaque appel depuis le même poste, **y compris avec l'en-tête inventé** de la seconde commande : s'il repart à 299, l'API croit encore le client (nombre trop grand). Il doit repartir de 300 depuis un autre réseau (un téléphone en 4G, par exemple) : si deux réseaux différents partagent le même compte, le nombre est trop petit. Dans les deux cas, refaire la mesure.

## 8. L'offre de Render et la mise en veille

L'API est en **offre gratuite** (`plan: free` dans `render.yaml`). Render l'endort après une période sans visite ; la visite suivante la réveille, ce qui prend de quelques dizaines de secondes à environ une minute. Pendant ce réveil, l'interface s'affiche ; si les lieux n'arrivent pas en 3 s, la carte (ordinateur) ou la liste (téléphone) dit « Le serveur se réveille, ça peut prendre jusqu’à une minute… » (ELS-119) ; et si l'API ne répond pas du tout, les écrans le disent (« Serveur injoignable. Réessayez dans un instant. », avec un bouton « Réessayer », ELS-69) au lieu de renvoyer un membre vers la connexion. Le site statique de l'interface ne s'endort pas.

**Passer à l'offre payante** (à faire par Gabriel avant le 14 décembre 2026, pas dans ce ticket) : dans `render.yaml`, service `elsewhere-api`, remplacer `plan: free` par une offre payante (par exemple `plan: starter`), par une pull request. À la fusion, Render applique le Blueprint et **la facturation commence**. L'API ne s'endort plus. Le choix de l'offre et son prix se vérifient sur la page des tarifs de Render au moment du changement.

## 9. Recréer l'environnement de zéro

Si les services ou la base sont perdus, tout se recrée depuis le dépôt :

1. **Base** : créer un projet Supabase. Noter l'adresse « Session pooler » (Connect → Session pooler, port 5432) et vérifier que le certificat de `api/certs/supabase-ca.crt` est toujours celui de Supabase (Project Settings → Database → SSL Configuration).
2. **Secret de la CI** : sur GitHub, Settings → Secrets and variables → Actions, mettre à jour `DATABASE_URL`.
3. **Services** : dans Render, New → Blueprint, choisir le dépôt GitHub. Render lit `render.yaml`, crée `elsewhere-api` et `elsewhere-web`, et demande la valeur de `DATABASE_URL` (le seul `sync: false`).
4. **Adresse de l'API** : Render peut ajouter un suffixe au nom de l'API (aujourd'hui `-ypk5`). Si l'adresse change, mettre à jour la destination de la réécriture `/api/*` dans `render.yaml`, par une pull request.
5. **Première migration** : rien à lancer. Au premier démarrage, l'API applique les migrations 001 à 005 sur la base vide.
6. **Catalogue** : lancer l'importation depuis un poste (section 6), avec la nouvelle `DATABASE_URL` dans `api/.env`.
7. **Vérification** : `npm run verifier:en-ligne -- <nouvelle adresse>` dans `e2e/` (section 7), puis un essai à la main : écouter une radio, créer un compte, garder un moment.
8. **Protection de `main`** : vérifier sur GitHub que les trois contrôles de la CI, dont « Bout en bout (Playwright) », sont exigés avant fusion.

## 10. Marquer la version de la soutenance

Après la fusion d'ELS-30 sur `main`, Gabriel marque la version avec une étiquette Git (pas fait par un agent) :

```bash
git switch main
git pull
git tag -a v0.1.0 -m "MVP présenté à la soutenance Jedha du 14 décembre 2026 (ELS-30)"
git push origin v0.1.0
```

L'étiquette désigne pour toujours le commit de cette version : on peut la retrouver, la comparer à la version complète du RNCP, ou y revenir.

## 11. Le gel des fonctionnalités

Depuis ELS-30 et jusqu'au 14 décembre 2026, aucune fonction nouvelle n'entre dans le code : seulement des corrections de défauts, de la documentation et des réglages de mise en ligne. Voir `CONTRIBUTING.md`, section « Gel des fonctionnalités », et le bilan du MVP ([`docs/bilan-mvp.md`](bilan-mvp.md)).
