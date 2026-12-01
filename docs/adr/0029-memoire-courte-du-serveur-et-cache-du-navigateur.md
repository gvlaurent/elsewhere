# ADR-0029 : une mémoire courte dans le serveur pour les lieux et les thèmes, et un cache du navigateur pour les fichiers du site

Date : 1er décembre 2026 (ELS-119). Statut : accepté. Complète l'[ADR-0003](0003-hebergement-sur-render.md) (hébergement chez Render), l'[ADR-0007](0007-lieux-et-tableau-du-direct.md) (lieux et tableau du direct) et l'[ADR-0013](0013-tests-de-bout-en-bout-avec-playwright.md) (en-têtes de `render.yaml` rejoués par les tests).

## Contexte

Mesures du 1er décembre 2026 sur la préproduction (lectures seulement) :

| Demande | 1re fois | 2e fois |
| --- | --- | --- |
| Page et fichiers du site (~120 Ko compressés) | 0,3 s | 0,3 s |
| `GET /api/health` | 0,8 s | — |
| `GET /api/places` | 7,5 s | 0,5 s |
| `GET /api/places/:id/stations` | 2,1 s | 0,75 s |

Trois causes :

1. **L'API gratuite de Render s'endort** après un moment sans visite ; son réveil prend 30 à 60 s. Passer en offre payante est une décision de Gabriel, hors de ce ticket.
2. **Le premier accès à la base est lent** : ouvrir une connexion vers Supabase coûte cher (réseau, chiffrement, mot de passe), et Supabase ralentit la base quand son budget d'accès disque est épuisé. Or les lieux et les thèmes changent presque jamais (un import de temps en temps), mais étaient relus à chaque visite.
3. **Le navigateur revérifie les fichiers du site à chaque visite** (`max-age=0`), alors que le nom de chaque fichier de `/assets/` porte une empreinte que Vite change à chaque version.

Mesure locale avant ce ticket (base PostgreSQL jetable sur la machine, 196 lieux, 1 960 stations) : le premier `GET /api/places` après démarrage prend environ 20 ms, les suivants 5 ms ; un `SELECT 1` seul coûte 13 ms la première fois, 0,5 ms ensuite. Le premier appel paie donc bien l'ouverture de la connexion, et ce coût est bien plus grand vers Supabase.

## Décision

### 1. Une mémoire courte dans le serveur (`api/src/services/memo-cache.js`)

- **La couche service décide** (règle des couches, `docs/architecture.md` : le contrôleur ne décide aucune règle). La mémoire est créée une fois par application et rangée dans `app.locals.memoCache`, comme le pool `db` ; le contrôleur la passe au service. `listPlaces` et `listThemes` décident ce qui est gardé et la forme des clés (`places:<thème>`, `places:` sans thème, `themes`). Sans mémoire fournie (tests des services, commandes), ils relisent la base à chaque appel. Le contrôleur ne fait que poser l'en-tête et répondre ; la valeur de l'en-tête vit dans `api/src/config/cache-control.js`.
- `GET /api/places` (une clé par thème, « sans thème » compris) et `GET /api/themes` sont gardés **5 minutes** (`MEMO_TTL_MS`, une seule source). Un import ou une station masquée se voient au plus 5 minutes plus tard : c'est acceptable pour des listes qui changent quelques fois par mois.
- **Une erreur n'est jamais gardée** : la demande suivante réessaie. Un thème inconnu lève sa 404 dans le service avant d'atteindre la mémoire, la réponse reste la même.
- **Deux demandes simultanées, mémoire vide, ne font qu'une lecture** : la seconde attend la promesse de la première (au réveil, plusieurs visiteurs arrivent souvent ensemble).
- **Ce qui reste lu à chaque demande** : le tableau du direct, les stations d'un thème, le tirage au hasard, le titre en cours, les moments, le passeport, tout ce qui dépend du membre. Les titres doivent être frais : jamais de faux titre.
- **Pas de limite de taille** : les clés viennent de la liste fermée des thèmes (12 clés au plus) ; un thème inventé est refusé (404) avant d'atteindre la mémoire et n'y crée aucune clé. Un test le vérifie : après « sans thème », les 11 thèmes et trois thèmes inventés, la mémoire a exactement 12 clés.
- **Une seule instance suffit** : Render ne fait tourner qu'un processus de l'API. Une mémoire dans le processus est donc partagée par tous les visiteurs. Avec plusieurs instances, chacune aurait sa mémoire, et deux visiteurs pourraient voir pendant 5 minutes deux versions différentes ; il faudrait alors un cache partagé (Redis), que rien ne justifie aujourd'hui.
- **Pas de librairie** : le module fait une quarantaine de lignes, testé avec une horloge simulée. `lru-cache` ou Redis apporteraient une limite de taille et un partage entre instances dont on n'a pas besoin.

### 2. Un cache d'une minute dans le navigateur pour ces deux réponses

`Cache-Control: public, max-age=60` sur les réponses réussies de `GET /api/places` et `GET /api/themes`. Sans risque pour le filtre par thème : le thème est dans l'adresse (`?theme=jazz`), et le navigateur range chaque adresse à part. Sans risque pour la vie privée : la réponse ne dépend ni du compte ni d'un cookie. Une erreur ne porte pas cet en-tête. Une minute seulement : au-delà, l'utilité est faible (la mémoire du serveur répond déjà vite) et une nouveauté mettrait plus longtemps à apparaître.

### 3. La connexion à la base ouverte dès le démarrage

`server.js` lance `warmUpDatabase` (`SELECT 1`) sans l'attendre : la mise à l'écoute n'est pas retardée, et si la base est absente, un avertissement est écrit, le serveur reste debout. Limite connue : si la première demande arrive avant la fin de cette requête, le pool ouvre une seconde connexion pour elle ; le gain vaut surtout pour les visiteurs qui arrivent juste après le démarrage. Le pool de `pg` referme une connexion inactive au bout de 10 s : après un long silence, la demande suivante rouvre une connexion, mais la mémoire du serveur lui évite alors la lecture des lieux.

### 4. Le cache du navigateur pour les fichiers du site (`render.yaml`)

- `/assets/*` : `public, max-age=31536000, immutable` (un an, jamais revérifié). Une nouvelle version porte d'autres noms de fichiers. Un test de bout en bout vérifie que chaque fichier de `/assets/` chargé par l'application a bien une empreinte dans son nom.
- `/` et `/index.html` : `no-cache` (gardés, mais revérifiés avant usage) : la page donne les noms des fichiers de la version en ligne.
- Les adresses profondes (`/lieux`, `/passeport`…) n'ont pas de règle : elles gardent la valeur par défaut de Render (`max-age=0`, mesurée le 01/12/2026), qui revient au même.
- **Les chemins des règles ne se chevauchent jamais pour un même en-tête.** La documentation de Render (pages *Static Site Headers*, *Redirects and Rewrites* et *Blueprint YAML Reference*, lues le 1er décembre 2026) ne dit ni quelle règle gagne quand deux règles posent le même en-tête sur une adresse, ni si les règles visent l'adresse demandée ou l'adresse réécrite. D'où des chemins séparés plutôt qu'un `/*` en `no-cache` corrigé par `/assets/*` ; un test vérifie qu'aucune adresse type ne reçoit deux fois le même en-tête. La vérification en ligne (`npm run verifier:en-ligne`) contrôle le résultat réel : `Cache-Control` exact sur `/` et sur un fichier de `/assets/`, et revérification de `/passeport`.

### 5. Le message de réveil dans l'interface

Si `GET /api/places` n'a pas répondu après 3 s, la carte (ordinateur) ou la liste (téléphone) dit « Le serveur se réveille, ça peut prendre jusqu’à une minute… », dans une région `role="status"`. Le texte et le délai sont écrits une fois (`web/src/hooks/use-loading-message.js`). Une vraie erreur garde le message d'ELS-69.

## Conséquences

- Les réponses de l'API ne changent pas (même forme, mêmes codes) ; seuls leur vitesse et l'en-tête `Cache-Control` des deux listes changent. Aucune migration, aucune variable d'environnement.
- Les règles de `render.yaml` ne s'appliquent qu'après la **synchronisation du blueprint** dans Render (voir `docs/mise-en-production.md`).
- Le réveil de l'API gratuite reste lent (30 à 60 s) : seul le passage en offre payante le supprime. Le message de réveil le rend compréhensible.
- À mesurer en préproduction après la fusion : `GET /api/places` deux fois, les en-têtes de `/` et d'un fichier de `/assets/`, le message de réveil après une longue inactivité.
