# ADR-0015 : l'interface reprend le style pixel art du prototype, avec des variables CSS, des illustrations versionnées et un écran d'entrée montré une fois par séance

Date : 29 novembre 2026 (ELS-78). Statut : accepté ; remplacé en partie par l'[ADR-0026](0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) (refonte Atlas, ELS-109, 1er décembre 2026, en cours) : l'habillage pixel art (illustrations, écran d'entrée), retiré ticket par ticket au fur et à mesure qu'il est remplacé ; les drapeaux en pixels restent. Les polices de la refonte sont hébergées dans le dépôt (ELS-96, `web/src/atlas-tokens.css` et `web/src/assets/fonts/`, licence OFL, `font-src 'self'` inchangé) : le point 4 (« pas de police téléchargée ») est remplacé pour la refonte. Depuis ELS-101 (ADR-0026, section 9), l'ordinateur ne montre plus l'écran d'entrée à l'antenne : à `/`, la colonne montre le passeport fermé, dont le premier clic lance une radio ; le téléphone garde l'antenne jusqu'à ELS-114. Sur ordinateur, l'écran d'entrée s'affichait à chaque ouverture par `/` : voir l'[ADR-0017](0017-carte-des-lieux-sur-ordinateur-et-entree-a-chaque-visite.md) (ELS-80), qui remplace sur ce point la règle « une seule fois par séance ». Les drapeaux de tous les pays, servis à la demande, sont décidés dans l'[ADR-0020](0020-drapeaux-en-pixels-de-tous-les-pays-tires-de-flag-icons.md) (ELS-85), qui remplace sur ce point « Ajouter un pays aux lieux de départ » (Conséquences).

## Contexte

L'interface React était sobre : du texte sur fond crème, sans illustration. Gabriel veut qu'elle reprenne le design de son **prototype initial** (`prototype/`) : une antenne-relais en pixel art sur une île, une carte du monde en pixels bleu clair, des ondes animées, une carte blanche pour la station, un gros bouton lecture bleu et lumineux, des boutons en pilule. Le nom « Radio Monde » du prototype devient « Elsewhere ».

Contraintes :

- les images du prototype (`ecran_1.webp`, `ecran_2.webp`) sont des captures d'écran entières : elles contiennent « Radio Monde », la barre d'état du téléphone, la bulle « Japon » et des boutons absents du produit. On ne peut pas les poser telles quelles ;
- la politique de contenu de `render.yaml` n'autorise que les fichiers d'Elsewhere (`style-src 'self'`, `font-src 'self'`, `img-src 'self' data:`) : aucune police ni image d'un autre site, aucun style écrit dans la page ;
- les contrastes doivent rester conformes au RGAA (4,5:1 pour le texte, 3:1 pour les composants) ;
- ce ticket couvre le mobile ; la version ordinateur (ELS-79) doit pouvoir réutiliser le travail.

## Décision

**1. Les couleurs, rayons, ombres et lueurs du prototype deviennent les variables CSS** de `web/src/index.css`. Les noms existants sont gardés quand le rôle est le même (`--primaire`, `--primaire-clair`, `--texte`, `--texte-secondaire`, `--fond`…), et de nouveaux noms s'ajoutent (`--primaire-vif`, `--rayon-carte`, `--ombre-carte`, `--lueur`…). Le prototype emploie deux bleus :

- `#126cc5` devient `--primaire`, pour tout texte bleu et tout bouton à texte blanc (5,1:1 sur le fond crème, 5,3:1 en blanc dessus) ;
- `#2d8aff`, le bleu lumineux, devient `--primaire-vif`. Il ne fait que 3,3:1 sur le fond et 3,4:1 avec du blanc : il est réservé aux **formes** (gros bouton lecture, boutons ronds de lecture, lueurs, forme d'onde du lecteur, repère de l'onglet actif), où 3:1 suffit, et **jamais au texte**. Le gris clair `#8a96a6` des étiquettes du prototype (2,9:1) n'est pas repris.

Les contrastes sont recalculés avec la formule WCAG dans `docs/els-7-maquettes.md`.

**2. Les illustrations sont des fichiers versionnés dans `web/src/assets/pixel/`, sans texte incrusté**, et toutes décoratives (`alt=""`) :

- **la carte du monde en pixels** (`world-map.svg`) est fabriquée par un script du dépôt, `web/scripts/build-pixel-art.js`, à partir du contour des terres **Natural Earth** `ne_110m_land` (version 5.1.2, domaine public). Le script découpe le monde en une grille de 120 × 46 cases de 3 degrés, garde les cases dont le centre est sur la terre, et écrit un carré par case, dans trois bleus clairs du prototype. Chaque couleur est un seul `<path>` (40 Ko, 5 Ko compressé). `shape-rendering="crispEdges"` garde des bords nets à toutes les tailles ;
- **la petite antenne** (`antenna.svg`) et **le logo en onde** (`wave-logo.svg`) sont dessinés par le même script, pixel par pixel, à partir de lignes de caractères. L'antenne est la vignette de repli d'une station (voir les drapeaux) : nos données n'ont aucune image des lieux, et on n'en invente pas ;
- **les drapeaux en pixels** (`flags/<code>.svg`, demande de Gabriel) sont dessinés dans le même script, et non dans un module à part : ce sont des dessins de caractères comme l'antenne, avec la même fonction de rendu. Il y en a un pour chacun des six pays des lieux de départ (`api/src/config/starting-places.js`) : Colombie, Ghana, Nigeria, Portugal, Sénégal, Turquie. Grille de 18 × 12 (proportion 3:2, des bandes égales en tiers exacts), couleurs officielles, emblèmes simplifiés en quelques pixels (étoile du Ghana et du Sénégal, croissant et étoile de la Turquie, sphère armillaire et écu du Portugal). Aucun ne vient d'un autre site. Le composant `PixelFlag` reçoit le code pays ISO 3166-1 et montre le drapeau **à la place de la petite antenne** : cartes des lieux en direct (à la place de l'épingle), lignes de station du direct et des thèmes, carte de la station du lecteur, mini-lecteur, lignes de moment, liste des pays du passeport (à la place de l'icône livre) et en-tête de la page d'un pays. **Pour un pays sans drapeau dessiné, ou sans code, il montre la petite antenne : jamais un faux drapeau.** Le drapeau est décoratif (`alt=""`), car le nom du pays est toujours écrit à côté ; un liseré fin garde visible le blanc du Nigeria sur fond clair. Pour une station sans titre, le fond de la vignette passe au gris mais le drapeau garde ses couleurs : il dit le pays, pas l'état du titre (le texte « Titre indisponible » reste écrit) ;
- **l'antenne sur son île** (`antenna-island.webp`, 524 × 602) est recadrée dans `prototype/assets/ecran_1.webp`, l'image de Gabriel : la zone de y = 110 à y = 712, toute la largeur, sans la barre d'état ni le texte. Recadrage fait une fois avec Pillow (`Image.crop((0, 110, 524, 712))`, WebP qualité 90). L'image n'est jamais agrandie au-delà de sa taille (sa largeur est plafonnée à 524 px), donc jamais floue ; ses bords sont fondus dans le fond crème par un masque CSS.

Le script **n'est pas lancé au build** : il ne sert qu'à changer le dessin. Il ne va pas sur le réseau ; le fichier GeoJSON est téléchargé à part et donné en argument. Vite transforme chaque import en adresse d'Elsewhere, ou en adresse `data:` pour un fichier de moins de 4 Ko : les deux sont permises par la politique de contenu. Un test de bout en bout vérifie qu'aucune n'est bloquée.

**3. Un écran d'entrée, repris du prototype, montré une fois par séance**, choix de Gabriel. Il montre l'antenne sur son île avec les ondes déjà dessinées dans l'image, la lumière de l'antenne qui pulse en CSS par-dessus (une seule série d'ondes : on n'en anime pas d'autres), « Elsewhere », le sous-titre de l'application et « Touchez l'antenne pour commencer ». Règles :

- il s'affiche **seulement quand on ouvre Elsewhere par `/`** : la première adresse de l'application, celle que React Router marque de la clé `default`. Un lien direct (`/lieux/3`, `/passeport`), un retour à `/` depuis un autre écran, ou le retour d'une connexion ne le montrent jamais ;
- **une seule fois par séance** : il est noté vu dans `sessionStorage` (clé `elsewhere.entrySeen`) dès qu'il s'affiche. La « séance » est l'onglet : fermé, il oublie. Si le navigateur refuse le stockage, l'écran se remontrera à la prochaine ouverture par `/`, sans gravité ;
- **toute l'antenne est un vrai bouton**, nommé par la consigne écrite dessous (`aria-labelledby`), utilisable au clavier (Entrée, Espace), avec le focus visible. La consigne est aussi son étiquette (`<label for>`) : la toucher touche l'antenne. **Aucun son ne démarre** ;
- la sortie est **le zoom du prototype** (×2,6 vers la lumière de l'antenne, 0,9 s), puis l'écran des lieux apparaît en grandissant (classe `screen--arrive`). Avec `prefers-reduced-motion: reduce`, c'est un simple fondu de 0,25 s, et ni la lumière de l'antenne ni la lueur du bouton lecture ne pulsent. **Les durées ne sont écrites que dans le CSS** : l'écran attend que le navigateur signale la fin de l'animation (`animationend`), avec un repli de 1,5 s si aucune ne part. La navigation remplace `/` dans l'historique : le bouton « retour » ne ramène pas à l'écran d'entrée ;
- l'arrivée sur les lieux ne joue **qu'à la sortie de l'écran d'entrée** : `Layout` la note à son premier affichage, puis efface aussitôt l'état `fromEntry` de l'historique. Recharger `/lieux`, ou y revenir par « retour », ne la rejoue pas ;
- le contour de focus de l'antenne est tracé à l'intérieur du bouton, qui touche les bords de l'écran sur un téléphone : il reste visible en entier ;
- il est placé hors de la mise en page commune (`App.jsx`) : ni barre d'onglets ni mini-lecteur.

**4. Pas de police téléchargée** : l'interface garde la police du système (`system-ui`), comme le prototype. Une police libre auto-hébergée (licence OFL) serait permise par la politique de contenu, mais n'apporterait rien au style pixel, qui tient dans les illustrations, et alourdirait le premier affichage.

**5. Le contenu et le comportement des écrans ne changent pas.** Les écrans prennent le style (cartes blanches arrondies, boutons en pilule, vignettes bleu clair, barre d'onglets blanche), et le lecteur prend la composition de l'écran d'écoute du prototype : la carte du monde, la carte blanche de la station avec sa vignette et une petite forme d'onde immobile, comme dans le prototype (une forme animée ferait croire à un vrai niveau sonore), le gros bouton rond bleu avec sa lueur pulsée, et « Radio suivante » en bouton rond blanc. Les boutons du prototype absents du produit (« Surprends-moi », favoris, recherche, précédent, « Changer de pays ») ne sont pas ajoutés. Les illustrations sont des composants (`components/PixelArt.jsx`) et le style des variables : ELS-79 les réutilise pour l'ordinateur.

## Options écartées

- **Poser les images du prototype en plein écran** : elles montrent « Radio Monde », une fausse barre d'état et des boutons qui n'existent pas ; un lecteur d'écran ne pourrait rien en lire.
- **Une carte du monde dessinée à la main ou tirée d'une banque d'images** : licence incertaine, et rien pour la refaire. Le script et Natural Earth (domaine public) sont reproductibles et cités.
- **Générer la carte au build** : un outil de plus dans la chaîne de construction pour un dessin qui ne change pas.
- **Redessiner l'antenne sur son île en SVG** : plus long, et moins fidèle au prototype que l'image de Gabriel.
- **Montrer l'écran d'entrée à chaque ouverture, ou sur toutes les adresses** : il ralentirait un auditeur pressé et casserait les liens partagés vers un lieu ou un pays. Le noter dans `localStorage` l'aurait fait disparaître pour toujours après la première visite.
- **Le bleu lumineux `#2d8aff` pour le texte et les boutons** : 3,3:1, sous les 4,5:1 demandés pour le texte. On corrige la couleur plutôt que la règle.

## Conséquences

- **Petit ajout à l'API, en lecture seule et sans migration** : `GET /api/themes/:slug/stations` renvoie maintenant `countryCode` pour chaque station (colonne `places.country_code`, déjà en base), comme le faisaient déjà le lieu du direct, les moments et le passeport. Sans lui, une radio venue d'un thème n'aurait pas eu de drapeau. Le schéma `ThemeStation` d'`api/openapi.yaml` le décrit.
- Ajouter un pays aux lieux de départ : dessiner son drapeau dans `web/scripts/build-pixel-art.js`, relancer le script, puis l'ajouter à `FLAG_URLS` (`components/PixelArt.jsx`). En attendant, ses radios gardent l'antenne.

- `/` n'est plus une simple redirection : c'est `EntryRoute` (`pages/EntryPage.jsx`), avec sa règle dans `pages/entry-session.js`.
- Les tests de bout en bout passent l'écran d'entrée par une fonction commune (`passEntryScreen`, `e2e/support/fixtures.js`). Le test de sécurité XSS ne tient plus pour suspecte toute balise `<img>` : seulement celles qui ne sont pas nos illustrations.
- Changer le dessin de la carte ou des petits motifs : modifier le script, le relancer, et versionner les SVG produits.
- La version ordinateur (ELS-79) reste à faire ; l'image de l'écran d'entrée n'y sera pas agrandie au-delà de 524 px.
