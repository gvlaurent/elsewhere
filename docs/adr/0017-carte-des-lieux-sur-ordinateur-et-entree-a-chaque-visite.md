# ADR-0017 : sur ordinateur, on choisit le lieu sur la carte (antennes, menus, « Écouter » et « Surprends-moi »), et l'écran d'entrée revient à chaque visite

Date : 29 novembre 2026 (ELS-80). Statut : accepté.

## Contexte

La version ordinateur (ELS-79, [ADR-0016](0016-version-ordinateur-navigation-unique-et-barre-de-lecture.md)) gardait la carte du monde **décorative** : les lieux n'avaient pas de coordonnées, et la page des lieux était une liste à côté de la carte. Gabriel demande, pour l'ordinateur seulement :

1. que l'écran d'entrée (« Cliquez sur l'antenne pour commencer ») s'affiche **à chaque ouverture** du site par `/`, et non plus une fois par séance ;
2. que chaque lieu devienne **une petite antenne en pixel art posée sur la carte**, avec la lumière qui pulse et les ondes de l'écran d'entrée ;
3. une page des lieux où **la carte prend le plus de place**, avec sous elle une barre « Lieux en direct » : un menu pour le lieu, un menu pour la radio, et le bouton **« Surprends-moi »** du prototype (`ecran_2.webp`), qui lance une radio au hasard. Décision de Gabriel du 29/11/2026 : « Surprends-moi » devient une fonction de la version ordinateur (`docs/prd.md`).

Le téléphone ne change pas. Contraintes : jamais de faux titre ; aucun son sans geste de l'auditeur (RGAA 4.10) ; la politique de contenu de `render.yaml` (`style-src 'self'`, `img-src 'self' data:`) ; une zone cliquable d'au moins 24 × 24 px (WCAG 2.5.8) ; le clavier et `prefers-reduced-motion`.

## Décision

**1. La position des lieux vit en base, dans deux colonnes facultatives** (migration 004, SQL pur comme les autres, [ADR-0001](0001-migrations-en-sql-pur.md)) : `places.latitude numeric(4, 2)` et `places.longitude numeric(5, 2)`, avec des `CHECK` de plage (-90 à 90, -180 à 180) et un `CHECK` qui refuse une position à moitié remplie. Deux décimales (environ 1 km) suffisent largement pour une carte dont une case fait 3 degrés.

- **Facultatives** : un lieu ajouté plus tard sans position n'a simplement pas d'antenne ; il reste dans le menu « Lieu » et sur le téléphone. On ne devine jamais une position.
- **Source des coordonnées** : le centre-ville de chaque lieu, relevé sur **GeoNames** (geonames.org, licence CC BY 4.0) le 29/11/2026, arrondi à deux décimales. La fiche de chaque ville est citée dans la migration.
- **Deux chemins d'écriture, une seule valeur** : la base de préproduction contient déjà les six lieux, et l'API joue les migrations à son démarrage ([ADR-0003](0003-hebergement-sur-render.md)). La migration les remplit donc par `UPDATE … WHERE country_code = … AND name = …` (sans effet sur une base vide). Une base neuve reçoit la position par l'importation des stations, qui la lit dans `api/src/config/starting-places.js`, la liste des lieux de départ (requête paramétrée de `upsertPlace`). Un test compare les valeurs de la migration et de la configuration.
- `GET /api/places` renvoie `latitude` et `longitude` (des nombres, ou `null`) : PostgreSQL transmet un `numeric` en texte, le repository le convertit (`::float8`). Le tableau du direct (`GET /api/places/:id/stations`) ne change pas.

**2. Une seule projection, partagée et testée** : `web/src/map/world-map-grid.js`. La carte en pixels est une grille de 120 × 46 cases de 3 degrés (81° N à 57° S), en projection équirectangulaire : la longitude va de gauche à droite et la latitude de haut en bas, à pas égal. Le script qui dessine la carte (`web/scripts/build-pixel-art.js`) importe ce module au lieu d'avoir sa propre grille ; relancé, il produit un `world-map.svg` identique à l'octet près. La page des lieux pose chaque antenne avec la même fonction (`projectOnMap`), en pourcentage de l'image. Les tests vérifient que Lagos tombe au Nigeria, Lisbonne au Portugal, Bogotá en Colombie, Dakar au Sénégal, Accra au Ghana et Istanbul en Turquie, et sur une case de terre de la carte dessinée, à une case près (une ville côtière peut avoir sa case dans l'eau). Aucune bibliothèque de cartes.

**3. Les antennes sont de vrais boutons.** Chacune est un `<button>` nommé « Choisir Lagos, Nigeria », dans une liste « Lieux sur la carte » triée d'ouest en est (l'ordre de la touche Tab). Elle **choisit le lieu dans le menu « Lieu »** et donne le focus au menu « Radio », pour enchaîner au clavier ; la page ne change pas d'adresse. Le lieu choisi est mis en valeur (antenne plus grande, ondes bleu foncé) et `aria-pressed` le dit au lecteur d'écran.

- **Le dessin** : un petit mât en pixels (`map-antenna.svg`, 10 × 14, dessiné par le même script que les autres), la lumière qui pulse (l'animation `pulse` de l'écran d'entrée) et deux anneaux d'ondes en CSS. Avec `prefers-reduced-motion`, rien ne bouge : les anneaux restent immobiles.
- **La bulle** (nom du lieu, heure locale et nombre de radios) s'ouvre au survol **et** au focus clavier, se ferme avec Échap (WCAG 1.4.13), et reste ouverte quand la souris passe sur elle. Son texte est la description du bouton (`aria-describedby`).
- **La zone cliquable** fait 26 × 34 px. **Deux lieux proches** (Lagos et Accra sont à peine à plus d'une case l'un de l'autre) sont repérés par `map/map-markers.js` ; le CSS les écarte chacun d'une moitié de ce qui manque pour que leurs boutons ne se chevauchent pas, en mesurant la largeur réelle de la carte (unité `cqw` d'une requête de conteneur). Sur une carte assez large, l'écart tombe à zéro. Limite connue : les lieux sont écartés deux par deux.
- **Leur place est donnée par le code** (`element.style` : `left`, `top` et deux variables CSS). La politique `style-src 'self'` interdit les attributs `style` écrits dans le HTML, pas les styles posés par JavaScript ; le test de bout en bout de la politique de contenu passe par les antennes en grand écran, sans aucun blocage.
- **Le menu « Lieu » reste l'autre moyen de choisir**, pour qui ne vise pas à la souris.

**4. La page des lieux sur ordinateur** (`pages/PlacesDesktop.jsx`) : la carte en haut, sur toute la largeur du contenu, en gardant ses proportions ; sa largeur se réduit seulement si l'écran est trop bas pour montrer, sans défiler, la barre de choix et la barre de lecture (vérifié en 1280 × 800). Sous elle, « Lieux en direct » :

- **Deux vrais `<select>`** avec leur étiquette visible. « Lieu » liste tous les lieux (« Lagos, Nigeria »). « Radio » liste les radios du lieu choisi, lues sur la route du tableau du direct (aucune route nouvelle) : chaque option porte le nom de la radio, suivi du titre en cours **seulement s'il a moins de 5 minutes** (l'API renvoie `null` sinon). Il est désactivé tant qu'aucun lieu n'est choisi ; pendant le chargement, en cas d'erreur (avec « Réessayer ») ou si le lieu n'a aucune radio, sa seule option dit l'état. La première radio est choisie d'office.
- **« Écouter » est séparé du choix.** Changer d'option ne lance jamais le son : au clavier, les flèches parcourent les options une à une, et un son à chaque flèche serait pénible. « Écouter » lance la radio choisie dans le lecteur commun, avec la liste d'entrée du lieu : barre de lecture, « Radio suivante » dans le lieu, comme depuis le tableau du direct.
- **« Surprends-moi »** (un dé en pixels, `dice.svg`) tire au hasard un lieu qui a des radios en direct, puis une de ses radios, met les deux menus à jour et lance l'écoute : le clic est le geste de l'auditeur. **Le son part pendant le clic lui-même**, sans rien attendre, comme le veut le lecteur (`player-context.js`) : Safari (Mac et iPhone) bloque un son lancé après une attente. Pour cela, dès que les lieux sont chargés, la page **lit d'avance les radios de chaque lieu candidat**, en parallèle (six lectures du tableau du direct, `Promise.allSettled`) ; le clic n'a plus qu'à tirer et à jouer, de façon synchrone. Tant que cette lecture n'est pas finie, le bouton est en attente (`aria-disabled`, avec « Préparation du tirage… » écrit à côté et lu avec lui) ; si aucune lecture n'a réussi, il le dit et reste en attente ; un lieu dont la lecture échoue est seulement écarté du tirage. Le tirage est dans des fonctions pures (`pages/surprise.js`), et la fonction de hasard est un paramètre du composant (`random`, `Math.random` par défaut), simulée dans les tests. Un test vérifie que `play()` est appelé pendant le clic, sans attente. S'il n'y a aucune radio, un message le dit (`role="status"`).
- Un lien **« Voir tout le direct de Lagos »** mène au tableau du direct du lieu choisi, qui reste la référence.
- La liste des lieux en cartes disparaît sur ordinateur. Le titre `<h1>` « Elsewhere » reste lu par les lecteurs d'écran, sans être dessiné (classe `visually-hidden`), comme dans l'ADR-0016.

**5. Le critère « ordinateur » est la largeur, 64rem**, la même requête que le CSS du menu latéral (ADR-0016) : `hooks/use-desktop.js` la pose au navigateur par `matchMedia('(min-width: 64rem)')`, par un crochet commun `hooks/use-media-query.js` (que reprend aussi `useFinePointer`). En rem, elle suit le zoom : à 200 %, un écran de 1280 px reçoit la version téléphone, partout à la fois. Un navigateur qui ne sait pas répondre (et jsdom, dans les tests) reçoit la version téléphone. La page des lieux suit un changement de largeur en direct.

**6. L'écran d'entrée à chaque visite sur ordinateur.** Au-delà de 64rem, il s'affiche à chaque ouverture d'Elsewhere par `/` (une nouvelle page chargée, que React Router marque de la clé `default`), même s'il a déjà été vu dans l'onglet. Sur téléphone, il reste une fois par séance (ADR-0015). Dans les deux cas, jamais sur un lien direct ni au retour à `/` depuis un autre écran (retour d'une connexion). **La largeur est lue une seule fois, à l'arrivée sur `/`** (`EntryRoute`) : redimensionner la fenêtre ensuite ne fait ni apparaître ni disparaître l'écran. Il reste noté vu dans `sessionStorage` : si la fenêtre passe ensuite en largeur de téléphone, il ne revient pas dans la séance.

## Options écartées

- **Une bibliothèque de cartes** (Leaflet, d3-geo) : une dépendance lourde pour poser six points sur une image dont on connaît la grille ; et sa projection ne serait pas celle du dessin.
- **Les coordonnées dans le code de l'interface seulement** : un lieu ajouté en base n'aurait pas d'antenne, et la base ne dirait pas où sont ses lieux (BC02). La position appartient au lieu.
- **Des colonnes obligatoires (`NOT NULL`)** : la migration échouerait sur un lieu inconnu d'elle, et tout lieu futur devrait avoir une position avant d'exister.
- **Lancer la radio au changement d'option** : un son à chaque flèche du clavier, et un son qui part sans geste clair.
- **Une carte cliquable sur téléphone** : de petits boutons serrés au doigt, sur une carte de 350 px ; la liste reste le meilleur choix au doigt (hors périmètre).
- **Montrer les deux formes de la page et cacher l'une par le CSS** : les antennes, les menus et la lecture des radios existeraient aussi sur téléphone, cachés ; un seul arbre, choisi par la largeur, garde le téléphone strictement identique (comparé pixel par pixel avant et après).
- **Le pointeur fin comme critère « ordinateur »** (celui de la consigne de l'écran d'entrée) : une tablette avec souris recevrait la carte cliquable dans une mise en page de téléphone. La largeur décide déjà de la mise en page ; la consigne, elle, suit toujours le pointeur.
- **Écarter les antennes proches d'une distance fixe** : trop à 1440 px (l'antenne quitte son pays), pas assez à 1024 px. Le calcul sur la largeur réelle donne le plus petit écart utile.

## Conséquences

- Ajouter un lieu : lui donner sa position dans `starting-places.js` (l'importation l'écrit) ; sans position, il n'a pas d'antenne. Le dessiner dans un pays de la grille ne demande rien d'autre.
- Changer la grille de la carte : modifier `world-map-grid.js`, relancer le script ; les antennes suivent, et les tests de projection disent si un lieu sort de son pays.
- Un écran qui doit changer de forme sur ordinateur par JavaScript (et non seulement par le CSS) utilise `useDesktop`, jamais une autre largeur.
- Les tests de bout en bout en grand écran passent par la carte (`e2e/tests/carte-des-lieux.test.js`) ; ceux du téléphone ne changent pas. Le jeu de données des tests donne une position à Lagos et Lisbonne, pas au lieu piégé des tests XSS.
- Les outils de test de l'interface simulent `matchMedia` (`stubMedia`, `web/src/test-utils.jsx`).
