# ADR-0028 : en CI, les tests de l'API passent un à la fois, et les ports du bout en bout se règlent

Date : 1er décembre 2026 (ELS-117). Statut : accepté. Complète l'[ADR-0024](0024-connexions-des-tests-bornees-sous-la-limite-de-supabase.md) (connexions des tests) et l'[ADR-0013](0013-tests-de-bout-en-bout-avec-playwright.md) (bout en bout).

## Contexte

L'ADR-0024 a borné chaque CI à 4 connexions sur les 15 du relais de Supabase (3 pour les tests de l'API, 1 pour le bout en bout), en comptant **deux CI en même temps**. Le 1er décembre 2026, quatre ou cinq agents poussent en même temps (refonte Atlas). Ce que la CI a montré ce jour-là, travail « API (lint et tests) » :

| Situation | Durée du travail « API » |
| --- | --- |
| Seul, ou presque (runs de 12 h 22 et 12 h 23) | 200 et 201 s |
| Deux à trois CI en même temps (11 h 16 à 11 h 31) | 504, 537 et 678 s |
| Le run de `main` de 11 h 20, au milieu de quatre autres | **échec** après 1137 s |

Deux défauts, sans rapport avec le code :

1. **La limite de connexions.** Cinq CI en même temps, c'est 5 × 3 = 15 connexions pour les seuls tests de l'API : la limite est atteinte avant même l'API en ligne. Un test échoue alors avec `EMAXCONNSESSION` (le message clair de l'ADR-0024).
2. **La lenteur.** Même sous la limite, plusieurs séries qui écrivent en même temps dans la même petite base de Supabase se ralentissent : 200 s seul, plus de 500 s à plusieurs. Un test qui dépasse son temps échoue.

Chaque échec demande une relance d'environ dix minutes, et un échec sur `main` bloque la mise en ligne (Render attend une CI verte).

En local, les tests de bout en bout utilisaient des ports fixes (3100 pour l'API, 4173 pour l'interface) : deux agents qui les lancent en même temps, chacun dans son dossier, se disputent ces ports, et le second échoue (`EADDRINUSE` ou `--strictPort`).

## Ce que dit GitHub Actions

Documentation officielle de `concurrency` (« Control the concurrency of workflows and jobs », lue le 1er décembre 2026) :

- `concurrency` peut se poser sur un **travail** seul (`jobs.<id>.concurrency`) : un seul travail du même groupe tourne à la fois.
- Le groupe vaut pour **tout le dépôt**, toutes branches et tous workflows confondus, si son nom est le même.
- Par défaut (`queue: single`), **un seul** travail peut attendre : quand un nouveau arrive, celui qui attendait est **annulé** et remplacé. C'est la limite citée par l'ADR-0024 pour écarter « une seule CI à la fois ».
- L'option **`queue: max`** garde **jusqu'à 100** travaux en attente, servis **dans l'ordre d'arrivée** ; au-delà de 100, les suivants sont annulés. Elle est interdite avec `cancel-in-progress: true`.

## Décision

### 1. Une seule file pour le travail « API » de toutes les CI

Dans `.github/workflows/ci.yml`, le travail « API (lint et tests) » reçoit :

```yaml
concurrency:
  group: api-supabase       # nom fixe, sans la branche : une file pour tout le dépôt
  cancel-in-progress: false # le travail en cours finit toujours
  queue: max                # jusqu'à 100 en attente, dans l'ordre d'arrivée
```

Les travaux « Interface » et « Bout en bout » n'ont pas de groupe : ils restent en parallèle. Le réglage d'ensemble ne change pas : deux pushes rapprochés sur **la même branche** annulent toujours le premier run entier, y compris son travail « API » s'il attendait son tour. C'est voulu : son résultat ne servirait plus.

Le test `les travaux API de toutes les CI passent un à la fois, sans en annuler aucun` (`api/src/db/start-database-for-tests.test.js`) lit `ci.yml` et échoue si l'un de ces trois réglages disparaît, ou si un groupe est ajouté aux deux autres travaux.

### 2. Les ports du bout en bout se lisent dans l'environnement

`e2e/support/environment.js` lit `E2E_API_PORT` et `E2E_WEB_PORT` (3100 et 4173 par défaut, inchangés). Une valeur qui n'est pas un port (lettres, 0, plus de 65535) arrête tout de suite les tests avec un message qui nomme la variable. Tout ce qui dépend des ports les reçoit de ce seul fichier : l'adresse de base du navigateur, l'API de test, `vite preview` et son relais `/api` (`API_PROXY_TARGET`). L'API ne vérifie pas l'origine des requêtes (pas de CORS : l'interface et `/api` ont la même adresse grâce au relais), il n'y a rien d'autre à régler. Mode d'emploi : `e2e/README.md`.

## Le calcul

### Connexions

| Qui | Avant (ADR-0024) | Après |
| --- | --- | --- |
| Tests de l'API | 3 par CI qui tourne | **3 au total**, une CI à la fois |
| Bout en bout | 1 par CI | 1 par CI (inchangé) |
| Deux CI en même temps | 8 | 3 + 2 = **5** |
| Cinq CI en même temps | 20 (au-dessus de 15) | 3 + 5 = **8** |
| Reste pour l'API en ligne, avec cinq CI | aucun | **7** |

Le risque chiffré par l'ADR-0024 (CI + API en ligne à son maximum de 10 = 18) ne grandit plus avec le nombre de CI : il faudrait encore plus de 7 requêtes simultanées sur l'API en ligne, pendant cinq CI, pour l'atteindre. Le supprimer demande toujours de borner le pool de l'API en ligne, hors de ce ticket.

### Durée

Seul, le travail « API » dure environ 200 s. Avec cinq CI poussées ensemble, le dernier attend les quatre autres : environ 4 × 200 = 800 s d'attente, plus ses 200 s, soit **environ 17 minutes**. Sans la file, les cinq tournaient ensemble en 500 à 680 s chacun, **avec des échecs** à relancer (dix minutes de plus chacun, et un nouveau risque d'échec). La file est plus lente pour le dernier arrivé dans le meilleur cas, mais elle ne perd plus de run. Le temps passé à attendre ne coûte pas de minutes de GitHub Actions : un travail en attente n'occupe pas de machine.

Les travaux « Interface » (environ 45 s) et « Bout en bout » (environ 150 s) ne changent pas : une PR qui ne touche pas à l'API a ses deux autres réponses aussi vite qu'avant.

### Premier essai en CI, le 1er décembre 2026

Trois CI du même commit, poussées sur trois branches à quelques secondes d'écart (12:41 UTC) :

| Run | Branche | Travail « API » (UTC) | Résultat |
| --- | --- | --- | --- |
| 46648695114 | branche du ticket | 12:41:50 → 12:47:23 | réussi |
| 46648713592 | `els-117-preuve-file-a` | 12:47:26 → 13:08:49 | échoué : 115 tests sur 393 en `ECHECKOUTTIMEOUT` |
| 46648713607 | `els-117-preuve-file-b` | 13:08:52 → 13:27 | annulé à la main, pour libérer la base |

**La file a fait ce qu'on attendait d'elle** : chaque travail « API » a démarré trois secondes après la fin du précédent, aucun n'a été annulé par la file, aucun `EMAXCONNSESSION`. « Interface » et « Bout en bout » ont tourné tous les trois en même temps, dès 12:41.

**L'échec du deuxième ne vient pas de la file**, mais de tests qui ne passaient pas par elle. `ECHECKOUTTIMEOUT` veut dire que le relais de Supabase n'a pas trouvé de connexion libre en 15 secondes : ses 15 connexions étaient prises ailleurs. Le travail « API » de la PR #76 (run 46649129158, 12:57:41 → 13:26:41) tournait en même temps : sa branche partait de l'ancien `main`, sans la file. Les lenteurs commencent dès 12:47, avant lui : des séries lancées à la main par d'autres agents (tests de l'API ou de bout en bout) chargeaient sans doute aussi la base. Ce sont les deux cas que les conséquences ci-dessous laissaient hors de la file. Le même après-midi, Supabase a prévenu que le projet avait épuisé son budget d'accès au disque (« Disk IO budget ») : au-delà, la base est ralentie exprès, et chaque requête garde sa connexion plus longtemps. Toutes ces séries lancées en même temps ont usé ce budget, et ce ralentissement aggrave à son tour le manque de connexions. La file limite ce que les CI consomment ; elle ne protège pas la base de ce qui tourne hors d'elle.

## Options écartées

- **`concurrency` sans `queue: max`** (le réglage par défaut). Avec trois CI, la deuxième, qui attend, est annulée à l'arrivée de la troisième. Si la deuxième est celle de `main`, la mise en ligne ne part pas. Un nouveau push remplace de toute façon l'ancien sur une **même** branche (c'est déjà le rôle du groupe d'ensemble), mais pas entre **branches différentes** : chaque branche a besoin de son résultat. Écarté : c'est exactement la perte de run que le ticket interdit.
- **Un groupe par branche, et moins de connexions** (`--test-concurrency=1`). Une CI ne prendrait plus qu'une connexion pour l'API, cinq CI en prendraient 10 : sous 15, mais de justesse avec l'API en ligne, et sans régler la lenteur, qui vient de plusieurs séries qui écrivent en même temps dans la même base. Chaque série serait aussi plus longue, même seule (un fichier à la fois au lieu de trois). Écarté.
- **Relancer automatiquement après `EMAXCONNSESSION` seulement.** Cela rattraperait la limite de connexions, mais pas les dépassements de temps, et ferait payer à chaque CI une deuxième série complète pendant les heures chargées, ce qui charge encore plus la base. L'ADR-0024 l'avait déjà écarté pour une autre raison : cela cache le problème au lieu de le borner. Écarté.
- **La combinaison** (file plus relance). La file suffit : une seule série de l'API à la fois, à 3 connexions, ne peut plus atteindre la limite à elle seule. Une relance n'ajouterait que de la complexité.
- **PostgreSQL dans la CI**, au lieu de Supabase. Toujours écarté par l'[ADR-0002](0002-tests-de-base-dans-un-schema-jetable.md) (une seule base à maintenir), à reconsidérer si la file devient trop longue.
- **Mettre le bout en bout dans la même file.** Il ne prend qu'une connexion et met environ 150 s : le mettre en file ralentirait toutes les PR pour un gain de 1 connexion par CI. Le ticket demande qu'il reste en parallèle.
- **Des ports tirés au hasard pour le bout en bout.** Plus rien à choisir, mais un échec ne se rejoue plus à l'identique, et il faudrait vérifier que le port tiré est libre. Des ports choisis, avec les valeurs habituelles par défaut, suffisent : chaque agent prend les siens.

## Conséquences

- Une PR attend parfois quelques minutes son résultat « API » quand d'autres CI tournent. L'onglet « Actions » de GitHub montre alors le travail « API (lint et tests) » en **attente**, pas en échec.
- Le run de `main` après une fusion attend son tour comme les autres : la mise en ligne peut partir quelques minutes plus tard, mais elle ne saute plus.
- Au-delà de **100** travaux « API » en attente, les suivants seraient annulés. Avec un seul développeur et quelques agents, on en est loin.
- Si quelqu'un renomme le groupe avec la branche (`api-${{ github.ref }}`), retire `queue: max` ou passe `cancel-in-progress` à `true`, le test lu plus haut échoue.
- Deux séries de bout en bout lancées **dans le même dossier** se gêneraient encore (même dossier `web/dist`, même rapport `playwright-report/`) : les ports réglables servent à deux dossiers différents, un par worktree, ce qui est le cas des agents.
- Les commandes à la main qui touchent la base (`npm test` dans `api/` sur son ordinateur, l'import) ne passent pas par la file : elles comptent toujours dans les 15 connexions, comme le dit l'ADR-0024. Le premier essai l'a montré : avec plusieurs agents qui testent en même temps sur leur ordinateur, une CI peut encore échouer.
- Une branche créée avant la fusion de ce réglage garde l'ancien `ci.yml` : sa CI ne rejoint la file qu'une fois mise à jour depuis `main`. Jusque-là, elle charge la base en même temps que la file, comme la PR #76 lors du premier essai.
