# ADR-0027 : carte Atlas de l'ordinateur, une ville se choisit et s'écoute d'un clic

Date : 1er décembre 2026 (ELS-98, sous-ticket de la refonte Atlas ELS-95). Statut : accepté, codé. Complète l'[ADR-0026](0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) (section 1 : « on touche une ville pour l'écouter ») sur ordinateur. Remplace en partie l'[ADR-0017](0017-carte-des-lieux-sur-ordinateur-et-entree-a-chaque-visite.md) (la carte en pixels et son point qui choisit un lieu dans le menu) et l'[ADR-0019](0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md) (section « un point par case de la grille » et points hors de l'ordre de tabulation). Les ondes animées du point (ELS-83) disparaissent.

## Contexte

Depuis ELS-97, la carte occupe la gauche de l'écran d'ordinateur, mais elle reste celle d'ELS-80 : une carte en pixels, un point par case de 3 degrés, et un clic sur un point **choisit seulement le lieu** dans le menu « Lieu » ; c'est le bouton « Écouter » qui lance le son. Les points sont hors de l'ordre de tabulation : au clavier, on passe par les menus.

Le ticket ELS-98 demande, sur la maquette `docs/design/atlas/ecran-principal.html` :

- un fond papier et des terres en pointillé ;
- un clic (ou Entrée) sur une ville qui **la choisit, lance une de ses radios et montre la vue Écoute** ;
- des villes toutes atteignables au clavier ;
- un point groupé, avec un compteur, pour les villes trop proches (seuil d'environ 12 px à l'écran) ;
- un cercle en pointillé magenta pour une ville déjà tamponnée (membre connecté) ;
- l'heure locale du fuseau de la ville, et une légende.

Quatre contraintes encadrent les choix : une seule projection, pour que les villes tombent sur leur pays ; le son part **dans le clic**, jamais après une attente (règle de Safari, [ADR-0011](0011-lecteur-unique-son-direct-et-moment-en-attente.md)) ; aucune route ni table nouvelle ; aucune nouvelle librairie.

## Décision

### 1. Une seule projection, celle de la carte existante

La projection reste celle de `web/src/map/world-map-grid.js` : **équirectangulaire** (la longitude va de gauche à droite et la latitude de haut en bas, à pas égal), de -180° à 180° et **de 81° N à 57° S**. La maquette `atlas-map.svg` utilise 80° N à 58° S ; on garde les bornes du code, déjà testées (chaque lieu de départ dans son pays). Un degré de décalage ne se voit pas, et changer les bornes aurait déplacé la carte en pixels du téléphone, qui reste jusqu'à ELS-110.

Le module gagne une seconde grille, `LAND_DOTS_GRID` (cases de 1,5 degré, 240 × 92, mêmes bornes), et `MAP_ASPECT_RATIO` (360 sur 138). Les tests vérifient que les deux grilles ont les mêmes bornes et que chaque lieu de départ tombe sur un point de terre du nouveau fond.

### 2. Le fond : un pointillé généré, posé en masque CSS

`atlas-map.svg` n'est **pas** repris : sa couleur est écrite en dur (`#8FA5B0`), ses points sont décalés au hasard et ses bornes diffèrent. `web/scripts/build-pixel-art.js` (lancé à la main, à partir de Natural Earth) écrit désormais aussi `web/src/assets/atlas/land-dots.svg` : un point par case de 1,5 degré dont le centre est sur la terre, avec la même fonction que la carte en pixels.

Le fichier n'a **aucune couleur** : il sert de **masque** (`mask-image`, et `-webkit-mask-image` pour Safari) sur un fond de la couleur du jeton `--pointille-carte`. Chaque point est un trait de longueur nulle à bouts ronds (`M x y h0`) : 85 Ko, 16 Ko une fois compressé.

La carte prend **toute la hauteur libre** de sa zone (une boîte `container-type: size`), à ses proportions, centrée, **jamais rognée ni déformée** : elle touche les bords de sa zone en largeur ou en hauteur. La barre « Lieux en direct » reste dessous jusqu'à ELS-99.

### 3. Le son dans le clic : les radios d'une ville sont lues d'avance

`GET /api/places` ne donne pas les radios d'un lieu : il faut `GET /api/places/:id/stations` avant de pouvoir appeler `player.play()`. Or un `play()` lancé après une attente est refusé par Safari (Mac et iPhone).

- **Lecture d'avance** (`web/src/map/use-place-boards.js`) : dès que le clavier s'arrête sur une ville, ou que la souris s'y arrête **120 ms** (`HOVER_PREFETCH_DELAY_MS`), ses radios sont demandées, une seule fois, et gardées en mémoire 5 minutes (la liste d'un lieu peut changer). Le menu « Radio » lit le même cache. Le délai de la souris évite une tempête de requêtes : une souris qui traverse l'Europe passe sur des dizaines de villes en une seconde, et le minuteur est annulé si elle quitte la ville avant (relecture d'ELS-98). Le focus du clavier, geste délibéré, demande tout de suite.
- **Clic, radios prêtes** : la **première radio** de la ville joue dans le clic même (même choix que le bouton « Écouter »), puis la colonne passe à la vue Écoute.
- **Clic, radios pas encore arrivées** (clic dans les quelques dixièmes de seconde après l'arrivée sur la ville) : la ville est choisie, **aucun son ne part**, et l'étiquette dit « Clique encore pour écouter. » (annoncé aussi au lecteur d'écran ; devenu « Choisis-la encore pour écouter. » avec ELS-99, pour valoir aussi au clavier et dans la recherche) ; le clic suivant joue. **Jamais de `play()` après une attente**, même si Chrome le tolérerait. La colonne **ne change pas de vue** : elle continue de montrer ce qui joue (ou rien), plutôt qu'une vue Écoute qui dirait « Choisis une ville » alors qu'une ville est choisie, ou qui montrerait l'ancienne ville (relecture d'ELS-98).
- **Clic, radios lues mais aucune en direct** : l'étiquette dit « Aucune radio en direct ici pour l'instant. », sans son ni changement de vue.
- **Les radios ne peuvent pas être lues** : le message d'erreur existant (`LoadError` sous la carte, avec « Réessayer »).
- **La ville joue déjà** : rien n'est relancé.

### 4. Clavier : un seul arrêt de Tab, puis les flèches

Deux cents arrêts de Tab rendraient la page inutilisable. La carte n'a donc **qu'un seul arrêt** (technique du « tabindex itinérant » : un seul point a `tabIndex` 0, les autres -1), sur la ville choisie ou la première d'ouest en est. Puis (`web/src/map/map-keyboard.js`, fonction pure) :

- **Droite, Gauche** : la ville suivante ou précédente d'ouest en est ;
- **Haut, Bas** : la plus proche à l'écran dans cette direction, d'abord dans un cône de 45° autour de la verticale ;
- **Début, Fin** : la première, la dernière ;
- **une lettre** : la ville suivante dont le nom commence par elle (accents ignorés) ;
- **avec Ctrl, Cmd ou Alt** : la carte laisse la touche au navigateur (Ctrl+R, Cmd+L, Alt+←) ;
- **Entrée** ou **Espace** : écouter.

Chaque ville est un vrai `<button>`, nommé « Séoul, Corée du Sud, 24 radios », avec une aide (`aria-describedby`) qui explique les touches. Le focus d'une ville ouvre son info-bulle et lit ses radios d'avance : Entrée joue alors aussitôt. Les menus restent le second chemin jusqu'à ELS-99. L'exception « équivalent » de l'ADR-0019 n'est plus nécessaire.

### 5. Regroupement par les centres, recalculé à la taille de la carte

`clusterPlaces` (`web/src/map/map-markers.js`, fonction pure) projette chaque ville **en pixels sur la carte telle qu'elle est affichée** (taille lue par `ResizeObserver`, `hooks/use-element-size.js`). Chaque ville commence seule ; tant que les deux groupes les plus proches ont leurs **centres à moins de 12 px**, on les réunit, et le centre du groupe devient le milieu de ses villes. À la fin, **deux points sont toujours à au moins 12 px**.

Un point groupé est un bouton « 4 villes : Bruxelles, Paris, Luxembourg, Amsterdam » avec une pastille qui compte les villes. Son clic ouvre une **petite liste de vrais boutons** (une ville par bouton, avec drapeau, heure et radios) : le focus va sur la première ville, les flèches haut et bas passent d'une ville à l'autre, **Échap ferme et rend le focus au point**, un clic ou un focus ailleurs la ferme. Choisir une ville dans la liste fait comme un clic sur elle. Plus la fenêtre est large, plus les villes se séparent.

### 6. Villes déjà tamponnées

Pour un membre connecté seulement, `web/src/map/use-stamped-places.js` lit ses moments par la route existante `GET /api/moments`, et marque les villes par **(code pays, nom du lieu)** : un moment ne garde pas l'identifiant du lieu, seulement une copie de son nom et de son pays (`docs/donnees.md`). Limite connue : deux lieux du même nom dans le même pays seraient tamponnés ensemble ; cela n'arrive pas avec une capitale par pays.

Pour qu'une ville passe en pointillé **sans recharger la page** dès qu'un moment est gardé, `KeepMomentProvider` (ELS-97) est posé **un cran plus haut**, dans `AtlasShell`, autour de la carte et de la colonne (son contenu ne change pas). La carte lit son état : quand il passe à `kept`, elle marque aussitôt la ville de `keptPlaceId` (l'identifiant du lieu du moment tout juste gardé, ajouté au contexte par ELS-100), puis relit les moments, qui restent la source sûre.

### 7. Rendu

Seulement des jetons d'ELS-96 : ville en direct, cercle `--page-passeport` bordé d'`--encre` ; ville choisie, disque `--tampon-magenta` à anneau clair et son **étiquette** (« Séoul », « 17 h 24, 24 radios ») ; ville tamponnée, cercle en pointillé `--tampon-magenta` ; point groupé, pastille `--encre`. La zone cliquable de chaque ville fait 24 × 24 px. Deux points peuvent être à 12 px l'un de l'autre (le seuil du ticket) : leurs zones se chevauchent alors, et WCAG 2.5.8 est tenu par son exception « équivalent » (le clavier, la liste d'un point groupé et le menu « Lieu »), pas par l'espacement. L'heure est celle du fuseau de la ville (`time/local-time.js`). La légende est en bas à gauche : « Ville en direct », et « Déjà tamponnée » seulement pour un membre connecté, comme les cercles. Les proportions de la carte viennent de `MAP_ASPECT_RATIO`, passées au CSS en variable (`--map-ratio`). Le cercle survolé grossit un peu, sauf si l'appareil demande moins d'animations.

## Options écartées

- **Lancer le son à l'arrivée des radios, après le clic** : plus simple pour l'auditeur pressé, mais `play()` après une attente est refusé par Safari et contraire à la règle du projet (ADR-0011).
- **Lire d'avance les radios des 200 villes au chargement** : 200 requêtes à chaque visite, pour quelques villes écoutées.
- **Ajouter les radios à `GET /api/places`** : change l'API, hors de la refonte (ADR-0026, section 4).
- **Regroupement « de proche en proche »** (deux villes à moins de 12 px sont dans le même groupe, sans autre condition) : essayé d'abord ; en Europe, les capitales se suivent toutes à moins de 12 px, et la chaîne donnait **un seul point de 30 villes**, avec une liste qui sortait de l'écran.
- **Garder la grille de 3 degrés pour regrouper** (ADR-0019) : deux villes voisines de part et d'autre d'une limite de case restaient séparées par un pixel, et le regroupement ne suivait pas la taille de l'écran demandée par le ticket (12 px).
- **Une liste des 200 villes à la place des flèches** : le menu « Lieu » joue déjà ce rôle jusqu'à ELS-99 ; une seconde liste aurait doublé le chemin clavier.
- **Reprendre `atlas-map.svg` tel quel** : couleur en dur, bornes différentes, points décalés au hasard qui ne suivent pas la projection.
- **Une librairie de cartes** (Leaflet, D3) : inutile pour une projection équirectangulaire, et exclue par l'ADR-0026.

## Conséquences

- Cliquer une ville lance le son ; le bouton « Écouter » et les menus restent, sans changement, jusqu'à ELS-99.
- Une demande `GET /api/places/:id/stations` part quand la souris s'arrête 120 ms sur une ville (ou au focus du clavier), au plus une fois par ville et par tranche de 5 minutes.
- La carte du téléphone ne change pas (ELS-111 la fera, avec la même projection et les mêmes fonctions pures).
- `atlas-map.svg` reste une maquette ; le fond réel est `land-dots.svg`, à regénérer avec `build-pixel-art.js` si la grille change.
- Essais à faire par Gabriel sur un vrai Safari (Mac) : survoler une ville puis cliquer lance le son ; un clic très rapide dit « Clique encore pour écouter » et le second clic joue.
