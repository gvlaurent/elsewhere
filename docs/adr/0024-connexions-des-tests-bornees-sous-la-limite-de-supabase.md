# ADR-0024 : les tests ouvrent au plus une connexion par fichier, trois fichiers à la fois

Date : 1er décembre 2026 (ELS-94). Statut : accepté. Complète l'[ADR-0002](0002-tests-de-base-dans-un-schema-jetable.md) (tests dans un schéma jetable). Complété par l'[ADR-0028](0028-base-postgresql-dans-la-ci-et-ports-de-bout-en-bout-reglables.md) (ELS-117) : en CI, les tests tournent désormais sur une base PostgreSQL lancée par la CI, et ne prennent plus de connexion à Supabase. Cet ADR reste valable pour les tests lancés à la main.

## Contexte

Le 30 novembre 2026, deux fois dans la soirée, le travail « API (lint et tests) » de la CI a échoué sans rapport avec le code, avec ce message du relais de connexions de Supabase (le « pooler », qui reçoit les connexions et les passe à PostgreSQL) :

`(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15`

En mode « session » (port 5432, celui que les tests et l'API utilisent), le relais n'accepte que **15 connexions à la fois**, partagées par tout ce qui touche la base : les tests de chaque CI, l'API en ligne sur Render et les commandes lancées à la main. Deux CI tournaient en même temps : une PR, et `main` juste après une fusion. Or Render ne met en ligne qu'après une CI verte : un échec de ce genre bloque la mise en ligne.

### Le calcul, avant ce ticket

Une connexion est comptée par Supabase du moment où il l'accepte jusqu'à ce que l'API lui dise de la fermer. Trois réglages décident du nombre :

1. **Fichiers de test lancés en même temps.** `node --test` lance chaque fichier `*.test.js` dans son propre processus, et par défaut autant de fichiers à la fois que de cœurs moins un. La machine de GitHub Actions (`ubuntu-latest`) a 4 cœurs : **3 fichiers à la fois**. Un ordinateur à 8 cœurs : 7.
2. **Connexions par fichier.** Chaque test de base appelle `startTestDatabase`, qui crée un pool de pg avec ses réglages par défaut : **jusqu'à 10 connexions**. Les requêtes d'administration (`CREATE SCHEMA` et `DROP SCHEMA` du schéma jetable) passent par ce même pool : elles n'ajoutent pas de connexion à part. Un test qui lance plusieurs requêtes en même temps (import à 3 pays à la fois, test des titres à 10 lectures à la fois) en ouvre plusieurs.
3. **Le bout en bout**, qui tourne en même temps que les tests de l'API dans la même CI : son API de test prend elle aussi un pool de pg par défaut (jusqu'à 10).

Plafond théorique d'une CI : 3 × 10 + 10 = **40**. Mesuré (outil qui note chaque connexion acceptée et chaque fermeture, dans tous les processus ; voir « Refaire la mesure » plus bas) : un pic de **7** connexions pour les tests de l'API à 3 fichiers à la fois (cas de la CI), **8** à 7 fichiers à la fois (`npm test` sur un ordinateur à 8 cœurs). Deux CI en même temps : 2 × (7 + le bout en bout) dépasse 15, ce qu'on a vu le 30 novembre.

On a aussi appris que pg **ferme la connexion après chaque requête en erreur** et en rouvre une à la requête suivante. Beaucoup de tests provoquent exprès un refus de la base (contrainte violée) : une série de tests ouvre ainsi environ 180 connexions l'une après l'autre. Chacune est une occasion de buter sur la limite, pas seulement le début du test.

## Décision

1. **Une connexion par schéma jetable** : `startTestDatabase` crée son pool avec `max: 1` (`TEST_POOL_SIZE`). Les requêtes d'un test passent l'une après l'autre dans la file de pg. Aucun code ne demande une deuxième connexion en en gardant déjà une (`withTransaction` ne fait ses requêtes qu'avec la sienne), donc une seule suffit. `idleTimeoutMillis: 0` : une connexion inactive n'est jamais refermée puis rouverte pour rien.
2. **Trois fichiers à la fois, partout** : `npm test` passe `--test-concurrency=3`. C'est déjà ce que faisait la CI ; le changement vaut pour les lancements à la main, qui partagent les mêmes 15 connexions.
3. **Toujours fermé** : à la fin de chaque test, le pool est fermé dans un `finally`, même si l'effacement du schéma échoue.
4. **Un message clair** : si `EMAXCONNSESSION` arrive quand même, à la première connexion ou à une reconnexion en plein test, l'erreur dit en une phrase que la limite de 15 connexions de Supabase est atteinte et que ce n'est pas le code (`explainConnectionLimit`, l'erreur d'origine reste dans `cause`).
5. **Jamais de requête hors du schéma jetable** : chaque nouvelle connexion reçoit `SET search_path` vers le schéma jetable avant de servir (`prepareConnections`). Si ce réglage échoue, la connexion est détruite et le test échoue aussitôt, au lieu de laisser partir une requête vers le schéma `public`, celui des vraies tables (correction après relecture de la PR #66).
6. **Le reste ne change pas** : sans option, `createPool()` garde les réglages de pg. L'API en ligne, les migrations et l'import ne sont pas touchés, ni `render.yaml`, ni l'adresse de la base.

### Le calcul, après

| Qui | Connexions au plus |
| --- | --- |
| Tests de l'API d'une CI : 3 fichiers × 1 | 3 |
| Bout en bout de la même CI : l'API de test, 1 schéma jetable × 1 | 1 |
| **Une CI** | **4** |
| **Deux CI en même temps** | **8** |
| Reste pour l'API en ligne et une commande à la main | 7 |

Mesuré en local : pic de **3** connexions pour `npm test` (371 tests), **1** pour le bout en bout (46 tests), **6** pour deux `npm test` lancés en même temps, sans aucune `EMAXCONNSESSION`.

### La preuve en CI : trois exécutions en même temps

Les journaux de GitHub s'effacent au bout d'environ 90 jours : voici ce qu'ils montraient. Le 1er décembre 2026, trois CI ont démarré à 22 secondes d'écart et tourné ensemble jusqu'à 1 h 00 (heure de Paris) : deux avec ce code (commit `92b04fd`, la branche d'ELS-94 et une copie de preuve du même commit, puisque le groupe `concurrency` de la CI annule deux exécutions sur une même branche), et celle d'ELS-93 avec l'ancien code.

| Exécution GitHub Actions | Branche | Départ (Paris) | Résultat | Tests de l'API | Bout en bout | `EMAXCONNSESSION` dans le journal |
| --- | --- | --- | --- | --- | --- | --- |
| 46540834774 | `gvlaurent/els-94-ci-les-tests-de-lapi-ne-doivent-plus` | 00 h 55 min 27 s | vert | 371, 0 échec, 273 s | 46 réussis | aucune |
| 46540859695 | `gvlaurent/els-94-preuve-double-ci` | 00 h 55 min 37 s | vert | 371, 0 échec, 233 s | 46 réussis | aucune |
| 46540888211 | `gvlaurent/els-93-…` (ancien code) | 00 h 55 min 49 s | vert | 380, 0 échec, 233 s | 46 réussis | aucune |

Seule mention du mot dans les journaux : le nom du test qui vérifie le message clair.

### Refaire la mesure

La mesure ne passe pas par Supabase (son tableau `pg_stat_activity` mélange les connexions de l'API en ligne et des autres CI) : un petit module, préchargé dans chaque processus de test par `NODE_OPTIONS`, note dans un fichier commun +1 quand Supabase accepte une connexion et −1 quand l'ordre de la fermer part. Il ne se range pas dans le dépôt, puisqu'il n'est pas du code de l'application. À recopier dans un dossier hors du dépôt (ici `/tmp/mesure`) :

```js
// /tmp/mesure/count-connections.mjs : note chaque connexion pg (+1 acceptée, -1 fermée).
import { appendFileSync } from 'node:fs';
import { createRequire } from 'node:module';
let pg; try { pg = createRequire(process.cwd() + '/package.json')('pg'); } catch { pg = null; }
const write = (d) => appendFileSync(process.env.CONN_LOG, `${performance.timeOrigin + performance.now()} ${d} ${process.pid}\n`);
if (pg) {
  const { connect, end } = pg.Client.prototype;
  pg.Client.prototype.connect = function (callback) {
    const mark = (err) => { if (!err) { this.counted = true; write('+1'); } };
    if (typeof callback === 'function') return connect.call(this, (err) => { mark(err); callback(err); });
    return connect.call(this).then(() => mark());
  };
  pg.Client.prototype.end = function (...args) {
    if (this.counted) { this.counted = false; write('-1'); }
    return end.apply(this, args);
  };
}
```

```js
// /tmp/mesure/peak.mjs : lit le fichier et donne le pic de connexions simultanées.
import { readFileSync } from 'node:fs';
const events = readFileSync(process.argv[2], 'utf8').trim().split('\n')
  .map((line) => { const [t, d] = line.split(' '); return { t: +t, d: +d }; })
  .sort((a, b) => a.t - b.t || a.d - b.d);
let current = 0, peak = 0, opened = 0;
for (const e of events) { current += e.d; if (e.d > 0) opened++; peak = Math.max(peak, current); }
console.log(`ouvertes : ${opened}, pic simultané : ${peak}, restées ouvertes : ${current}`);
```

```bash
cd api
rm -f /tmp/mesure/log
time CONN_LOG=/tmp/mesure/log NODE_OPTIONS="--import /tmp/mesure/count-connections.mjs" npm test
node /tmp/mesure/peak.mjs /tmp/mesure/log
# Deux lancements en même temps : la même commande dans deux terminaux, même CONN_LOG.
# Bout en bout : la même commande depuis e2e/ (l'API de test démarre dans api/).
```

Le budget d'une CI (4) reste nettement sous la moitié de 15 : deux CI tiennent ensemble, et l'API en ligne garde 7 connexions. Elle n'en ouvre qu'autant qu'elle traite de requêtes à la fois, et les referme après 10 secondes d'inactivité (réglages de pg, jusqu'à 10) : il faudrait plus de 7 requêtes simultanées pendant deux CI pour la gêner.

**Risque connu, chiffré.** L'API en ligne peut, en théorie, ouvrir jusqu'à 10 connexions (réglage par défaut de pg, non touché par ce ticket). Deux CI (8) plus l'API en ligne à son maximum (10) font **18, au-dessus de 15**. Cela demanderait plus de 7 requêtes simultanées sur l'API en ligne pendant deux CI, donc une forte affluence au même moment. Si cela arrive, un test échoue avec le message clair (« la limite de 15 connexions de Supabase est atteinte… ce n'est pas le code ») : on relance le travail une fois les autres CI terminées. Pour supprimer ce risque, il faudrait borner le pool de l'API en ligne, hors du périmètre de ce ticket (ELS-94 ne touche pas à la production).

Le test `deux séries lancées à la main tiennent ensemble sous la limite de Supabase` (nommé `deux CI tiennent…` avant ELS-117) (`api/src/db/start-database-for-tests.test.js`) lit `--test-concurrency` dans la commande `test` de `package.json`, seule source de ce nombre, et le multiplie par `TEST_POOL_SIZE` : si quelqu'un remonte la concurrence ou la taille du pool au point que deux CI dépassent 15, il échoue.

## Options écartées

- **Le relais en mode « transaction » (port 6543).** Il partage chaque connexion entre plusieurs clients, transaction par transaction : on pourrait ouvrir bien plus de connexions sans atteindre la limite. Mais il ne garde pas l'état d'une session : le `SET search_path` qui dirige chaque requête vers le schéma jetable ([ADR-0002](0002-tests-de-base-dans-un-schema-jetable.md)) peut ne plus valoir à la requête suivante, qui écrirait alors dans le schéma `public`, celui des vraies tables. Les requêtes préparées nommées n'y sont pas garanties non plus. Pour s'en servir, il faudrait préfixer chaque table par le schéma dans tout le SQL, ou ouvrir une transaction par test : un gros changement, un risque sur les vraies données, et des tests qui ne passeraient plus par le même mode que l'API en ligne. Une connexion par fichier suffit à tenir le budget : on l'écarte.
- **Une seule CI à la fois** (`concurrency` commun à toutes les branches dans `ci.yml`). GitHub ne garde qu'une exécution en attente par groupe : une troisième annulerait la deuxième, qui peut être celle de `main`, et la mise en ligne ne partirait pas. Écarté. (Essayé par ELS-117 sous une autre forme, une file sur le seul travail « API » avec `queue: max`, puis abandonné pour une base dans la CI : voir l'[ADR-0028](0028-base-postgresql-dans-la-ci-et-ports-de-bout-en-bout-reglables.md).)
- **Relancer automatiquement un test refusé.** Cela cacherait le problème au lieu de le borner. Écarté ; le bout en bout garde sa seule relance, pour la lenteur du réseau (ADR-0013).
- **PostgreSQL dans la CI** (conteneur de service de GitHub Actions). Il supprimerait la limite pour les tests, mais l'[ADR-0002](0002-tests-de-base-dans-un-schema-jetable.md) a choisi une seule base, celle de Supabase, pour ne pas maintenir deux versions de PostgreSQL. À reconsidérer si le budget redevient trop juste. (Choisi le 1er décembre 2026 par l'[ADR-0028](0028-base-postgresql-dans-la-ci-et-ports-de-bout-en-bout-reglables.md), ELS-117.)
- **Deux connexions par fichier.** Inutile aujourd'hui (aucun test n'en a besoin), et cela doublerait le budget d'une CI (6 + 2 = 8, plus de la moitié de 15).

## Conséquences

- **Durée** : la comparaison faite dans les mêmes conditions d'abord. Pendant les trois CI simultanées, l'étape `npm test` de l'API a pris 233 s avec l'ancien code (ELS-93), 233 et 273 s avec ce code ; le travail « API (lint et tests) » entier, 242 s avec l'ancien code, 243 et 286 s avec ce code. Pour repère, ce travail durait de 174 à 287 s sur les cinq dernières CI vertes avant ce ticket, dans des conditions variables. En CI, le nombre de fichiers lancés à la fois ne change pas (3 avant comme après). En local à 3 fichiers à la fois, 85 s avant et 90 s après (la file d'une seule connexion coûte peu : les requêtes d'un test se suivaient déjà). Sur un ordinateur à 8 cœurs, `npm test` passe d'environ 40 s (7 fichiers, 8 connexions) à environ 90 s : c'est le prix de ne plus prendre à soi seul la moitié des connexions de Supabase.
- Un futur test qui garderait une connexion (une transaction ouverte) tout en lançant une requête par le pool attendrait indéfiniment : avec une seule connexion, sa deuxième requête ne part jamais. Il échouerait par dépassement de temps. Dans ce cas, faire passer toutes ses requêtes par la connexion de la transaction, comme `withTransaction` le prévoit.
- L'import et la vérification des titres lancés à la main (`npm run stations:import`) gardent le pool par défaut de pg : à ne pas lancer pendant que deux CI tournent.
