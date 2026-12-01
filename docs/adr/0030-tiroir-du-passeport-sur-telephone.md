# ADR-0030 : le passeport en tiroir sur téléphone, trois hauteurs portées par l'adresse, des gestes doublés de boutons, sans librairie

Date : 2 décembre 2026 (ELS-110). Statut : accepté. Complète l'[ADR-0026](0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) (refonte Atlas : un seul passeport, deux conteneurs) et l'[ADR-0011](0011-lecteur-unique-son-direct-et-moment-en-attente.md) (un seul lecteur, son dans le geste). Remplace, sur téléphone, la barre d'onglets de l'[ADR-0006](0006-routage-et-organisation-de-l-interface.md).

## Contexte

Depuis ELS-96 à ELS-107, l'ordinateur montre le passeport dans une colonne, à droite de la carte : cinq vues (Écoute, Passeport, Mes moments, Compte, Connexion), choisies par l'adresse (`passport-views.js`). Le téléphone gardait ses anciens écrans séparés (Lecteur, Passeport, Mes moments, Compte, Connexion, Inscription) et sa barre d'onglets (Lieux, Thèmes, Passeport, Compte).

ELS-110 met les **mêmes vues** dans un **tiroir** collé en bas de l'écran du téléphone, qu'on tire vers le haut quand on en a besoin. Les maquettes (`docs/design/atlas/telephone-*.html`) en montrent trois hauteurs. Il fallait décider : d'où vient la hauteur, comment le bouton retour du téléphone se comporte, comment on change de hauteur sans geste, et avec quel outil.

## Décision

### 1. Trois hauteurs, en `dvh`, au-dessus de la zone sûre

| Hauteur | Taille | Ce qu'on voit |
| --- | --- | --- |
| **Replié** (`collapsed`) | 104 px + `env(safe-area-inset-bottom)` | La poignée, le mini-lecteur (pause, « Lagos, 0 h 30 », radio, bouton tampon) ; sans radio, « Choisis un lieu pour l’écouter. » (jamais de faux titre) |
| **Mi-hauteur** (`half`) | 62 `dvh` | La vue Écoute et les tampons de la semaine |
| **Plein écran** (`full`) | 100 `dvh` − 64 px | Passeport, Mes moments, Compte ou Connexion ; une flèche retour en haut à gauche, le mini-lecteur en bas |

`dvh` (« dynamic viewport height ») est la hauteur visible réelle : elle suit la barre d'adresse du navigateur mobile, qui apparaît et disparaît. `vh` est écrit juste avant, pour les navigateurs qui ne connaissent pas `dvh`. Le tiroir laisse libre la zone sûre du bas (`env(safe-area-inset-bottom)`, la barre de gestes de l'iPhone). Sur iPhone, cette valeur n'existe que si la page déclare `viewport-fit=cover` (balise `viewport` de `web/index.html`, ajoutée par ce ticket) ; la colonne du téléphone, centrée sur 430 px, reste loin de l'encoche quand l'iPhone est tourné. À vérifier sur un vrai iPhone (essais de la PR).

### 2. La hauteur vient de l'adresse, pas d'un état caché

La règle est une fonction pure, `web/src/passport/drawer-heights.js` (`drawerHeightFor(vue, location.state)`) :

- `/passeport`, `/passeport/:pays`, `/moments`, `/compte`, `/connexion`, `/inscription` → **plein écran**, sur la vue de l'adresse ;
- `/lieux`, `/lieux/:id`, `/themes`, `/themes/:slug` (la vue Écoute) → **replié**, ou **mi-hauteur** si la navigation le demande (`state.drawer === 'half'`) ;
- une adresse inconnue → replié, la page « introuvable » derrière.

**Pourquoi l'adresse** : changer de hauteur devient une navigation (React Router), donc une entrée de l'historique. Le **bouton retour du téléphone** ramène à la hauteur d'avant au lieu de quitter le site, sans code spécial. C'est le même principe que les vues de la colonne (ADR-0026).

- Ouvrir la mi-hauteur ajoute une entrée (même adresse, `state: { drawer: 'half', opened: true }`). La replier revient en arrière (`navigate(-1)`) si c'est le tiroir qui l'a ouverte (`opened`) ; sinon (lien direct) elle remplace l'entrée par la même adresse, repliée.
- La flèche retour du plein écran fait comme le bouton retour du téléphone (`navigate(-1)`). Ouvert directement (lien partagé, favori), il n'y a pas d'entrée précédente dans le site : la flèche remplace l'adresse par `/lieux`, tiroir replié. **Contournement assumé** : pour le savoir, on lit le rang de l'entrée que React Router range dans l'historique du navigateur (`window.history.state.idx`, 0 pour la première du site). C'est un détail interne de React Router, stable depuis la v6 ; s'il disparaissait, la flèche mènerait simplement à `/lieux` (repli sûr), et un test le signalerait.

### 3. `/lecteur` devient `/lieux` à mi-hauteur

`/lecteur` (ancien écran Lecteur du téléphone) renvoie vers `/lieux`, en remplaçant l'entrée (`replace`), avec `state.drawer = 'half'` : la vue Écoute à mi-hauteur. Même adresse d'arrivée que sur ordinateur (ELS-86), une seule adresse pour la vue Écoute, et le retour arrière ne revient pas à une adresse qui renvoie.

Après une connexion ou une inscription, s'**il y a un moment en attente** (ADR-0011), la vue Connexion renvoie vers la vue de départ avec `state.drawer = 'half'` : sur téléphone, la vue Écoute s'ouvre et affiche la confirmation du tampon ; l'ordinateur ignore cet état.

### 4. Gestes doublés de boutons

Chaque changement de hauteur a un vrai bouton (WCAG 2.5.1, « gestes de pointeur » ; RGAA 13.9) :

| Changement | Geste | Bouton |
| --- | --- | --- |
| replié → mi-hauteur | glisser la poignée vers le haut | la poignée (`<button>`, « Ouvrir l’écoute », `aria-expanded="false"`) ; toucher la ligne du mini-lecteur |
| mi-hauteur → replié | glisser vers le bas | la poignée (« Replier le passeport », `aria-expanded="true"`) ; bouton retour du téléphone |
| mi-hauteur → plein écran | glisser vers le haut (ouvre le Passeport) | le titre « Passeport » (« Ouvrir tout le passeport ») ; le bouton rond ; les liens des vues |
| plein écran → hauteur d'avant | glisser vers le bas | la flèche « Retour » ; la poignée (« Réduire le passeport ») ; bouton retour du téléphone |
| plein écran → mi-hauteur | — | toucher la ligne du mini-lecteur en bas |

Le glissement est écrit à la main avec les **Pointer Events** (`web/src/passport/use-drawer-drag.js`), qui réunissent doigt, stylet et souris. Pendant le geste, le tiroir suit le doigt (variable CSS `--drawer-drag`, bornée entre replié et plein écran). Au lâcher, une règle pure (`dragDirection`) décide : au moins **48 px**, ou un geste court mais rapide (au moins 12 px à **0,4 px/ms**). Le clic que le navigateur envoie après un glissement est ignoré (le geste a déjà agi). `touch-action: none` sur la poignée : le navigateur ne fait pas défiler la page pendant le geste.

### 5. Plein écran : la page derrière devient inerte

En plein écran, la page de derrière reçoit l'attribut **`inert`** : ni clic, ni clavier, ni lecteur d'écran n'y vont, et le focus va à la vue du tiroir, qui devient la zone principale (`<main id="contenu">`, cible du lien d'évitement). La page de derrière est une `<div>` qui porte `role="main"` hors plein écran et le perd en plein écran : un seul « main » à la fois, et React garde le même élément, donc la page (défilement, tableau du lieu déjà lu) revient telle quelle quand on redescend. Pour cela, la coquille garde l'écran de la dernière adresse non plein écran (`useOutlet`, qui garde aussi les paramètres de sa route) et l'affiche, figé, sous le plein écran. Ouvert directement en plein écran, la page derrière est la liste des lieux.

En replié et mi-hauteur, la page derrière reste utilisable (on peut toucher une autre radio du tableau pendant que l'Écoute est ouverte).

Le focus suit la hauteur : en plein écran, toujours à la vue ; sinon seulement s'il s'est perdu (l'élément touché a disparu) : à la vue à mi-hauteur, à la poignée repliée. Le nom de la nouvelle vue est annoncé (zone `aria-live`), comme dans la colonne (ELS-107).

### 6. Moins d'animations si le téléphone le demande

La hauteur s'anime en 0,28 s. Si le téléphone demande moins d'animations (`prefers-reduced-motion: reduce`), elle change d'un coup : règle CSS, et classe `drawer--still` posée par le composant (ce qui la rend testable).

### 7. Un seul conteneur de plus, les mêmes vues, le même lecteur

- Ce que la colonne et le tiroir partagent est écrit une fois : la vue de l'adresse, l'annonce et le focus (`passport/use-passport-view.js`), le bouton rond (`PassportAccountButton.jsx`), le mini-lecteur (`PassportMiniPlayer.jsx`, qui accepte un bouton « ouvrir l'écoute » et le bouton tampon), et les fournisseurs (`PassportProviders.jsx` : « Garder ce moment », les moments du membre, le choix sur la carte).
- **Le son** : le tiroir ne possède aucun son. `PlayerProvider` reste au-dessus de tout, dans `Layout.jsx` ; changer de hauteur ou de vue ne fait que naviguer, sans jamais monter ou démonter le lecteur ni l'élément `<audio>`. `play()` part toujours dans le geste (toucher d'une radio, du bouton lecture) ; aucun changement de hauteur ne l'appelle. Media Session (`player/media-session.js`) ne change pas. Des tests le vérifient (même élément audio, un seul `play()`, aucune pause après trois changements de hauteur), en test unitaire et de bout en bout.

### 8. Sans librairie

Des librairies de tiroir existent (par exemple `vaul`, ou les « bottom sheets » des kits d'interface). Écarté :

- le besoin est petit : trois hauteurs fixes, un geste vertical, une règle de seuil ; le code fait environ 300 lignes commentées, testées par une fonction pure ;
- une librairie aurait sa propre idée de l'état (hauteur interne), alors que la hauteur doit venir de l'adresse pour que le bouton retour du téléphone marche ;
- elle ajouterait du poids au premier chargement (ELS-119) et une dépendance de plus à suivre ;
- elle gérerait elle-même focus et `aria-*`, qu'il aurait fallu vérifier ou contourner pour suivre les règles de la refonte (ELS-107).

## Conséquences

- Disparaissent du téléphone : la barre d'onglets (`TabBar.jsx`), l'ancien mini-lecteur (`MiniPlayer.jsx`) et les écrans que les vues du tiroir remplacent (`PlayerPage`, `PassportPage`, `MomentsPage`, `LoginPage`, `RegisterPage`, la branche téléphone d'`AccountPage`), avec leurs styles (barre d'onglets, mini-lecteur, écran Lecteur pixel art) et les textes vouvoyés des formulaires. Les drapeaux en pixels restent (ELS-85).
- Les thèmes, qui avaient un onglet, restent atteignables par « Écouter par thème » sur la liste des lieux, et « ← Lieux » sur la liste des thèmes, en attendant les thèmes flottants d'ELS-112.
- Les adresses existantes marchent toujours sur les deux tailles d'écran.
- La coquille du téléphone lit la liste des lieux une fois (pour le choix partagé et la liste de derrière, qui la reçoit par le contexte de l'emplacement d'écran) ; elle lit aussi la liste des thèmes (choix partagé), une requête de plus sur téléphone, gardée en mémoire par le serveur et le navigateur (ADR-0029).
- Restent pour la suite : la carte du téléphone et la bascule Carte / Liste (ELS-111), la recherche et les thèmes flottants (ELS-112), les finitions des vues plein écran (en-tête sur une ligne sans titre en double, bande de carte de 64 px, clavier qui ne cache pas le bouton, champs de 48 px, ELS-113), l'entrée en passeport fermé (ELS-114).
