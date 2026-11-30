# ADR-0023 : les titres en cours des stations « donne ses titres » sont demandés dès l'ouverture d'un écran, par la route du lecteur, avec une limite par visiteur

Date : 30 novembre 2026 (ELS-90). Statut : accepté ; le réglage `trust proxy` de la décision 4 est **remplacé par l'[ADR-0025](0025-adresse-du-visiteur-derriere-les-relais-de-render.md)** (ELS-93, 1er décembre 2026 : un nombre fixe de relais, `TRUST_PROXY_HOPS`, et le contrôle d'`express-rate-limit` rétabli). Remplace le point « Pas de lecture à l'ouverture d'un écran » de l'[ADR-0010](0010-titre-releve-pendant-l-ecoute.md) (décision 1) ; tout le reste de l'ADR-0010 tient.

## Contexte

Le moment « waouh » d'Aminata (PRD, section 3) : « elle ouvre Dakar, voit sept radios en direct avec leurs morceaux en cours, touche une station et le son arrive ». Depuis l'ADR-0010, un titre n'est relevé que pendant l'écoute : le tableau du direct affiche « titre indisponible » pour toute station que personne n'a écoutée dans les 5 dernières minutes, c'est-à-dire presque toutes.

L'ADR-0010 avait écarté la lecture à l'ouverture d'un écran pour deux raisons : **des dizaines de flux à ouvrir à chaque visite**, et **un écran qui attendrait jusqu'à 5 secondes**. Depuis ELS-89 ([ADR-0022](0022-test-des-titres-a-l-import.md)), la base sait quelles stations donnent leurs titres (`stations.gives_titles`) : environ un tiers. On peut donc ne relire que celles-là, et ne plus faire attendre l'écran.

C'est une **exception au gel des fonctionnalités**, demandée par Gabriel le 30 novembre 2026 (`docs/prd.md`, écart n° 15 ; `CONTRIBUTING.md`, section « Gel »).

**Choix de Gabriel (30 novembre 2026)** :

- sur téléphone, les titres apparaissent sur le tableau du direct d'un lieu et sur la page d'un thème ;
- sur ordinateur, dans le menu « Radio » de la page Lieux, chaque radio montre son titre à côté de son nom quand il est frais (« Cool FM — Fela Kuti - Zombie », prévu depuis ELS-80) ; aucun nouvel élément à l'écran ;
- l'ordre des radios ne bouge jamais : les titres s'ajoutent sur place.

Contraintes qui ne changent pas : jamais de faux titre (classification stricte et règle des 5 minutes de l'ADR-0010) ; une lecture par station toutes les 25 secondes au plus ; 10 lectures de flux simultanées au plus sur tout le serveur, la onzième recevant la valeur en base.

## Décision

### 1. L'écran s'affiche tout de suite, puis chaque titre arrive dès qu'il est lu

L'écran se dessine avec ce que l'API a en base, sans attendre aucun flux. Puis l'interface demande, **une seule fois à l'ouverture**, le titre en cours de chaque station qui :

- **donne ses titres** (`givesTitles === true`) : jamais une station « non » (`false`) ni « pas encore testée » (`null`) ;
- **n'a pas déjà un titre frais** dans la réponse de l'écran (la règle des 5 minutes est appliquée par le serveur).

Chaque titre reçu s'ajoute à sa ligne (ou à son option du menu « Radio »), sans recharger la page et sans changer l'ordre. Une réponse sans titre, une erreur ou un refus (429) n'affichent rien : la station garde son « Titre indisponible » (téléphone) ou son nom seul (menu de l'ordinateur).

C'est le crochet `web/src/hooks/use-live-titles.js`, partagé par `PlaceBoardPage.jsx`, `ThemePage.jsx` et `PlacesDesktop.jsx`. Il reçoit la liste des stations affichées et rend la même liste, dans le même ordre, avec les titres arrivés.

### 2. La route du lecteur est réutilisée, pas de route par lot

Chaque titre est demandé à `GET /api/stations/:id/now-playing`, la route du lecteur (ADR-0010), sans aucun changement de son contrat (`{ stationId, title, readAt }`).

**Pourquoi, plutôt qu'une route qui relirait toutes les stations d'un lieu d'un coup :**

- **chaque titre arrive dès qu'il est lu**, indépendamment des autres. Une route par lot répondrait quand le flux le plus lent aurait répondu (jusqu'à 5 secondes), ou demanderait une réponse en flux continu, plus difficile à écrire et à tester ;
- **les protections existent déjà et s'appliquent telles quelles** : cache de 25 secondes par station (deux visiteurs qui ouvrent Dakar ne lisent chaque flux qu'une fois), lecture partagée, 10 lectures simultanées au plus sur le serveur (la onzième reçoit la valeur en base, sans attendre) ;
- **aucune nouvelle route** à sécuriser, documenter et tester ; la règle « jamais de faux titre » reste à un seul endroit.

**L'API dit quelles stations donnent leurs titres** : `givesTitles` (`true`, `false` ou `null`) est ajouté à chaque station des réponses qui listent des stations : `GET /api/places/:id/stations` (tableau du direct sur téléphone, menu « Radio » sur ordinateur), `GET /api/places/random` (même forme) et `GET /api/themes/:slug/stations`. Aucune migration : la colonne existe depuis ELS-89 (migration 005).

### 3. Côté navigateur : quatre demandes à la fois, soixante au plus, et arrêt en quittant l'écran

- **4 demandes en même temps au plus** (`MAX_PARALLEL_TITLE_REQUESTS`) : un lieu riche ne lance pas trente demandes d'un coup ; dès qu'une réponse arrive, la station suivante est demandée.
- **60 titres au plus par passe** (`MAX_TITLES_PER_PASS`), les premiers dans l'ordre de l'écran. Lié à la limite par visiteur (section 4, 300 par minute) : les demandes coupées en quittant un écran ont déjà été comptées par le serveur, donc on peut changer quatre fois de lieu en une minute et le lecteur garde de quoi relire son titre toutes les 30 secondes. Les deux nombres sont reliés par un commentaire de chaque côté (`use-live-titles.js`, `now-playing-rate-limit.js`).
- **Arrêt en quittant l'écran** : un `AbortController` coupe les demandes en cours, et aucune autre ne part. Un nouveau lieu ou un nouveau thème relance une passe ; un titre de l'ancienne liste n'est jamais montré dans la nouvelle.

### 4. Une limite par visiteur sur la route du titre en cours

La route est publique et peut faire ouvrir un flux par l'API. Elle reçoit désormais plus de demandes qu'avant. **Au plus 300 demandes par minute et par adresse IP** (`middlewares/now-playing-rate-limit.js`, `express-rate-limit`, déjà utilisé pour la connexion). Une demande coupée en quittant un écran a déjà été comptée : avec 60 titres par écran, quatre changements de lieu complets tiennent dans la minute, plus le lecteur (une demande toutes les 30 secondes), et des visiteurs qui partagent une adresse (wifi d'école, de café) ne se bloquent pas entre eux. C'est une protection contre un script qui demanderait en boucle, pas la barrière du serveur. *Corrigé après relecture (30/11/2026) : la première version permettait 120 demandes ; deux ou trois changements de lieu en une minute privaient alors le lecteur de titre (429).* Au-delà : **429** dans le format d'erreur commun (« Trop de demandes de titres. Réessaie dans une minute. »), avec les en-têtes `RateLimit-Policy`, `RateLimit` et `Retry-After`. La limite est branchée **avant la validation** : une demande mal formée compte aussi. Elle ne touche que cette route.

**L'adresse IP derrière les relais de Render (`trust proxy`)** — *remplacé par l'[ADR-0025](0025-adresse-du-visiteur-derriere-les-relais-de-render.md) (ELS-93) : le texte ci-dessous décrit le réglage d'ELS-90, gardé pour l'historique.* : en ligne, le navigateur appelle `/api/…` sur le site statique, que Render réécrit vers l'API ; la connexion qui arrive à Express vient du dernier relais, la même pour tous les visiteurs. Sans réglage, tous les visiteurs partageraient un seul compteur et se bloqueraient entre eux. `app.set('trust proxy', true)` fait lire à Express l'adresse du visiteur dans la **première** entrée de l'en-tête `X-Forwarded-For` (`req.ip`).

- **Pourquoi `true` et pas un nombre de relais** : le nombre de relais entre le navigateur et l'API (réécriture du site statique, puis répartiteur de Render) n'est pas documenté et ne peut pas être vérifié depuis la CI. Un nombre trop petit ferait partager le compteur à tous les visiteurs (des 429 pour tout le monde) ; `true` ne risque pas ce blocage.
- **Limite connue, assumée** : la première entrée de `X-Forwarded-For` peut être écrite par le client lui-même. Un script peut donc changer d'adresse à chaque demande et passer la limite. Elle freine l'usage abusif ordinaire ; **la vraie barrière du serveur reste celle de l'ADR-0010** (10 lectures simultanées au plus, une lecture par station toutes les 25 secondes), qui ne dépend d'aucune adresse. `req.ip` ne sert à rien d'autre : aucune autorisation n'en dépend. Le contrôle d'`express-rate-limit` qui refuse `trust proxy: true` est coupé exprès, dans ce seul limiteur. La limite des échecs de connexion, elle, compte toujours par e-mail (ADR-0004).
- **Autres en-têtes crus par ce réglage** : `trust proxy` fait aussi croire `X-Forwarded-Proto` et `X-Forwarded-Host`, donc `req.secure`, `req.protocol` et `req.hostname`. Sans effet aujourd'hui : aucun code ne les lit, et le cookie de session a `secure: true` écrit en dur (`config/session.js`), quel que soit `req.secure`. Tout code futur qui s'en servirait devra se souvenir qu'un client peut les écrire.
- **Un nombre fixe de relais, plus tard** : le nombre de relais de Render sera mesuré après la mise en ligne (en lisant `X-Forwarded-For` reçu par l'API). Un ticket de suivi passera alors `trust proxy` à ce nombre, qui ne croit que les entrées ajoutées par les relais de Render, et rétablira le contrôle d'`express-rate-limit`.
- **À vérifier en ligne après la mise en ligne** (ADR-0018) : une demande à `/api/stations/<id>/now-playing` renvoie un en-tête `RateLimit` dont le compte baisse de 1 à chaque demande du même poste, et repart de 300 depuis un autre réseau (téléphone en 4G, par exemple). Si deux réseaux différents partagent le même compte, `X-Forwarded-For` n'est pas transmis comme prévu, et la limite est à revoir.

### 5. Une seule passe à l'ouverture, pas de relecture périodique

Les titres de l'écran ne sont pas relus ensuite : seul le lecteur relit le titre de la radio écoutée, toutes les 30 secondes (ADR-0011, inchangé). Un titre affiché peut donc vieillir sur un écran resté ouvert, comme avant ce ticket ; il redevient frais au prochain passage sur l'écran. Une relecture périodique de tout l'écran multiplierait les lectures de flux pour des stations que personne n'écoute : à reprendre après le 14 décembre si le besoin se montre.

## Options écartées

- **Une route par lot** (`GET /api/places/:id/now-playing`) : voir la décision 2. Elle ferait attendre le titre le plus rapide derrière le plus lent, et doublerait les protections à écrire.
- **Relire toutes les stations d'un écran**, « non » et « pas encore testées » comprises : deux tiers de flux ouverts pour rien, ce que l'ADR-0010 voulait éviter.
- **Mettre en tête les stations qui ont un titre** : refusé par Gabriel ; l'ordre ne bouge jamais, une ligne qui saute pendant qu'on la vise est pénible.
- **Un nouvel élément à l'écran sur ordinateur** (une liste à côté du menu « Radio ») : refusé par Gabriel ; le titre s'écrit dans l'option du menu, déjà prévue.
- **Compter par une empreinte du navigateur ou un cookie** : rien n'empêche un script de les changer non plus, et un cookie ajouterait une donnée personnelle sans gain.
- **Un nombre fixe de relais pour `trust proxy`** : voir la décision 4.

## Conséquences

- **Le moment « waouh » est tenu** pour les stations qui donnent leurs titres : en ouvrant un lieu, sans rien écouter, on voit ce qui passe, chaque titre arrivant en une à cinq secondes. Les stations « non » et « pas encore testées » restent « titre indisponible », comme avant.
- **Plus de lectures de flux** : une visite d'un lieu en déclenche au plus une par station « oui » sans titre frais, au plus une toutes les 25 secondes par station pour l'ensemble des visiteurs, 10 à la fois sur le serveur. Les radios reçoivent une connexion courte de plus par visite.
- **Une station « oui » qui ne donne plus de titre** reste « oui » jusqu'au prochain test (30 jours, ADR-0022) : elle est demandée à chaque ouverture, et la réponse vide n'affiche rien. Rien de faux ne s'affiche ; seul un flux est ouvert pour rien.
- **Le lecteur ne change pas de comportement** (`use-now-playing.js`) : il partage seulement la route, son cache et sa limite.
- **Plus de titres lisibles, donc plus de liens « Chercher ce titre »** quand ELS-82 sera fait.
- **Sur ordinateur, un titre long est coupé** par la largeur du menu « Radio » (il se lit en entier dans la liste ouverte du menu) : aucun changement de mise en page dans ce ticket.
- **Le compteur par visiteur vit en mémoire** et repart à zéro au redémarrage, comme celui de la connexion.
