# ADR-0021 : sur ordinateur, la page Lieux devient l'écran unique : le bandeau de lecture porte tout le lecteur, et un filtre « Thème » restreint les menus

Date : 29 novembre 2026 (ELS-86 ; complété par ELS-87 le même jour : plus de page Thèmes sur ordinateur, et le thème du filtre gardé avec un moment, section 5). Statut : accepté ; remplacé en partie par l'[ADR-0026](0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) (refonte Atlas, ELS-109, 1er décembre 2026, en cours) : le bandeau de lecture (section 2), remplacé par la vue Écoute et le mini-lecteur de la colonne passeport (**ELS-97 le remplace, codé** : `PlayerBar` est supprimé), le menu « Thème » (section 3) et les boutons centrés (section 4), qui disparaissent avec le bloc « Lieux en direct » (**ELS-99 les remplace, codé** : la recherche et les puces de thèmes au-dessus de la carte, ADR-0026 §7 ; un thème filtre désormais aussi la carte, et le cas « clic sur un lieu sans radio du thème » n'existe plus) ; les renvois des adresses (sections 1 et 5) mènent à la vue Écoute. Remplace en partie l'[ADR-0016](0016-version-ordinateur-navigation-unique-et-barre-de-lecture.md) (point 3 : la barre de lecture et son lien vers le lecteur ; les lignes « Lecteur » et « Tableau du direct, page d'un thème » du tableau du point 4, et « Thèmes » dans sa ligne « Thèmes, page introuvable… » ; avec ELS-87, le point 2 : le menu n'a plus les mêmes liens sur ordinateur et sur téléphone, et n'est plus changé par le CSS seul, car `TabBar` retire l'onglet Thèmes en JavaScript avec `useDesktop`, ce que l'option écartée « un choix fait en JavaScript selon la largeur » refusait. La raison : c'est la même détection que celle des renvois de `/themes` et `/themes/:slug`, qui ne peut pas se faire en CSS ; le menu reste un seul composant, sans second jeu de liens) et l'[ADR-0017](0017-carte-des-lieux-sur-ordinateur-et-entree-a-chaque-visite.md) (point 4 : le lien « Voir tout le direct »).

## Contexte

Demande de Gabriel du 29 novembre 2026 : « Les pages lecteur et détails des lieux qui listent toutes les radios d'une ville sont inutiles. Intègre tous les boutons du lecteur dans le bandeau de lecture de la page lieux ; intègre un filtre par thème dans la zone lieux en direct et centre les boutons Écouter et Surprends-moi. »

Choix de Gabriel, le même jour :

- **ordinateur seulement** : le téléphone garde exactement son parcours (liste des lieux, page du lieu, lecteur) ;
- **le filtre par thème restreint les lieux et les radios** ; la carte garde tous ses points.

C'est une **exception au gel des fonctionnalités** décidée par Gabriel le 29 novembre 2026 (`docs/prd.md`, écart n° 12 ; `CONTRIBUTING.md`, section « Gel »), comme ELS-70.

Contraintes : jamais de faux titre ; aucune règle recopiée (le titre, l'état et « Garder ce moment » restent écrits à un seul endroit) ; le son part pendant le clic ([ADR-0017](0017-carte-des-lieux-sur-ordinateur-et-entree-a-chaque-visite.md), [ADR-0019](0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md)) ; le bandeau lisible en 1280 × 800 et 1440 × 900 sans faire défiler la page Lieux ; ordre de tabulation logique, cibles d'au moins 24 × 24 px, mouvement réduit respecté, un seul `role="status"` pour l'état du lecteur.

## Décision

### 1. Plus d'écran Lecteur ni de tableau du direct sur ordinateur

- **Aucun lien** vers `/lecteur` ni vers `/lieux/:id` sur ordinateur : le bandeau n'est plus un lien, et « Voir tout le direct de … » disparaît de la carte « Lieux en direct ». Les autres liens de l'application (thèmes, passeport, moments, compte) ne menaient déjà à aucun de ces deux écrans. Le lien « ← Dakar » du lecteur et les cartes de la liste des lieux n'existent que sur téléphone.
- **Écouter depuis un autre écran** (une radio d'un thème) lance la radio dans le bandeau, sans changer d'écran : c'était déjà le cas, le bouton de lecture d'une ligne ne navigue pas.
- **Une adresse ouverte directement** (favori, lien partagé) est renvoyée vers `/lieux` par deux petites routes, `PlaceBoardRoute` et `PlayerRoute` (`web/src/pages/desktop-redirects.jsx`), branchées dans `App.jsx` à la place des deux écrans :
  - `/lieux/:id` ramène à `/lieux` avec ce lieu choisi dans le menu « Lieu ». L'identifiant voyage dans **l'état de navigation** (`state.placeId`, jamais dans l'adresse), seulement s'il est fait de chiffres ; la page ne le prend que s'il est dans la liste chargée. Un lieu inconnu ou mal formé donne la page Lieux sans lieu choisi : jamais de page blanche ;
  - `/lecteur` ramène à `/lieux` ;
  - le renvoi utilise `replace` : le bouton « retour » ne ramène pas à l'adresse qui renvoie ;
  - les deux routes suivent la largeur (`useDesktop`) : une fenêtre qui passe de téléphone à ordinateur sur l'une de ces adresses est renvoyée de même.
- **Le téléphone ne change pas** : sous 64rem, les deux routes affichent `PlaceBoardPage` et `PlayerPage`, avec les mêmes tests.
- **Aucun fichier supprimé** : les deux écrans servent encore au téléphone.

### 2. Le bandeau de lecture porte tout le lecteur

Sur ordinateur, `MiniPlayer` affiche `PlayerBar` (`web/src/components/PlayerBar.jsx`), le **bandeau de lecture**, fixé en bas de l'écran sur toute la largeur (même place que la barre d'ELS-79). Son nom accessible est « Bandeau de lecture ». Il garde la classe `mini-player` : les règles qui lui réservent sa place (bas du contenu, bas du menu, hauteur de la carte) le reconnaissent sans changement. Il montre, sur une seule hauteur de 88 px, en cinq colonnes :

| Colonne | Contenu | Composant réutilisé |
| --- | --- | --- |
| 1 | le drapeau en pixels | `PixelFlag` |
| 2 | le nom de la radio ; le lieu et son heure locale (deux lignes au plus) | `StationPlace` |
| 3 | le titre en cours et son âge, ou « Titre indisponible » | `NowPlayingTitle` (règle du titre récent) |
| 4 | lecture / pause (nom accessible « Mettre en pause Cool FM »), « Radio suivante » s'il y en a une, l'état écrit et annoncé | `toggleLabel`, `STATUS_TEXT` |
| 5 | « Garder ce moment » et sa confirmation | `useKeepMoment`, `KeepMomentPanel` |

**Aucune règle n'est recopiée.** Ce que la page Lecteur écrivait pour elle seule en est sorti pour être partagé : `StreamFailure` et `SoundBlocked` (`components/PlayerProblems.jsx`), `StationPlace` (`components/StationPlace.jsx`). La page Lecteur du téléphone les importe ; son rendu ne change pas.

**Choix pour la place : une bulle au-dessus du bandeau.** Ce qui ne tient pas dans 88 px s'ouvre au-dessus de lui, par le CSS seulement (`position: absolute` par rapport au bandeau fixé) :

- à gauche, les problèmes du flux : « Cette radio ne répond pas » avec « Réessayer » et « Radio suivante de Lagos », ou « Votre navigateur a bloqué le son » avec « Relancer le son » ;
- à droite, la suite de « Garder ce moment » : l'invitation à créer un compte ou à se connecter, ou l'erreur avec « Réessayer ».

Ces bulles restent **dans le bandeau** pour le lecteur d'écran et la touche Tab (ordre : alerte, lecture, radio suivante, garder ce moment, liens de l'invitation). Une bulle de « Garder ce moment » couvre une partie de la carte « Lieux en direct » : elle a un bouton **« Fermer »** (44 px de haut), qui rend le focus à « Garder ce moment ». Fermer n'oublie pas le moment en attente : il sera gardé si le visiteur se connecte plus tard. Pour cela, `useKeepMoment` gagne `dismiss()` et `KeepMomentPanel` une option `canDismiss`, que seul le bandeau passe : le téléphone ne change pas. Les problèmes du flux n'ont pas de « Fermer » : ils disparaissent dès que le son revient.

**« Garder ce moment »** se comporte comme sur la page Lecteur, pour le membre comme pour le visiteur. Le bandeau appelle `useKeepMoment` même sans radio : au retour de la connexion ou de l'inscription, qui mènent à `/lecteur` (donc à `/lieux`), il envoie le moment en attente et le confirme ; après un rechargement de page, sans radio en cours, le bandeau ne montre que cette confirmation. Comme `/lecteur` est renvoyé avant l'affichage de `PlayerPage`, un seul composant envoie le moment en attente sur ordinateur : il ne part jamais deux fois.

**Accessibilité.**

- Ordre de tabulation : menu latéral, contenu (Thème, Lieu, Radio, Écouter, Surprends-moi), puis bandeau (alerte éventuelle, lecture, radio suivante, garder ce moment).
- Cibles : lecture et « Radio suivante » 48 × 48 px, « Garder ce moment » 44 px de haut, « Fermer » 44 × 44 px au moins ; le test de bout en bout mesure chaque bouton du bandeau.
- Un seul `role="status"` porte l'état du lecteur (« En direct », « En pause »…). Les autres zones annoncées du bandeau ont un autre sujet : la raison d'un titre absent (`NowPlayingTitle`) et la confirmation d'un moment (`KeepMomentPanel`), comme sur la page Lecteur.
- Rien ne bouge dans le bandeau : le bouton de lecture n'a pas la lueur pulsée de la page Lecteur ; `prefers-reduced-motion` n'a donc rien à arrêter.
- Le titre long est coupé par « … » à l'écran, mais lu en entier par le lecteur d'écran.

### 3. Le filtre « Thème »

Un troisième menu, **« Thème »**, avant « Lieu », dans la carte « Lieux en direct ». Il propose « Tous les thèmes » (par défaut) puis les thèmes de `GET /api/themes`. Si la liste ne se lit pas, une option désactivée « Thèmes indisponibles » le dit et le filtre reste « Tous les thèmes ».

**Côté API : un paramètre facultatif `?theme=<slug>`** sur les trois routes que lit la page :

- `GET /api/places?theme=jazz` : seulement les lieux qui ont au moins une station active de ce thème ; `stationCount` ne compte qu'elles ;
- `GET /api/places/:id/stations?theme=jazz` : seulement les radios de ce thème (liste vide si le lieu n'en a aucune) ;
- `GET /api/places/random?theme=jazz` : le tirage ne prend que les lieux et les radios de ce thème ; 404 s'il n'y en a aucune.

Validation : le slug passe par `themeSlugSchema` (Zod, partagé avec les thèmes et les moments) : mal formé ou vide, **400** ; bien formé mais hors de la liste fermée, **404 « Thème introuvable »**, comme `GET /api/themes/:slug/stations` (la liste de `config/themes.js` fait foi, sans requête en base). Le schéma est strict : tout autre paramètre de requête est refusé (400), sur les trois routes. Les couches restent les mêmes : la route valide, le contrôleur transmet `themeSlug`, le service vérifie le thème, les repositories filtrent en SQL paramétré (`$1::text IS NULL OR EXISTS (… station_themes … t.slug = $1)`). Documenté dans `api/openapi.yaml` (`ThemeFilter`, `ThemeNotFound`). **Pas de migration** : `station_themes` existe depuis la migration 001 (la 005 reste libre).

On n'a pas lu `GET /api/themes/:slug/stations` pour filtrer dans le navigateur : sa réponse ne donne pas l'identifiant du lieu de chaque station, et « Surprends-moi » doit tirer un lieu puis une radio, comme sans thème (ADR-0019), ce que fait déjà l'API.

**Dans la page** (`PlacesDesktop.jsx`) :

- **Lieu** : le menu ne garde que les lieux du thème (`getPlaces(slug)`). Pendant la lecture de cette liste, ou si elle échoue (message et « Réessayer »), il garde tous les lieux.
- **Radio** : le tableau du direct est lu avec le thème. Sans radio du thème : « Aucune radio de ce thème ici ».
- **« Surprends-moi »** tire dans le thème. Le tirage lu d'avance est **relu dès que le thème change** ; pendant cette lecture, le bouton attend (« Préparation du tirage… »), comme au chargement. Le clic reste synchrone : `play()` part dans le clic, sans attente (test Vitest avec `fireEvent`, test de bout en bout en 1440 × 900). Un thème sans aucune radio : « Aucune radio du thème Fado n'est en direct pour l'instant. »
- **« Radio suivante »** reste dans le lieu choisi et dans le thème : la liste d'entrée est le tableau du direct filtré.
- **La carte garde tous ses points.**

**Cas limites tranchés ici :**

1. **Un thème choisi alors que le lieu choisi n'a aucune radio de ce thème** : quand la liste filtrée arrive, le lieu est remis à vide (« Choisir un lieu », menu « Radio » désactivé) et un message est annoncé (`role="status"`) : « Dakar n'a aucune radio du thème Jazz : choisissez un autre lieu. » La vérification est faite une fois par liste reçue, pendant l'affichage (le modèle React « ajuster l'état quand une donnée change »), et non dans un effet, qui montrerait d'abord un menu sans option pour ce lieu. Seule exception : un lieu tiré par « Surprends-moi » **absent de la liste chargée** (liste lue avant une importation), que la page ajoute elle-même au menu, n'est pas remis à vide. Un lieu tiré qui est dans la liste suit la règle comme les autres, même si sa radio joue encore : par exemple, « Surprends-moi » tombe sur Lagos sans thème, puis on choisit Fado ; Lagos n'a aucune radio Fado, il est remis à vide avec le message, et la radio continue de jouer dans le bandeau (le menu ne décrit que le choix en cours, pas la radio qui joue).
2. **Un clic sur le point d'un lieu sans radio du thème** : le lieu est choisi et **le filtre revient à « Tous les thèmes »**, avec un message annoncé : « Dakar n'a aucune radio du thème Jazz : le filtre revient à « Tous les thèmes ». » On a cliqué sur ce lieu pour l'écouter : un menu « Radio » vide serait une impasse. Si la liste du thème n'est pas encore lue au moment du clic, la règle 1 s'applique à son arrivée.
3. **Un thème qui n'a aucun lieu** : le menu « Lieu » n'a plus que « Choisir un lieu », et une note le dit.
4. **Un moment gardé avec un thème choisi** : d'abord laissé hors périmètre (moment de lieu, `themeSlug` vide), puis décidé par Gabriel le 29/11/2026 et codé par ELS-87 : le moment enregistre ce thème (section 5).

### 4. Boutons centrés

« Écouter » et « Surprends-moi » sont seuls sur leur ligne, centrés dans la carte « Lieux en direct » (`justify-content: center`). Les trois menus tiennent sur une ligne (Thème plus court que Lieu et Radio). Mesuré en 1280 × 800 et en 1440 × 900 : la page ne défile pas, bandeau compris (`e2e/tests/ordinateur-tout-sur-lieux.test.js`, captures `docs/images/els-86-*.png`).

### 5. Plus de page Thèmes sur ordinateur, et le thème du filtre gardé avec un moment (ELS-87)

Complément demandé par Gabriel le 29 novembre 2026, dans la même exception au gel (PRD, écart n° 12). Ordinateur seulement : le téléphone garde son onglet Thèmes, ses pages et le test de bout en bout `entree-par-theme`.

- **La page Thèmes rejoint les écrans remplacés.** Le filtre « Thème » de la page Lieux fait déjà ce qu'elle faisait (choisir un genre, puis une radio). Sur ordinateur :
  - l'onglet « Thèmes » disparaît du menu de gauche (`TabBar` retire les onglets marqués `desktopHidden` quand `useDesktop` répond oui ; le menu garde Lieux, Passeport et Compte) ;
  - `/themes` ramène à `/lieux` ; `/themes/:slug` ramène à `/lieux` avec ce thème choisi dans le filtre, par le même mécanisme que `/lieux/:id` (`ThemesRoute` et `ThemeRoute` dans `desktop-redirects.jsx`, le slug dans l'état de navigation `state.themeSlug`, seulement s'il a la forme d'un slug : `isThemeSlug`, dans `themes-api.js`, reprend la règle de `themeSlugSchema` de l'API, 64 caractères au plus) ;
  - la page Lieux n'applique ce thème qu'une fois la liste des thèmes lue, et seulement s'il y figure : un thème inconnu, ou une liste illisible, laisse « Tous les thèmes », sans page blanche ni requête `?theme=` vers un thème inconnu ;
  - les renvois suivent la largeur : une fenêtre qui passe de téléphone à ordinateur sur `/themes/jazz` est renvoyée de même ;
  - plus aucun lien vers `/themes` sur ordinateur : l'onglet était le seul (passeport, moments, écran d'entrée et bandeau n'en ont pas ; les liens des pages de thèmes n'existent que sur téléphone).
- **Un moment gardé avec un thème choisi enregistre ce thème**, par le chemin qui existait déjà pour la page d'un thème : `POST /api/moments` reçoit `themeSlug`, l'API le vérifie dans la liste fermée et copie le thème dans le moment (`theme_id`, et `themeName` renvoyé par la lecture), et « Mes moments » affiche « Thème d'entrée : Jazz ». Pour cela, la liste d'entrée d'un lieu porte le thème du filtre (`placeEntry(place, stations, themeSlug)`, champ `themeSlug`). Celle d'un thème porte son slug dans le même champ (`themeEntry`) : `useKeepMoment` ne lit que `themeSlug`, une seule forme pour les deux listes. Sans thème choisi, rien ne change (`themeSlug` vide). **Aucune migration ni changement de l'API.**
- **Cas limite tranché : le thème retenu est celui du lancement de la radio.** Le thème voyage avec la liste d'entrée, fixée au clic sur « Écouter » ou « Surprends-moi ». Si le filtre change ensuite (Jazz, puis Rock), la radio qui joue vient toujours de Jazz, et « Radio suivante » reste dans le lieu et dans Jazz : le moment garde donc Jazz. Retenir le filtre affiché au moment de garder ferait enregistrer un thème que la radio n'a peut-être pas (Rock pour une radio de jazz). Testé dans `web/src/pages/desktop-themes.test.jsx`.

## Options écartées

- **Garder l'écran Lecteur sur ordinateur, sans lien vers lui** : une adresse sans chemin pour y aller, et deux jeux de commandes à tenir à jour.
- **Une page blanche, ou la page introuvable, pour `/lieux/:id` et `/lecteur`** : un favori ou un lien partagé casserait. Le renvoi garde le lieu.
- **Le lieu dans l'adresse (`/lieux?lieu=3`)** : l'adresse de la page Lieux changerait à chaque choix, ou garderait un lieu périmé ; l'état de navigation suffit pour un renvoi.
- **Un bandeau de deux lignes** (176 px) : la carte rétrécirait d'autant en 1280 × 800, alors que les messages longs sont rares. **Une zone fixe au-dessus du bandeau, toujours présente** : elle mangerait la même place pour rien. La bulle n'apparaît qu'en cas de besoin.
- **Un second composant d'invitation pour le bandeau** : deux textes à tenir à jour. `KeepMomentPanel` change de forme par le CSS, avec une seule option (`canDismiss`).
- **Filtrer dans le navigateur** à partir de `GET /api/themes/:slug/stations` : pas d'identifiant de lieu dans la réponse, et un tirage qui ne suivrait plus la règle « un lieu, puis une radio » de l'API.
- **Une migration 005** : inutile, `station_themes` suffit.
- **Cacher sur la carte les points des lieux sans radio du thème** : contraire au choix de Gabriel (la carte garde tous ses points).
- **Laisser le thème et vider le menu « Radio » au clic sur un point sans radio du thème** : une impasse au clic, alors que le menu « Lieu », lui, ne propose déjà que des lieux du thème.

- **Garder la page Thèmes sur ordinateur, sans onglet** (ELS-87) : une adresse sans chemin pour y aller, et deux façons de filtrer par thème.
- **Retenir, pour un moment, le thème affiché au moment de garder** (ELS-87) : il peut ne pas correspondre à la radio qui joue (voir section 5).

## Conséquences

- `MiniPlayer.jsx` garde son rendu du téléphone ; sur ordinateur il affiche `PlayerBar`. Le lieu et « Radio suivante » ajoutés au mini-lecteur par ELS-79 restent cachés sur téléphone par le CSS (inchangé), et ne s'affichent plus nulle part sur ordinateur.
- Un écran ajouté plus tard sur ordinateur ne mène jamais à `/lecteur`, à `/lieux/:id`, à `/themes` ni à `/themes/:slug` : il lance la radio dans le bandeau, ou choisit le thème dans le filtre de la page Lieux.
- La connexion et l'inscription mènent toujours à `/lecteur` quand un moment attend : sur ordinateur, ce renvoi aboutit à la page Lieux, où le bandeau confirme le moment.
- Tests : `web/src/components/PlayerBar.test.jsx` (bandeau, « Garder ce moment », renvois), le filtre dans `PlacesDesktop.test.jsx`, `?theme=` dans `places-routes.test.js` et `places-service.test.js`, le parcours « thème, lieu, radio, écouter, garder ce moment » dans `e2e/tests/ordinateur-tout-sur-lieux.test.js`, et pour ELS-87 (section 5) l'onglet retiré, les renvois de `/themes` et le thème gardé avec un moment dans `web/src/pages/desktop-themes.test.jsx`, la forme du slug dans `web/src/api/themes-api.test.js`. Les tests du téléphone (`parcours-principal`, `MiniPlayer.test.jsx`, `PlayerPage.test.jsx`, `KeepMomentPanel.test.jsx`) ne changent pas.
