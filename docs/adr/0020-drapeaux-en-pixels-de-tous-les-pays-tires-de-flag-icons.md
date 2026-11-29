# ADR-0020 : un drapeau en pixels pour chaque pays, tiré de flag-icons, servi à la demande

Date : 29 novembre 2026 (ELS-85). Statut : accepté. Complète l'[ADR-0015](0015-habillage-pixel-art-et-ecran-d-entree.md) sur les drapeaux : les six drapeaux dessinés à la main restent, et tous les autres pays ont désormais le leur.

## Contexte

Depuis ELS-70 ([ADR-0019](0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md)), Elsewhere a 196 lieux dans 194 pays. Seuls six pays avaient un drapeau en pixels, dessiné à la main dans `web/scripts/build-pixel-art.js` (Colombie, Ghana, Nigeria, Portugal, Sénégal, Turquie). Les 188 autres montraient la petite antenne de repli : la liste des lieux, sur téléphone, était presque entièrement faite d'antennes.

**Demande de Gabriel, le 29 novembre 2026** : « intégrer les drapeaux de chaque pays devant les lieux », avec des drapeaux en pixels **fabriqués automatiquement** à partir d'une bibliothèque libre, dans le style des six existants.

Contraintes :

- **jamais de faux drapeau** : un pays sans drapeau fiable garde l'antenne (ADR-0015) ;
- la politique de contenu de `render.yaml` n'autorise que les images d'Elsewhere (`img-src 'self' data:`) ;
- les six drapeaux faits à la main gardent leur dessin ;
- la page ne doit pas se charger plus lentement : environ 250 drapeaux ne doivent pas entrer dans le paquet JavaScript de l'interface ;
- **gel des fonctionnalités** (ELS-30, jusqu'au 14 décembre 2026) : ce ticket est une fonction nouvelle.

## Décision

**1. Exception au gel, décidée par Gabriel le 29 novembre 2026.** Comme ELS-70, ELS-85 entre malgré le gel. Elle est écrite dans les écarts connus du PRD (n° 11) et dans la section « Gel » de `CONTRIBUTING.md`. Elle ne vaut que pour les drapeaux.

**2. Source : flag-icons 7.6.0, licence MIT.** Paquet npm `flag-icons`, dépôt [lipis/flag-icons](https://github.com/lipis/flag-icons), version 7.6.0 (la dernière publiée au 29 novembre 2026), lue dans l'archive `flag-icons-7.6.0.tgz` (empreinte SHA-256 `99d6feb80562dcaa83700ef184094d7c7b6587cc216b3fab1546cb1643e611a9`). Ligne de copyright de son fichier `LICENSE` : « Copyright (c) 2013 Panayiotis Lipiridis ».

- Le paquet **n'est pas une dépendance de l'application** : on le télécharge à part (`npm pack flag-icons@7.6.0`), on le décompresse, et on donne son dossier au script, comme Natural Earth pour la carte. Aucun téléchargement pendant le build ni dans les tests.
- La licence MIT demande de garder sa mention avec ce qui en est tiré : le script écrit `web/public/flags/LICENSE` (une courte mention, puis le texte de la licence recopié du paquet), et l'attribution figure dans `docs/donnees.md` et dans le `README.md`.

**3. Codes gardés et codes écartés.** flag-icons a 271 drapeaux. Le script garde **chaque code que son index (`country.json`) marque comme code ISO 3166-1 (`iso: true`), de deux lettres, et dont le fichier existe : 249 codes**. Il couvre ainsi les 194 pays des lieux, mais aussi les pays des radios et du passeport qui ne sont pas des lieux. Il écarte, et liste à chaque lancement, **22 codes** :

- les drapeaux de régions : `gb-eng`, `gb-nir`, `gb-sct`, `gb-wls` (nations du Royaume-Uni), `es-ct`, `es-ga`, `es-pv` (Catalogne, Galice, Pays basque), `sh-ac`, `sh-hl`, `sh-ta` (Ascension, Sainte-Hélène, Tristan da Cunha) ;
- les organisations : `arab`, `asean`, `cefta`, `eac`, `eu`, `pc`, `un` ;
- les codes réservés ou hors norme : `cp` (Clipperton), `dg` (Diego Garcia), `ic` (Canaries), `xk` (Kosovo : code employé par usage, pas attribué par la norme), `xx` (« inconnu »).

Un code écarté, inconnu ou absent garde l'antenne. Un test (`web/src/components/flag-codes.test.js`) vérifie que **chaque pays des lieux a un drapeau**, ou figure dans une liste d'exceptions justifiées, vide avec flag-icons 7.6.0.

**4. Taille et proportions : 18 × 12 pixels (3:2), le dessin 4:3 étiré.** C'est la taille des six drapeaux faits à la main : tous les drapeaux ont la même forme dans une liste. flag-icons dessine en 4:3 (et en 1:1). Le script **étire** le dessin 4:3 en 3:2 (12,5 % plus large, `preserveAspectRatio="none"`). Options écartées :

- **garder le 4:3** (16 × 12) : deux formats de drapeau côte à côte, et une vignette à changer partout ;
- **rogner** le 4:3 en 3:2 : on couperait le haut et le bas, donc des bandes entières (États-Unis, Thaïlande) ;
- **le 1:1** : il recentre souvent le dessin et coupe les côtés ; il serait plus étiré encore.

Beaucoup de drapeaux officiels sont d'ailleurs en 3:2 ; à 18 × 12 pixels, l'étirement de l'emblème ne se voit pas.

**Les drapeaux carrés** (Suisse `ch`, Vatican `va`) restent en 3:2 comme les autres. Leur version 4:3 dans flag-icons n'est déjà plus carrée : un fond rouge rectangulaire pour la Suisse, deux bandes pour le Vatican. Les garder carrés demanderait une vignette d'une autre forme dans les listes, et un cadre (`.pixel-flag`) qui ne suivrait plus le dessin ; on garde une seule forme.

**Le Népal (`np`)**, seul drapeau qui n'est pas un rectangle, garde **ses coins transparents**, comme la source : le rendu se fait sans fond, et un pixel dont la case est surtout vide n'est pas dessiné. Avant la relecture, un fond blanc imposé remplissait ces coins et inventait un drapeau rectangulaire. Un point en partie transparent (une forme peinte avec opacité) est posé sur du blanc, le fond clair d'Elsewhere. Testé sur un triangle d'essai (`build-pixel-flags.test.js`).

**5. Réduction en pixels nets.** Pour chaque drapeau :

1. le SVG est rendu en 180 × 120 points (10 × 10 points par pixel du drapeau), **sans anticrénelage** (`shapeRendering: crispEdges`) : chaque point a une vraie couleur du drapeau, jamais un mélange flou ;
2. chaque case de 10 × 10 points prend une couleur de sa zone, **en donnant plus de poids aux couleurs rares dans le drapeau** (les emblèmes) : le nombre de points de chaque couleur est multiplié par l'inverse de sa part dans tout le drapeau, pourvu qu'elle couvre au moins 20 % de la case ; la couleur au plus grand total l'emporte (`chooseColor`, réglage `CHOICE` : `emphasis: 1`, `minShare: 0.2`). Deux bandes de même surface gardent le même poids : leur limite ne bouge pas. En cas d'égalité, la première dans l'ordre alphabétique : le résultat ne change jamais d'un lancement à l'autre ;
3. le drapeau est écrit au format des autres dessins en pixels (`toSvg` de `build-pixel-art.js`) : `viewBox="0 0 18 12"`, `shape-rendering="crispEdges"`, **un seul `<path>` par couleur**. Pour un fichier plus court, les pixels voisins de même couleur sur une ligne forment un seul rectangle.

Le résultat : 249 fichiers, de 0,3 à 3 Ko chacun, 177 Ko en tout.

**Ce qui a été essayé pour les petits emblèmes (relecture du 29/11/2026).** La première version prenait simplement **la couleur la plus fréquente** de chaque case. Sur la planche, les emblèmes fins disparaissaient ou devenaient une tache, et le canton étoilé des États-Unis débordait sur les bandes. Cinq réglages ont été comparés sur 20 drapeaux (`mx`, `ma`, `sa`, `es`, `kr`, `ky`, `fk`, `us`, `co`, `gb`, `br`, `np`, `ch`, `va`, `ca`, `de`, `za`, `tz`, `pt`, `lb`) : la couleur la plus fréquente seule, puis le poids des couleurs rares en racine carrée (`emphasis` 0,5, part minimale 15 % ou 25 %) ou entier (`emphasis` 1, part minimale 20 % ou 30 %). Le réglage retenu (1 et 20 %) :

- **améliore** : `us` (le canton reste dans son coin), `pt` (l'écu et la sphère se lisent), `br` (la bande blanche du globe), `es`, `va`, `eg`, `ec`, `gt` (l'emblème apparaît), `cn`, `vn`, `tw` (les étoiles), `np` (le liseré bleu) ;
- **ne change pas** les bandes : `co`, `de`, `za`, `tz`, `lb`, `ca`, `ch`, `gb` restent identiques ou très proches ;
- **reste pauvre** pour les emblèmes trop fins pour 18 × 12 pixels : **`mx`** (l'aigle devient une petite tache brune), **`ma`** (l'étoile à cinq branches devient une barre verte de quelques pixels), **`sa`** (l'inscription devient une barre blanche), **`kr`** (les trigrammes deviennent des croix noires, un peu plus épaisses qu'avant), et les blasons des drapeaux bleus britanniques (**`ky`**, **`fk`**, `ms`, `vg`, `tc`…), réduits à quelques pixels de couleur. Aucun réglage ne les rend lisibles à cette taille ; ils ne sont **pas redessinés à la main** (hors du périmètre, et ce serait un dessin qui n'est plus celui de la source).

La **planche de tous les drapeaux** (`docs/images/els-85-planche-drapeaux.png`) permet de repérer un drapeau raté. Elle se refait avec le test Playwright `e2e/tests/planche-drapeaux.test.js` : il affiche les 249 drapeaux servis par l'interface construite, vérifie que chacun se charge, et joint la capture à son rapport (`test-results/…/els-85-planche-drapeaux.png`, à recopier dans `docs/images/`). Les six drapeaux faits à la main y sont marqués « ✎ » (liste `HANDMADE_FLAG_CODES` de `flag-codes.js`, écrite par le script).

**6. Rendu SVG : `@resvg/resvg-js`, dépendance de développement seulement.** Réduire un SVG en pixels demande un moteur de rendu SVG. flag-icons emploie des chemins complexes, des dégradés, des masques et des découpes : un moteur écrit à la main serait faux. Options :

- **`@resvg/resvg-js` 2.6.2** (retenu) : le moteur resvg, en module Node.js, sans navigateur. Rendu identique d'une machine à l'autre, rapide (les 249 drapeaux en quelques secondes), testable par Vitest. Licence MPL-2.0, qui permet cet usage. Version fixée exactement dans `web/package.json`, pour que le rendu ne change pas sans qu'on le décide ;
- **Playwright**, déjà présent dans `e2e/` : un vrai Chromium, mais le script de `web/` irait chercher un outil d'un autre dossier, et ses tests demanderaient un navigateur ;
- **une dépendance d'exécution** : refusée, l'application n'a rien à rendre.

Le script n'est **pas** lancé au build ; resvg ne part donc jamais en ligne.

**7. Script à part : `web/scripts/build-pixel-flags.js`.** Un nouveau script, pour ne pas toucher `build-pixel-art.js`, que deux PR ouvertes modifiaient (ELS-83, ELS-84). Il écrit les drapeaux, la licence et la liste des codes. **Les six drapeaux faits à la main** restent produits par `build-pixel-art.js` dans `web/src/assets/pixel/flags/` ; `build-pixel-flags.js` les **recopie à l'identique** dans `web/public/flags/` au lieu de les tirer de flag-icons. Un test vérifie qu'ils ne sont jamais remplacés.

**8. Chargement à la demande, un seul mécanisme pour tous les drapeaux.** Avant, `PixelFlag` importait les six SVG, que Vite glissait dans le paquet JavaScript. Avec 249 drapeaux, ce serait 177 Ko de plus à chaque ouverture. Désormais :

- les drapeaux sont des **fichiers statiques** de `web/public/flags/`, que Vite recopie dans `dist/flags/` et qu'Elsewhere sert à l'adresse `/flags/<code>.svg` ; la politique de contenu les permet déjà (`img-src 'self'`) ;
- `PixelFlag` sait, **sans requête réseau**, si un code a un drapeau : il lit `web/src/components/flag-codes.js`, la liste des codes produite par le script et versionnée (1,7 Ko). **Seul un code de cette liste devient une adresse** : un code inconnu, vide ou mal formé donne l'antenne, jamais une image cassée ni une requête inattendue ;
- l'image porte `loading="lazy"` : le navigateur ne demande que les drapeaux proches de l'écran. Dans la liste des 196 lieux du téléphone, Chromium en demande 39 à l'ouverture (ceux de l'écran et des écrans suivants, qu'il charge d'avance), pas 196 ; un test de bout en bout vérifie qu'il en demande moins de la moitié, et note le nombre dans son rapport ;
- les six drapeaux faits à la main suivent le même chemin que les autres.

Mesure (`npm run build`) : le paquet JavaScript passe de **343,79 Ko (100,52 Ko compressé)** à **324,31 Ko (99,62 Ko compressé)**, car les six drapeaux n'y sont plus glissés.

**9. Devant les lieux.**

- **Téléphone** : la liste des lieux avait déjà la vignette `PixelFlag` ; elle montre maintenant le vrai drapeau. Partout ailleurs où `PixelFlag` sert (radios, mini-lecteur, lecteur, moments, passeport), le vrai drapeau apparaît sans autre changement.
- **Ordinateur** : un `<select>` ne peut pas montrer d'image. Le menu « Lieu » reste en texte, sans émoji drapeau (un émoji s'affiche différemment, ou en deux lettres, selon le système). Le drapeau du lieu choisi est posé **juste devant le menu**, mis à jour à chaque choix (menu, point de la carte ou « Surprends-moi ») ; sans lieu choisi, la petite antenne. Dans la bulle d'un point de la carte, un petit drapeau précède le nom de chaque lieu. Le reste de la carte ne change pas.
- **Accessibilité** : tous les drapeaux restent décoratifs (`alt=""`), puisque le nom du pays est écrit à côté. Contrastes et tailles inchangés.

## Conséquences

- Changer de version de flag-icons : télécharger la nouvelle archive, relancer `node scripts/build-pixel-flags.js chemin/vers/package` depuis `web/`, refaire et relire la planche des drapeaux (`npm test -- tests/planche-drapeaux.test.js` dans `e2e/`, après `npm run build` dans `web/`), noter la version ici et dans `docs/donnees.md`, et versionner les fichiers produits.
- Ajouter un pays aux lieux : rien à faire si flag-icons a son drapeau ; sinon le test des données échoue, et il faut l'ajouter aux exceptions avec sa raison (il gardera l'antenne).
- Les six drapeaux faits à la main existent en deux endroits : leur source (`src/assets/pixel/flags/`, écrite par `build-pixel-art.js`) et leur copie servie (`public/flags/`). Changer l'un d'eux : modifier `build-pixel-art.js`, le relancer, puis relancer `build-pixel-flags.js`. Après le gel, `build-pixel-art.js` pourra écrire directement dans `public/flags/`.
- `web/public/flags/` contient 250 fichiers versionnés (249 drapeaux et la licence). Ils ne passent pas par Vite : leur nom ne change pas d'une version à l'autre, et le navigateur les garde selon les règles de cache de Render.
