# ADR-0028 : en CI, les tests tournent sur une base PostgreSQL lancée par la CI, et les ports du bout en bout se règlent

Date : 1er décembre 2026 (ELS-117). Statut : accepté. Remplace en CI l'[ADR-0002](0002-tests-de-base-dans-un-schema-jetable.md) (tests sur Supabase) et l'[ADR-0024](0024-connexions-des-tests-bornees-sous-la-limite-de-supabase.md) (connexions bornées) ; tous deux restent valables pour les tests lancés à la main. Complète l'[ADR-0013](0013-tests-de-bout-en-bout-avec-playwright.md) (bout en bout).

## Contexte

Jusqu'ici, les tests de l'API et de bout en bout tournaient, en CI comme en local, dans des schémas jetables de la base Supabase ([ADR-0002](0002-tests-de-base-dans-un-schema-jetable.md)). C'est **le même projet Supabase que le site en ligne**. L'[ADR-0024](0024-connexions-des-tests-bornees-sous-la-limite-de-supabase.md) avait borné chaque CI à 4 des 15 connexions du relais de Supabase, en comptant deux CI en même temps.

Le 1er décembre 2026, quatre ou cinq agents poussent en même temps (refonte Atlas). Trois problèmes se sont suivis dans la journée.

**1. La limite de connexions.** Cinq CI en même temps prennent 5 × 3 = 15 connexions pour les seuls tests de l'API : la limite est atteinte avant même l'API en ligne, et un test échoue avec `EMAXCONNSESSION`.

**2. La lenteur.** Même sous la limite, plusieurs séries qui écrivent en même temps dans la même petite base se ralentissent :

| Situation (travail « API (lint et tests) ») | Durée |
| --- | --- |
| Seul, ou presque (runs de 12 h 22 et 12 h 23) | 200 et 201 s |
| Deux à trois CI en même temps (11 h 16 à 11 h 31) | 504, 537 et 678 s |
| Le run de `main` de 11 h 20, au milieu de quatre autres | **échec** après 1137 s |

**3. Le budget d'accès disque épuisé.** Dans l'après-midi, Supabase a prévenu que le projet avait épuisé son budget d'accès au disque (« Disk IO budget »). Au-delà, Supabase ralentit la base exprès : chaque requête garde sa connexion plus longtemps, les connexions viennent à manquer (`ECHECKOUTTIMEOUT` : aucune connexion libre en 15 secondes), **et le site en ligne ralentit aussi**, puisqu'il utilise la même base. Les tests des agents consommaient ce budget à la place des auditeurs.

Chaque échec demande une relance d'environ dix minutes, et un échec sur `main` bloque la mise en ligne (Render attend une CI verte).

En local, les tests de bout en bout utilisaient aussi des ports fixes (3100 pour l'API, 4173 pour l'interface) : deux agents qui les lancent en même temps, chacun dans son dossier, se disputent ces ports, et le second échoue (`EADDRINUSE` ou `--strictPort`).

## Options comparées

| Option | Limite de connexions | Lenteur à plusieurs | Budget disque et site en ligne | Durée d'une CI |
| --- | --- | --- | --- | --- |
| **A. File d'attente** : un seul travail « API » à la fois pour tout le dépôt (`concurrency` avec `queue: max`) | réglée pour les CI | réglée pour les CI | **non** : toutes les CI usent encore le budget de la base du site | la 5ᵉ attend les 4 autres, environ 17 min |
| **B. Moins de connexions** (`--test-concurrency=1`) | 1 par CI, 10 pour cinq CI | **non** | **non** | plus longue même seule |
| **C. Une base PostgreSQL dans chaque CI** (conteneur de service de GitHub Actions) | **supprimée** pour les CI | **supprimée** : chaque CI a sa base | **réglé** : la CI ne touche plus Supabase | plus courte (base sur la même machine) |

L'option A a d'abord été choisie et essayée (voir « Premier essai » plus bas). Elle a fait ce qu'on attendait d'elle, mais l'essai a montré qu'elle ne protège ni la base du site ni son budget, et l'avertissement de Supabase est arrivé le même après-midi.

L'option C avait été écartée par l'ADR-0002 et l'ADR-0024 : une seule base, pour ne pas maintenir deux versions de PostgreSQL. Ce choix datait d'un seul développeur ; avec plusieurs agents, la base partagée coûte plus cher que la seconde version.

## Décision

**Option C, décidée par Gabriel le 1er décembre 2026.**

### 1. Une base PostgreSQL dans les travaux « API » et « Bout en bout » de la CI

Dans `.github/workflows/ci.yml`, ces deux travaux déclarent un **service** `postgres` : GitHub Actions démarre l'image officielle `postgres:17` à côté du travail, sur la même machine, et l'efface à la fin. Le bloc est écrit une fois, dans le travail « API », et repris par le bout en bout grâce à une ancre YAML (`&postgres-de-test`, puis `*postgres-de-test`).

- **Version 17** : même version que Supabase (17), vérifiée par Gabriel le 1er décembre 2026, pour tester ce qui tournera en ligne.
- **Contrôle de santé** : `pg_isready` toutes les 2 s. GitHub ne lance la première étape qu'une fois la base prête.
- **`DATABASE_URL` vers `localhost:5432`** : `buildSslConfig` (`api/src/db/pool.js`) se connecte déjà sans chiffrement ni certificat à une base locale. **Aucune ligne de code de l'API ne change.** `DATABASE_CA_CERT` n'est plus donné.
- **Le mot de passe est écrit dans `ci.yml`** (un commentaire le dit). Ce n'est pas un secret : la base n'existe que le temps du travail, sur la machine de la CI, sans accès depuis Internet, et ne contient que des données de test.
- **Plus de secret Supabase dans la CI** : `secrets.DATABASE_URL` n'est plus lu. Le secret existe encore dans les réglages de GitHub ; Gabriel décidera de le supprimer.
- **Rien d'autre ne change dans les tests** : chaque fichier garde son schéma jetable, ses migrations et son effacement (ADR-0002), et la même commande `npm test`.

Les migrations passent sur un PostgreSQL nu : elles n'utilisent ni extension, ni rôle, ni schéma propre à Supabase. Les règles d'accès ligne par ligne (RLS) sont activées sans règle, ce qui ferme les tables à l'API automatique de Supabase ; le compte propriétaire de la base, celui de la CI, n'est pas bloqué.

Le test `en CI, les tests de base tournent sur un PostgreSQL de la CI, jamais sur Supabase` (`api/src/db/start-database-for-tests.test.js`) lit `ci.yml` et échoue si l'un des deux travaux perd son service `postgres:17` ou son contrôle de santé, si son `DATABASE_URL` ne vise plus `localhost`, si `secrets.DATABASE_URL` revient, ou si une file (`concurrency`) est ajoutée à un travail.

### 2. Pas de file d'attente

Chaque CI a sa base : les trois travaux de toutes les CI tournent en parallèle. Le groupe d'ensemble ne change pas : deux pushes rapprochés sur **la même branche** annulent toujours le premier run, dont le résultat ne servirait plus.

### 3. Les ports du bout en bout se lisent dans l'environnement

`e2e/support/environment.js` lit `E2E_API_PORT` et `E2E_WEB_PORT` (3100 et 4173 par défaut, inchangés). Une valeur qui n'est pas un port (lettres, 0, plus de 65535) arrête tout de suite les tests avec un message qui nomme la variable. Tout ce qui dépend des ports les reçoit de ce seul fichier : l'adresse de base du navigateur, l'API de test, `vite preview` et son relais `/api` (`API_PROXY_TARGET`). L'API ne vérifie pas l'origine des requêtes (pas de CORS : l'interface et `/api` ont la même adresse grâce au relais), il n'y a rien d'autre à régler. Mode d'emploi : `e2e/README.md`. En CI, chaque travail a sa machine : les ports par défaut suffisent.

## Premier essai : la file d'attente (option A), le 1er décembre 2026

Avant ce choix, la file avait été codée et essayée : trois CI du même commit, poussées sur trois branches à quelques secondes d'écart (12 h 41 UTC).

| Run | Branche | Travail « API » (UTC) | Résultat |
| --- | --- | --- | --- |
| 46648695114 | branche du ticket | 12:41:50 → 12:47:23 | réussi |
| 46648713592 | `els-117-preuve-file-a` | 12:47:26 → 13:08:49 | échoué : 115 tests sur 393 en `ECHECKOUTTIMEOUT` |
| 46648713607 | `els-117-preuve-file-b` | 13:08:52 → 13:27 | annulé à la main, pour libérer la base |

**La file a fait ce qu'on attendait d'elle** : chaque travail « API » a démarré trois secondes après la fin du précédent, aucun n'a été annulé par la file, aucun `EMAXCONNSESSION`.

**Le deuxième a pourtant échoué**, à cause de tests hors de la file : la CI de la PR #76 (run 46649129158, 12:57:41 → 13:26:41, branche partie avant ce réglage), des séries lancées à la main par d'autres agents, et le budget d'accès disque déjà épuisé. Une file ne règle que ce qui passe par elle ; la base du site restait partagée. C'est ce constat qui a mené à l'option C.

## Mesures

Sur la même machine, avec le même code, mesuré le 1er décembre 2026 :

| Série | Sur Supabase | Sur PostgreSQL local (16, nu) |
| --- | --- | --- |
| Tests de l'API (`npm test`, 393 tests) | 74 s | **10 s** |
| Bout en bout (52 tests) | 60 s | 48 s |

En CI : voir la PR d'ELS-117 (deux CI en même temps, travaux « API » simultanés).

## Conséquences

- **La CI ne touche plus Supabase.** Ni ses connexions, ni son budget d'accès disque, ni la vitesse du site en ligne ne dépendent du nombre de CI.
- **Deux versions de PostgreSQL à suivre** : 17 en CI, celle de Supabase en ligne. Quand Supabase change de version majeure, on change l'image dans `ci.yml`.
- **Un écart possible avec Supabase** : un réglage propre à Supabase (rôle, extension, droit) ne serait pas vu par la CI. Aucune migration n'en utilise aujourd'hui ; une migration qui en ajouterait un se teste aussi à la main sur Supabase avant la fusion.
- **Limite connue : les tests lancés à la main passent toujours par Supabase.** `npm test` dans `api/` et le bout en bout, en local, utilisent la base de `api/.env`, celle du site. Avec plusieurs agents, ils comptent encore dans les 15 connexions et dans le budget disque (ADR-0024 toujours valable pour eux). Prochaine étape possible : une base PostgreSQL locale pour les agents.
- Le secret GitHub `DATABASE_URL` ne sert plus à rien ; à supprimer par Gabriel.
- Deux séries de bout en bout lancées **dans le même dossier** se gêneraient encore (même dossier `web/dist`, même rapport `playwright-report/`) : les ports réglables servent à deux dossiers différents, un par worktree, ce qui est le cas des agents.
