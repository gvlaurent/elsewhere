# ADR-0026 : refonte Atlas, la carte au centre et un seul passeport, sur ordinateur et sur téléphone

Date : 1er décembre 2026 (ELS-109, pour le ticket parent ELS-95). Statut : accepté, **en cours** : ELS-97 codé (la carte à gauche et la colonne passeport sur ordinateur, un seul lecteur) ; ELS-98 codé (sur ordinateur, on clique une ville pour l'écouter : [ADR-0027](0027-carte-atlas-cliquable-projection-regroupement-et-son-dans-le-clic.md)) ; ELS-104 codé (la vue Mes moments dans la colonne, section 8) ; ELS-101 codé (le passeport fermé, l'entrée de l'ordinateur, section 9) ; les autres sous-tickets du ticket parent ELS-95, sauf ELS-108, restent à coder. Remplace en partie l'[ADR-0016](0016-version-ordinateur-navigation-unique-et-barre-de-lecture.md) (points 2 et 3 : le menu latéral et la barre de lecture), l'[ADR-0017](0017-carte-des-lieux-sur-ordinateur-et-entree-a-chaque-visite.md) (point 4 : la barre « Lieux en direct » sous la carte, et la règle « le téléphone ne change pas » : la carte arrive sur téléphone) et l'[ADR-0021](0021-page-lieux-ecran-unique-sur-ordinateur.md) (sections 2, 3 et 4 : le bandeau de lecture, le menu « Thème » et les boutons centrés), au fur et à mesure que les tickets de la refonte sont fusionnés. L'habillage pixel art de l'[ADR-0015](0015-habillage-pixel-art-et-ecran-d-entree.md) est retiré de la même façon, sauf les drapeaux en pixels ([ADR-0020](0020-drapeaux-en-pixels-de-tous-les-pays-tires-de-flag-icons.md)), qui restent. Le lecteur unique de l'[ADR-0011](0011-lecteur-unique-son-direct-et-moment-en-attente.md) ne change pas dans son fonctionnement : depuis ELS-97, il est seulement placé au-dessus des deux conteneurs (section 3).

## Contexte

Aujourd'hui, sur ordinateur, l'auditeur pilote Elsewhere depuis **trois zones de commande** à la fois :

- le **menu à gauche** (Lieux, Passeport, Compte), qui mène à des pages séparées ;
- le bloc **« Lieux en direct »** sous la carte, avec **trois menus déroulants** (« Thème », « Lieu », « Radio »), un bouton « Écouter » et « Surprends-moi » ;
- le **bandeau de lecture** en bas, qui porte tout le lecteur (ADR-0021).

Sur ordinateur, **la carte sert à choisir un lieu** (ADR-0017), mais elle partage l'écran avec trois menus et un bandeau qui font la même chose : un point choisit le lieu dans le menu « Lieu », puis c'est le bouton « Écouter » qui lance le son. Sur téléphone, la carte est décorative : seule l'image du monde de l'habillage pixel art s'y montre, sans lieu cliquable (ADR-0015, ADR-0017, PRD F13) ; on passe par la liste des lieux, puis par des écrans séparés pour le lecteur, le passeport, les moments et le compte.

Le canevas de design propose plusieurs pistes. Gabriel retient la **maquette B, « Atlas »** (`docs/design/atlas/`, lire son `README.md`), le 1er décembre 2026, pour l'ordinateur **et** pour le téléphone, et décide de la lancer **sans attendre la fin du gel** (section 5).

Contraintes qui ne changent pas : jamais de faux titre ; le son part dans le geste lui-même (`play()` jamais après un `await`, règle de Safari) ; il continue écran verrouillé, avec les commandes Media Session, Android compris (ELS-65, ELS-76, ADR-0011) ; l'API et la base ne bougent pas ; les adresses `/`, `/lieux`, `/passeport`, `/moments`, `/compte` marchent toujours ; les règles d'accessibilité du projet (vrais boutons et liens, focus visible, cibles de 44 px, contraste de 4,5:1, un bouton pour chaque geste, `prefers-reduced-motion`).

## Décision

### 1. La carte d'abord

La carte du monde occupe l'espace principal, sur les deux tailles d'écran. **On touche une ville pour l'écouter** : le toucher (ou le clic) est le geste qui lance le son, sans formulaire intermédiaire. Le détail (points, recherche, thèmes sur la carte) est dans ELS-98, ELS-111, ELS-99 et ELS-112.

### 2. Un seul passeport, couleur encre, à cinq vues

Tout le reste est regroupé dans **un seul panneau, le passeport**, avec cinq vues : **Écoute**, **Passeport** (les pays visités, F6), **Mes moments**, **Compte** et **Connexion**. Le passeport change de vue **sans recharger la page**. Seul son conteneur dépend de la taille de l'écran :

| | Ordinateur (≥ 64rem, `useDesktop`) | Téléphone |
| --- | --- | --- |
| Conteneur | une **colonne à droite**, toujours visible | un **tiroir en bas**, à trois hauteurs : replié (mini-lecteur), à mi-hauteur (vue Écoute), plein écran (les autres vues) |
| Carte | à gauche, le reste de la largeur | derrière le tiroir, avec une **bascule « Carte / Liste »** : la liste des lieux reste un chemin complet |
| Gestes | souris et clavier | glisser le tiroir, déplacer la carte ; **chaque geste a aussi un bouton** |

**La lecture ne s'arrête jamais** : hors de la vue Écoute (et tiroir replié), un **mini-lecteur** reste visible.

### 3. Le principe technique : un lecteur, des vues écrites une fois, deux conteneurs

```mermaid
flowchart TB
    PP["PlayerProvider<br/>le seul &lt;audio&gt; (ADR-0011),<br/>placé au-dessus depuis ELS-97"] --> L["Layout"]
    L --> MAP["Carte (ou Liste sur téléphone)"]
    L --> C{"useDesktop ?"}
    C -- "oui" --> COL["Colonne à droite"]
    C -- "non" --> TIR["Tiroir à trois hauteurs"]
    COL --> V["Vues du passeport, écrites une fois :<br/>Écoute · Passeport · Mes moments · Compte · Connexion"]
    TIR --> V
    V -- "usePlayer()" --> PP
```

- **Un seul lecteur.** `PlayerProvider` garde le **seul élément `<audio>`** de l'application. Il est placé *dans* `Layout`, et l'écran d'entrée (`EntryRoute`) est hors de `Layout`. Depuis ELS-97, il **est placé au-dessus des deux conteneurs** : la colonne de l'ordinateur et la mise en page actuelle du téléphone, que le tiroir remplacera (ELS-110). Changer de vue, de hauteur de tiroir ou de largeur de fenêtre (passer de la colonne au tiroir) ne démonte jamais le lecteur : le son ne coupe pas, et Media Session garde la radio.
- **Les vues sont écrites une fois.** Écoute, Passeport, Mes moments, Compte et Connexion sont chacune **un seul composant**, posé dans la colonne ou dans le tiroir. Il n'y a jamais deux versions d'une même vue ; seul le conteneur change.
- **Les adresses existantes sont gardées** et ouvrent la carte avec la bonne vue, sur les deux tailles (ELS-97) :
  - `/` ouvre la carte et la vue Écoute ; sur ordinateur, à l'ouverture d'Elsewhere par `/`, la colonne montre d'abord le passeport fermé (ELS-101, section 9) ; le téléphone garde l'écran d'entrée à l'antenne jusqu'à ELS-114 ;
  - `/lieux` → Écoute ;
  - `/passeport` et `/passeport/:countryCode` → Passeport ;
  - `/moments` → Mes moments ;
  - `/compte` → Compte, ou Connexion sans compte ; `/connexion` et `/inscription` → Connexion ;
  - `/lecteur`, `/lieux/:id`, `/themes` et `/themes/:slug` → renvoyées vers Écoute, comme elles le sont déjà vers la page Lieux sur ordinateur (ADR-0021).

  Changer de vue met l'adresse à jour sans recharger la page, et le bouton « retour » du navigateur revient à la vue précédente. Un favori ou un lien partagé vers l'une de ces adresses ne casse jamais.
- **En tête du passeport, sans prénom.** L'API ne connaît pas de prénom : un compte, c'est un e-mail. La colonne affiche donc « Passeport », jamais un nom inventé. Le bouton rond montre l'initiale de l'e-mail si l'on est connecté (`aria-label` « Mon compte »), une silhouette sinon (`aria-label` « Me connecter »). Un prénom demanderait de changer l'API et la base : il est hors de la refonte.
- **Aucune nouvelle librairie** pour le tiroir, la carte ou les gestes : React, CSS et les événements du navigateur suffisent. Une librairie demandée en cours de route serait décidée avec Gabriel.
- **Couleurs et polices** viennent des jetons de design (variables CSS, ELS-96), jamais écrites en dur dans les composants de la refonte.

### 4. Ce qui disparaît, ce qui ne change pas

**Disparaît, ticket par ticket, au fur et à mesure qu'il est remplacé :**

- sur ordinateur, le **menu à gauche** (ADR-0016, point 2), le bloc **« Lieux en direct »** et ses **trois menus** (ADR-0017 point 4, ADR-0021 sections 3 et 4), le **bouton « Écouter » en double** et le **bandeau de lecture** du bas (ADR-0021, section 2) ;
- sur téléphone, les **écrans séparés** du lecteur, du passeport, des moments et du compte, remplacés par les vues du tiroir ;
- l'habillage pixel art (ADR-0015), **sauf les drapeaux en pixels** (ELS-85, ADR-0020), qui restent.

**Ne change pas :**

- **l'API et la base** : aucune route nouvelle ni changée, aucune migration ; la section 7 du PRD reste telle quelle ;
- **le lecteur** de l'ADR-0011 et ses **contraintes audio du téléphone** (ELS-65, ELS-76) : le son part dans le geste, continue écran verrouillé, avec les commandes Media Session ;
- **jamais de faux titre** (ADR-0010, ADR-0023) ;
- les **drapeaux en pixels** (ADR-0020) ;
- les **adresses** existantes (section 3).

### 5. Levée du gel pour la refonte, et ordre des tickets

Le gel des fonctionnalités (ELS-30) courait jusqu'à la soutenance du 14 décembre 2026. **Gabriel le lève le 1er décembre 2026 pour la refonte Atlas : le ticket parent ELS-95 et ses sous-tickets, sauf ELS-108, qui reste en attente** (`docs/prd.md`, en tête ; `CONTRIBUTING.md`, section « Gel »). Ses sous-tickets n'ont pas besoin d'exception chacun.

**Risque assumé** : au moment de la soutenance, le site en ligne peut être **en cours de refonte** (une partie des écrans dans le nouveau style, une partie dans l'ancien).

**Comment on le limite :**

- **chaque pull request laisse le site utilisable**, sur les deux tailles : on peut s'arrêter après n'importe quel ticket (la CI doit être verte, comme pour toute PR) ;
- **l'ordinateur d'abord** : ELS-96 (jetons), ELS-97 (carte et colonne, un seul lecteur), ELS-100, ELS-98, ELS-99, ELS-104, ELS-106, ELS-105, ELS-103, ELS-101, ELS-107 ;
- **puis le téléphone** : ELS-110 (le tiroir), ELS-111, ELS-112, ELS-113, ELS-114, ELS-115. **Jusqu'à ELS-110, le téléphone garde sa navigation actuelle** (onglets, écrans séparés) ;
- ELS-108 (connexion par lien e-mail) reste en attente : la vue Connexion garde l'e-mail et le mot de passe.

### 6. « Surprends-moi » devient « Ailleurs » (point fermé le 1er décembre 2026)

- **Décidé par Gabriel le 1er décembre 2026, posé par ELS-100.** « Surprends-moi » (F13, ADR-0017, ADR-0019) n'apparaissait pas dans les maquettes Atlas. Il est **remplacé par le bouton « Ailleurs »** de la vue Écoute, à côté de « Radio suivante » : le même tirage au hasard **dans le monde entier** (`GET /api/places/random`, sans thème), et le son part dans le clic.
- **Comment le son part dans le clic** : le tirage demande un appel réseau, et Safari refuse un son lancé après une attente. Comme « Surprends-moi », « Ailleurs » lit donc son tirage **d'avance**, dès qu'il s'affiche (`useRandomDraw`, `web/src/player/use-random-draw.js`, sorti de `PlacesDesktop.jsx` pour servir aux deux) : au clic, la radio est déjà connue, `play()` part pendant le clic sans aucun `await`, puis un nouveau tirage est lu pour le clic suivant. Tirage impossible : le même bouton le relit, sans son ; aucune radio en direct : un message annoncé.
- **Le bouton « Surprends-moi » sous la carte est retiré par ELS-99**, avec les trois menus (fait le 1er décembre 2026). Seul « Ailleurs » lit encore un tirage d'avance ; le dé en pixels (`dice.svg`), qui ne servait qu'à ce bouton, est retiré avec lui.
- **Les autres choix d'ELS-100**, dans le même esprit (seuls les mots et l'apparence changent) : dans la vue Écoute, l'action « Garder ce moment » s'appelle **« Tamponner ce moment »**, puis **« Moment tamponné »** une fois faite pour la radio en cours (mêmes appels à l'API, avec ou sans compte ; le téléphone garde « Garder ce moment »). Le contexte `KeepMomentProvider` expose aussi `keptPlaceId`, le lieu du moment qui vient d'être gardé, pour la ville en pointillé sur la carte (ELS-98) ; ce lieu n'est jamais envoyé à l'API. Un titre absent s'écrit partout **« Titre non transmis par la radio »** (jamais « Titre indisponible », qui ressemblait à une panne).

### 7. Recherche et thèmes au-dessus de la carte de l'ordinateur (ELS-99)

- **Une ligne au-dessus de la carte** remplace les trois menus : « Elsewhere », un champ de recherche « Aller à une ville ou une radio », puis des puces de thèmes (« Tout », puis les onze thèmes). Code : `components/PlaceSearch.jsx`, `components/ThemeChips.jsx`, dans `pages/PlacesDesktop.jsx`.
- **Une seule logique de recherche** pour les deux tailles d'écran : `places/match-place.js` (ELS-92), étendue aux radios (`filterStations`, `buildSuggestions`). Mêmes règles (accents, majuscules, espaces, apostrophes) ; le téléphone ne change pas. Suggestions dès 2 lettres : au plus 5 villes (par leur nom ou leur pays : taper un pays propose ses villes, il n'y a pas de suggestion « pays » à part), puis au plus 5 radios (par leur nom, ou par le nom de leur ville ou de leur pays).
- **Motif « combobox » d'ARIA 1.2** : le focus reste dans le champ (`role="combobox"`, `aria-expanded`, `aria-controls`), les flèches déplacent la suggestion active (`aria-activedescendant` sur une liste `role="listbox"` de `role="option"`), Entrée la choisit (la première si aucune n'est active), Échap ferme la liste puis vide le champ. Le nombre de suggestions est annoncé une fois la frappe arrêtée (`aria-live="polite"`), une fois par recherche. Texte du champ en 16 px.
- **D'où viennent les radios, sans changer l'API** (décision du coordinateur, 1er décembre 2026) : `GET /api/places` ne donne pas les radios, et aucune route ne les liste toutes. Les suggestions de radios viennent donc **des tableaux du direct déjà lus**, dans le cache de la carte (`map/use-place-boards.js`, ELS-98, un seul cache) : villes survolées, choisies, **les 3 premières villes trouvées**, lues d'avance 150 ms après la dernière lettre, et **la ville active**, lue d'avance 150 ms après la dernière flèche, sans relancer une lecture faite ou en cours. Les radios s'ajoutent après les villes : la suggestion active, suivie par sa clé, ne bouge pas quand elles arrivent. **Limite assumée** : une radio se trouve par son nom seulement si sa ville a déjà été lue ; par le nom de sa ville, toujours. Une vraie recherche des radios côté serveur est le ticket **ELS-118** (« Trouver une radio par son nom, même si sa ville n'a pas encore été ouverte », dans le backlog). Écartée : lire les onze listes `GET /api/themes/:slug/stations` à l'ouverture du champ (onze demandes, les radios sans thème manquent, et ces listes ne donnent pas l'identifiant du lieu, donc pas de ville à choisir sur la carte).
- **Le son part dans le geste** : choisir une ville prend exactement le chemin du clic sur la carte (`chooseFromMap`, ADR-0027 : la première radio joue si les radios sont lues, sinon « Choisis-la encore pour écouter », un texte qui vaut pour la souris, le clavier et la recherche ; la ville reste alors la suggestion active, et un second Entrée ou clic joue dans le geste). Choisir une radio la lance dans le clic ou l'Entrée : elle vient du cache, aucun appel réseau n'a lieu entre le choix et `play()` ; si le cache a expiré (5 minutes), on retombe sur le chemin d'une ville.
- **Thèmes** : des `<button aria-pressed>` de 44 px de haut. Quand elles ne tiennent pas à côté du champ de recherche, les puces passent dessous et vont à la ligne : toutes restent visibles, sans défilement (avec les douze puces actuelles, deux rangées à 1024, 1280 et 1440 px, une à 1920 px). Raison : la vérification d'ELS-107 a montré qu'une rangée qui défile cache des thèmes, jusqu'à dix sur douze à 1024 px, que la molette verticale ne la fait pas défiler et que sa barre de défilement est masquée sur Mac ; à la souris, ces thèmes étaient introuvables (décision du coordinateur, 1er décembre 2026). ELS-99 avait d'abord choisi une rangée unique qui défile horizontalement, pour garder la ligne de la maquette. Un thème ne garde **sur la carte et dans la recherche** que les villes qui en ont une radio (`GET /api/places?theme=`), et le regroupement des points est recalculé ; tant que cette liste n'est pas arrivée, la carte et la recherche ne proposent aucune ville (« Chargement… » annoncé), pour qu'une ville hors du thème ne puisse pas être choisie puis retirée. Le thème **reste actif quand on change de ville** : toutes les villes visibles l'ont, donc la règle d'ADR-0021 « un clic sur une ville sans radio du thème ramène à Tous les thèmes » n'a plus lieu d'être sur la carte. Deux cas restent : la ville choisie qui n'a aucune radio d'un thème choisi ensuite n'est plus choisie (message annoncé), et une adresse `/lieux/:id` vers une ville hors du thème ramène le filtre à « Tout ». Un thème sans radio le dit au milieu de la carte : « Aucune radio de ce thème en ce moment. » (règle d'ELS-24). La radio lancée part avec le thème du filtre, qui devient celui d'un moment gardé (ELS-87, inchangé).
- **Ce qui disparaît avec les menus** : le titre en cours écrit dans le menu « Radio » dès le choix d'un lieu (ELS-90, partie ordinateur) ; sur ordinateur, le titre se lit dans la vue Écoute une fois la radio lancée. Le drapeau devant le menu « Lieu » (ELS-85) est remplacé par un drapeau devant chaque suggestion.

### 8. Mes moments dans la colonne de l'ordinateur (ELS-104)

- **Une seule lecture des moments** : la vue lit la liste partagée par `MemberMomentsProvider` (ELS-116), sans nouvel appel `GET /api/moments`. Supprimer un moment la met à jour pour tous (`hideMoment`, `showMoment`, par identifiant) : la carte, les tampons de la vue Écoute et la vue Passeport suivent sans relire l'API, et une relecture pendant les 5 s d'« Annuler » ne fait pas revenir le moment masqué.
- **Relancer la radio d'un moment dans le clic** (règle de Safari, ADR-0011) : la ville est retrouvée par son pays et son nom (`findCityPlace`, `passport/week-stamps.js` ; un moment ne garde pas l'identifiant de son lieu), puis `replayStation` (`map/use-choose-or-play.js`) lit son tableau du direct **dans le cache seulement**, celui de toute la ville, sans le thème du filtre : la radio d'un moment n'est pas forcément du thème choisi. Elle joue pendant le clic ; si elle joue déjà, rien n'est relancé ; si le tableau n'est pas encore là (il est lu au survol et au focus de la ligne), la ville est choisie sans son, « Choisis-le encore pour écouter. », et le clic suivant joue ; si la radio n'est plus dans le tableau, la ligne le dit et **aucune autre radio** n'est lancée à sa place. Si un thème choisi n'a pas la ville du moment, le filtre revient à « Tout » après le lancement, comme pour une adresse `/lieux/:id`. La colonne reste sur Mes moments (le mini-lecteur montre la radio) : on continue de parcourir ses moments.
- **Un fournisseur commun à la carte et à la colonne** : pour atteindre le cache et `useChooseOrPlay`, qui vivaient dans `PlacesDesktop.jsx`, tout l'état du choix sur la carte (ville, thème, indices, cache, règle du son) en est sorti dans `map/use-map-choice.js`, appelé une seule fois par `MapChoiceProvider`, posé dans `AtlasShell` autour de la carte et de la colonne ; le tiroir du téléphone (ELS-110) le posera au même niveau. Il fallait déplacer l'état en entier, et pas seulement le cache : plusieurs règles de la carte « ajustent l'état pendant l'affichage », ce que React ne permet que pour l'état du composant qui s'affiche. Écarté : recopier le cache dans la colonne (deux caches, deux lectures d'une même ville) ; naviguer vers `/lieux` avec `state.placeId` puis jouer (un `play()` après une navigation, refusé par Safari).
- **« Annuler » sans route de restauration** : la ligne disparaît tout de suite ; `DELETE /api/moments/:id` (route existante) part 5 s plus tard (`passport/use-moment-deletion.js`). « Annuler » remet la ligne sans aucun appel. Une suppression en attente n'est jamais perdue en silence : elle part aussitôt si un autre moment est supprimé, si la vue se ferme (autre vue, autre adresse, fenêtre qui passe en version téléphone), et, à la fermeture de l'onglet (`pagehide`), avec `fetch(..., { keepalive: true })`, par `apiRequest` : mêmes en-têtes, même cookie que les autres appels. Si le `DELETE` échoue, la ligne revient avec un message ; un 404 (déjà supprimé ailleurs) compte comme un succès.
- **Limite connue** : `keepalive` est une demande au navigateur, pas une garantie. Si le navigateur est tué (plantage, batterie vide) ou si le réseau est coupé pendant la fermeture, le `DELETE` ne part pas, et le moment est encore là à la visite suivante. L'erreur reste du côté sûr : un moment gardé en trop, jamais un moment perdu sans l'avoir voulu. Après une fermeture par `pagehide`, aucun message d'échec ne peut plus être montré.
- **Les cinq vues ont leur rendu Atlas** : la liste `hasAtlasPage` de `passport/passport-views.js` est retirée, avec le CSS devenu inutile qui reposait chaque vue sur la page claire de la colonne. Seule une adresse sans vue (la page introuvable) reçoit encore de la colonne une page claire et « Retour à l'écoute ».

### 9. Le passeport fermé, l'entrée de l'ordinateur (ELS-101)

- **Pourquoi.** L'écran d'entrée à l'antenne (ELS-78) servait à obtenir un premier clic, sans lequel le navigateur bloque le son. Sur ordinateur, ce premier clic lance désormais directement une radio. L'antenne, son pixel art et son CSS restent pour le téléphone, qui les partage, jusqu'à son propre passeport fermé (ELS-114).
- **Rendu** (maquette `accueil.html`) : la carte est visible dès l'entrée, et la colonne montre la couverture du passeport (`components/ClosedPassport.jsx`) : un emblème décoratif (`aria-hidden`), « ELSEWHERE » (le seul `<h1>`, écrit « Elsewhere » et mis en capitales par le CSS, pour qu'un lecteur d'écran ne l'épelle pas), « Écoute ce qui passe ailleurs, maintenant. Sans compte. », un vrai bouton « Écouter Séoul, 18 h 24 », puis « ou touche une ville sur la carte ». Ni en-tête ni mini-lecteur tant qu'elle est ouverte.
- **Quand.** La règle d'ELS-80 ne change pas (`entry-session.js`) : à chaque ouverture d'Elsewhere par `/`, jamais sur une adresse directe (`/lieux`, `/lieux/:id`, `/passeport`, `/moments`, `/compte`…), jamais au retour à `/` depuis un autre écran. **L'adresse reste `/` tant qu'aucune radio n'a joué** (décision de Gabriel, 1er décembre 2026, après relecture) : un rechargement sur `/` remontre donc le passeport fermé, avec une nouvelle ville suggérée. Au premier son, `/lieux` **remplace** `/` dans l'historique : le bouton « retour » ne ramène jamais à la couverture. Pour cela, la route `/` est dans `Layout` (le lecteur reste le même avant et après le premier son) : `Layout` garde l'état « couverture ouverte », décidé une fois par la règle d'ELS-80, et montre l'antenne seule sur téléphone ; `AtlasShell` ferme la couverture au premier son ; `EntryRoute` renvoie alors vers `/lieux` (`replace`). Elle est notée vue pour la séance, comme l'antenne.
- **La ville suggérée, sans changer l'API** (`map/suggest-city.js`, module pur et testé ; `map/use-suggested-city.js` le lance une fois). `GET /api/places` donne le fuseau de chaque ville, mais pas « donne ses titres », qui n'est que dans le tableau du direct de chaque ville (`givesTitles`, ELS-89). La règle :
  1. les candidates sont les villes où il est entre **18 h 00 et 22 h 59** (heure calculée par `localDateTimeAt`, `time/local-time.js`) ;
  2. elles sont mélangées au hasard (Fisher-Yates ; le tirage est injectable dans les tests), puis leurs tableaux sont lus **un par un, au plus 5**, par le cache commun de la carte (`use-place-boards.js`) ; la première ville qui a une radio `givesTitles === true` est choisie, avec cette radio. Un tableau illisible compte pour une lecture et la ville est passée ;
  3. sinon, ou sans candidate, une ville avec une radio (`stationCount > 0`), au hasard, avec **une seule lecture de plus**, la sienne ; sa radio est la première qui transmet ses titres, sinon la première tout court.
  **Limite assumée : 5 lectures au plus** parmi les villes du soir, donc au plus 6 appels `GET /api/places/:id/stations` à l'entrée (une ville déjà lue n'est jamais redemandée, grâce au cache). Le soir de l'auditeur n'est pas forcément trouvé si plus de 5 villes du soir n'ont aucune radio à titres : on prend alors une ville au hasard, sans attendre plus. Écarté : lire tous les tableaux (environ 140 appels) ou ajouter `givesTitles` à `GET /api/places` (l'API ne change pas dans la refonte).
- **Un seul clic, le son dans le geste** (ADR-0011) : le bouton n'apparaît, actif, que quand le tableau de la ville suggérée est **dans le cache** (lecture sans attendre, `peekCity`). Le clic appelle `replayMoment` (`map/use-choose-or-play.js`, la même règle que la carte et Mes moments : une radio précise d'une ville, lue dans le cache sans thème), qui appelle `player.play()` pendant le clic, jamais après un `await`. Si le cache a expiré (5 minutes, couverture restée ouverte), le tableau est relu et le bouton revient quand il est là ; si la relecture échoue, elle est retentée une fois par minute, et la couverture garde seulement « ou touche une ville sur la carte », sans bouton ni texte d'attente. Pendant la recherche seulement, « On cherche une ville où c'est le soir… » est annoncé dans une zone `aria-live="polite"`, sans nommer de ville avant d'en avoir trouvé une. Si l'API échoue, il n'y a pas de bouton, mais « ou touche une ville sur la carte » marche toujours.
- **L'heure du bouton** est l'heure locale de la ville, au format de l'application (« 18 h 24 », `withLocalTime`) ; elle **avance à chaque minute** tant que la couverture est ouverte (`useCurrentMinute`), comme les autres heures locales de l'interface.
- **La ville suggérée est sélectionnée sur la carte**, sans son, par le même état de sélection que la carte (`choosePlace`, exposé par `MapChoiceProvider`), sauf si la personne a déjà choisi une ville pendant la recherche. La recherche ne tourne qu'une fois : si elle repartait, un nouveau tirage pourrait nommer une autre ville que celle sélectionnée. Pour cela, le cache des radios (`usePlaceBoards`) renvoie le même objet à chaque affichage (`useMemo`), donc des fonctions de lecture stables.
- **Après le premier clic** (le bouton, une ville de la carte, ou la recherche au-dessus de la carte), la couverture se ferme dès qu'une radio part (`AtlasShell` suit `player.station`) : la colonne montre la vue Écoute, et le focus va à son premier contrôle visible (le bouton lecture/pause, ou « Réessayer » si le flux est en panne) : le titre « En écoute » est masqué à l'écran, un contour posé sur lui ne se verrait pas. Un clic sur une ville dont les radios ne sont pas encore lues suit la règle d'ELS-98 (« Choisis-la encore pour écouter ») : la couverture reste, et le clic suivant joue. C'est un écart avec la phrase du ticket (« cliquer une ville de la carte lance aussi la lecture ») : **Gabriel l'a validé le 1er décembre 2026**, pour garder une seule règle du son sur la carte (jamais de `play()` après une attente).
- **Accessibilité** : vrai `<button>` de 54 px de haut, contour de focus ciel sur le fond encre, couleurs des jetons uniquement (couples déjà vérifiés à 4,5:1 par `atlas-tokens.test.js`), fondu d'arrivée retiré avec `prefers-reduced-motion`.

## Options écartées

### Les autres pistes du canevas de design

- Deux autres pistes du canevas de design, **la console flottante « Nuit »** et **le curseur « Fréquence »**, n'ont pas été retenues par Gabriel le 1er décembre 2026 au profit d'Atlas.

### Les choix techniques

- **Garder deux versions des vues** (une pour la colonne, une pour le tiroir) : deux codes à tenir à jour, et des écarts garantis entre ordinateur et téléphone.
- **Un lecteur par conteneur** : passer de la colonne au tiroir couperait le son, et deux `<audio>` pourraient jouer ensemble (déjà écarté par l'ADR-0011).
- **Attendre le 14 décembre pour commencer** : plus sûr pour la soutenance, qui montrerait un site stable. Gabriel choisit de commencer tout de suite et d'assumer le risque d'un site en cours de refonte, avec les garde-fous de la section 5.

## Conséquences

- Chaque ticket de la refonte met à jour `docs/architecture.md` (statut « décidé » → « codé ») et le schéma du `README.md`, et signale en tête des ADR-0015, 0016, 0017 et 0021 ce qu'il retire vraiment.
- **Polices de la refonte hébergées dans le dépôt** (ELS-96) : Big Shoulders Display et Libre Franklin (licence OFL) sont servies par Elsewhere depuis `web/src/assets/fonts/`, déclarées une seule fois dans `web/src/atlas-tokens.css`. La politique de contenu de `render.yaml` reste fermée (`font-src 'self'`) et aucune visite n'est signalée à Google. Le point 4 de l'ADR-0015 (« pas de police téléchargée ») est remplacé pour la refonte.
- Le PRD gagne l'écart n° 16, et F13 vaut aussi pour le téléphone : la carte n'est plus réservée à l'ordinateur.
- Les maquettes sont rangées dans `docs/design/atlas/` : elles donnent le rendu visé, pas des composants à copier ; en cas d'écart, le ticket l'emporte.
- Chaque ticket qui touche au lecteur, à un geste ou à la carte du téléphone écrit dans sa PR la liste précise des essais à faire par Gabriel sur téléphone. Les essais complets sur un vrai iPhone et un vrai Android sont ceux d'ELS-115 (et de la définition de terminé d'ELS-95).
- Le mot « passeport » désigne désormais deux choses : le **panneau** à cinq vues, et la **vue Passeport** (les pays visités, F6). Le glossaire les distingue.
