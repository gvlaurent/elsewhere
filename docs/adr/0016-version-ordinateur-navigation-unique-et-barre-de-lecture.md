# ADR-0016 : sur ordinateur, les mêmes composants changent de forme par le CSS, au-delà de 1024 px : menu latéral, deux colonnes et barre de lecture en bas

Date : 29 novembre 2026 (ELS-79). Statut : accepté ; remplacé en partie par l'[ADR-0026](0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) (refonte Atlas, ELS-109, 1er décembre 2026, en cours) : les points 2 (le menu latéral) et 3 (la barre de lecture, devenue bandeau), remplacés par la carte à gauche et la colonne passeport à droite : **ELS-97 les remplace, codé** (plus de menu latéral ni de barre de lecture sur ordinateur ; `TabBar` et `MiniPlayer` ne servent plus qu'au téléphone) ; le point de rupture de 64rem (point 1) est gardé. Remplacé aussi en partie par l'ADR-0021 (ELS-86, ELS-87). La page des lieux sur ordinateur a changé de forme avec l'[ADR-0017](0017-carte-des-lieux-sur-ordinateur-et-entree-a-chaque-visite.md) (ELS-80) : la carte n'est plus décorative (une antenne par lieu), et la liste laisse place aux menus « Lieu » et « Radio » et à « Surprends-moi ». La ligne « Lieux » du tableau du point 4 est remplacée par cette décision. Depuis l'[ADR-0021](0021-page-lieux-ecran-unique-sur-ordinateur.md) (ELS-86), la page Lieux est l'écran unique de l'ordinateur : la barre de lecture devient le bandeau de lecture, qui porte tout le lecteur et n'est plus un lien ; l'écran Lecteur et le tableau du direct ramènent à la page Lieux. Le point 3 et les lignes « Lecteur » et « Tableau du direct, page d'un thème » du tableau du point 4 sont remplacés par cette décision (la carte `world-map--aside` a disparu avec ELS-87, ses deux écrans ne s'affichant plus sur ordinateur). Avec ELS-87 (ADR-0021, section 5), la page Thèmes ramène aussi à la page Lieux, et le point 2 est remplacé en partie : le menu n'a plus les mêmes liens sur ordinateur (pas d'onglet Thèmes), et `TabBar` choisit ses onglets en JavaScript selon la largeur (`useDesktop`), ce que l'option écartée « un second composant de navigation… choisi par JavaScript selon la largeur » refusait. La raison : c'est la même détection que celle des renvois de `/themes` et `/themes/:slug`, qu'aucune règle CSS ne peut faire. Le risque qui avait fait écarter cette option ne revient pas : il reste un seul composant de navigation et un seul jeu de liens. Avec ELS-88, les règles en deux colonnes de `split` et `player-layout`, qui ne servaient plus à aucun écran affiché sur ordinateur, sont retirées d'`index.css` : la première conséquence ci-dessous (« pour deux colonnes, il entoure ses parties de `split`… ») ne vaut plus ; un écran ajouté plus tard qui voudrait deux colonnes sur ordinateur aurait ses propres règles.

## Contexte

Jusqu'ici, l'interface était une colonne de téléphone (430 px au plus, `.app-shell`) posée au milieu d'un écran d'ordinateur vide. Gabriel présentera l'application à la soutenance du 14 décembre, probablement sur un ordinateur. Il a choisi la disposition : un menu à gauche (logo, nom, puis les entrées de la barre d'onglets), le contenu en deux colonnes, une barre de lecture fixe en bas, sur toute la largeur.

Contraintes :

- **le téléphone ne doit pas changer** : l'habillage d'ELS-78 ([ADR-0015](0015-habillage-pixel-art-et-ecran-d-entree.md)) reste au pixel près ;
- **aucune fonction nouvelle** : ni bouton du prototype absent du produit (« Surprends-moi », favoris, recherche, précédent, volume), ni route, ni donnée. La carte du monde reste décorative : les lieux n'ont pas de coordonnées ;
- **pas deux navigations** lues par un lecteur d'écran, et un ordre de lecture logique : menu, contenu, barre de lecture ;
- accessibilité RGAA : clavier, focus visible, contrastes inchangés, `prefers-reduced-motion`, zoom à 200 % sans contenu coupé ;
- les tests existants (Vitest et Playwright) reposent sur des noms de rôles et de classes : on les garde.

## Décision

**1. Un seul point de rupture, `@media (min-width: 64rem)`**, soit 1024 px avec la taille de texte par défaut. En dessous, rien ne change. Il est écrit **en rem** et non en px : il suit ainsi le zoom du navigateur. Un écran de 1280 px zoomé à 200 % n'a plus que 640 px utiles et reçoit la version téléphone, qui tient dans cette largeur sans défilement de côté (RGAA 10.4). 1024 px est la largeur où deux colonnes lisibles (une liste de cartes d'au moins 20 rem et une carte du monde plus large qu'un téléphone) tiennent à côté d'un menu de 15 rem.

**2. Une seule navigation, qui change de forme.** `TabBar` reste l'unique `<nav aria-label="Navigation principale">`. Sur ordinateur, le CSS la colle à gauche, sur toute la hauteur, et met ses entrées en colonne, avec les mêmes libellés, les mêmes icônes et le même ordre. En tête, le logo en onde et le nom « Elsewhere » (`tab-bar__brand`), cachés sur téléphone par `display: none`, ce qui les tait aussi pour un lecteur d'écran. L'entrée courante garde `aria-current="page"` (posé par `NavLink`) et se voit autrement que par la couleur : fond bleu clair, texte en gras, et le même « pixel » carré que sur téléphone, placé à droite.

- **Ordre dans la page** : `Layout` place maintenant le menu **avant** le contenu (`main`), et le mini-lecteur après. C'est l'ordre de lecture et de la touche Tab, sur ordinateur comme sur téléphone. Sur téléphone, la barre d'onglets est fixée en bas par le CSS : son rendu ne change pas.
- **Lien d'évitement** (« Aller au contenu », RGAA 12.7) : le premier élément atteint par Tab, caché au-dessus de l'écran jusqu'à ce qu'il reçoive le focus. Puisque le menu passe avant le contenu, il évite de traverser ses quatre liens à chaque écran. Il donne le focus à `main` (`tabIndex={-1}`) par le code, sans changer l'adresse ni l'historique.

**3. La barre de lecture est le mini-lecteur restylé.** `MiniPlayer` reste un seul composant, avec le même nom accessible (« Mini-lecteur ») et les mêmes données. Sur ordinateur, le CSS le fixe en bas, sur toute la largeur, et le menu s'arrête au-dessus de lui. Il montre :

- le drapeau, le nom de la station et **son lieu** (`mini-player__place`, « Lagos, Nigeria »), puis le titre en cours, ou l'état (« En pause », « Radio en panne »…), ou « Titre indisponible » : jamais un faux titre ;
- lecture / pause, puis **« Radio suivante »** (`mini-player__next`), seulement s'il y a une autre radio dans la liste d'entrée, comme sur l'écran Lecteur ;
- un seul lien, vers le lecteur : toute la partie station et titre.

Le lieu et « Radio suivante » sont cachés sur téléphone par `display: none` : le mini-lecteur des maquettes ne change pas. Le contenu ne passe jamais sous la barre : pendant l'écoute, le bas de l'écran réserve sa hauteur (`--hauteur-barre` plus une marge).

- **Comme le mini-lecteur, la barre se cache sur l'écran Lecteur**, qui montre déjà tout en grand : deux boutons « Mettre en pause » sur la même page seraient ambigus pour un lecteur d'écran.
- **« Garder ce moment » n'est pas dans la barre**, bien que la maquette de Gabriel l'y esquisse : ses suites (confirmation annoncée, proposition de créer un compte, erreur et « Réessayer ») ne tiennent pas dans une barre de 88 px. La barre mène au lecteur en un clic, où le bouton est à droite, bien en vue.

**4. Le contenu en deux colonnes, par écran**, avec une largeur maximale (`--largeur-contenu` : 76 rem) et une largeur de lecture pour les textes (`--largeur-texte` : 40 rem). Les écrans reçoivent de **simples enveloppes** (`<div>` sans marge, ni bordure, ni rembourrage sur téléphone : les marges de leurs enfants s'y fondent comme avant), qui deviennent des grilles sur ordinateur :

| Écran | Sur ordinateur |
| --- | --- |
| Lieux (`places-layout`) | à gauche la carte du monde en grand et la phrase d'accueil ; à droite « Lieux en direct », à la taille d'un titre de page, et la liste. Le menu montre déjà le logo et « Elsewhere » : le titre `<h1>` « Elsewhere » de la page n'est plus dessiné, pour ne pas le répéter, mais il reste lu par les lecteurs d'écran (texte masqué visuellement : une boîte d'un pixel, découpée) |
| Tableau du direct, page d'un thème (`split`) | à gauche l'en-tête et une carte du monde décorative (`world-map--aside`, cachée sur téléphone) ; à droite la note sur les titres et les stations. La colonne de gauche reste en vue quand la liste défile (`position: sticky`) |
| Lecteur (`player-layout`) | à gauche la carte du monde et la carte de la station ; à droite le titre en cours, les commandes, l'état et « Garder ce moment ». C'est **l'ordre du téléphone**, coupé en deux : le DOM ne change pas d'ordre |
| Passeport, un pays, mes moments | une grille de cartes (`passport-list`, `moment-list`) plutôt qu'une longue colonne étirée ; le détail d'un pays reste sur sa propre page |
| Connexion, inscription, compte (`page-narrow`) | une colonne centrée de 30 rem (480 px) |
| Thèmes, page introuvable, écrans privés sans compte | une colonne, dont les textes ne dépassent pas 40 rem |
| Écran d'entrée | même mise en page : il est déjà centré, et son image n'est jamais agrandie au-delà de 524 px (ADR-0015). Seule la consigne change avec le pointeur (point 5) |

**5. La consigne de l'écran d'entrée suit le pointeur, pas la largeur.** « Touchez l'antenne » sonne faux à la souris. Avec un pointeur fin qui survole (souris, pavé tactile : `(hover: hover) and (pointer: fine)`), elle devient « Cliquez sur l'antenne pour commencer » ; au doigt, elle reste « Touchez l'antenne pour commencer ». Le texte étant dans le JSX, et nommant aussi le bouton (`aria-labelledby`), la question est posée au navigateur par `matchMedia`, dans le crochet `hooks/use-fine-pointer.js`, qui suit aussi un changement (une souris branchée sur une tablette). Un navigateur qui ne sait pas répondre garde « Touchez ». On suit le pointeur et non la largeur : une tablette large se touche, un petit écran d'ordinateur se clique.

**6. Preuve que le téléphone n'a pas changé.** Les captures des onze écrans en 390 px, faites avant et après le changement dans le même jeu de données, sont identiques pixel pour pixel, hors données variables (heure d'un moment horodaté par le serveur, adresse e-mail tirée au hasard), masquées pour la comparaison. Les tests Vitest et de bout en bout existants passent ; seul l'outil commun `passEntryScreen` (`e2e/support/fixtures.js`) accepte maintenant les deux consignes de l'écran d'entrée.

## Options écartées

- **Un second composant de navigation pour l'ordinateur** (un `<SideMenu>` à côté de `TabBar`), choisi par JavaScript selon la largeur : deux jeux de liens à tenir à jour, et le risque de les lire deux fois. Un seul composant changé par le CSS n'a pas ce risque, et ne dépend pas de JavaScript pour la mise en page.
- **Changer la consigne de l'écran d'entrée par le CSS** (deux textes, l'un caché) : le nom du bouton, calculé à partir de la consigne, dépendrait de la façon dont chaque lecteur d'écran traite le texte caché ; un seul texte, choisi par `matchMedia`, nomme le bouton sans ambiguïté.
- **Garder le titre « Elsewhere » dessiné sur la page des lieux** : il répétait, juste à côté, le logo et le nom du menu. Le supprimer aurait retiré son `<h1>` à la page d'accueil.
- **Un point de rupture en px** (`1024px`) : il ne suit pas le zoom du navigateur ; à 200 %, la version ordinateur s'afficherait dans 640 px utiles, colonnes écrasées.
- **Réordonner les éléments du lecteur par le CSS** (`order`, grilles à placement explicite) pour mettre les commandes à gauche et le titre à droite : l'ordre visuel aurait différé de l'ordre de lecture, ou le DOM du téléphone aurait changé. Couper la page dans l'ordre existant garde les deux identiques.
- **Une barre de lecture qui reste sur l'écran Lecteur** : deux jeux de boutons lecture et radio suivante sur la même page.
- **Une carte du monde où l'on clique sur les lieux** : les lieux n'ont pas de coordonnées, et ce serait une fonction nouvelle.
- **Agrandir l'écran d'entrée** : son image deviendrait floue.

## Conséquences

- Un écran ajouté plus tard s'affiche bien sur ordinateur sans rien faire (une colonne, textes limités à 40 rem) ; pour deux colonnes, il entoure ses parties de `split`, `split__aside` et `split__main`.
- Un élément propre à l'ordinateur se cache sur téléphone par `display: none` dans le bloc « Version ordinateur » d'`index.css`, jamais par une simple transparence : il doit aussi être tu pour un lecteur d'écran.
- `Layout` place le menu avant le contenu : un test qui compte les liens de la page dans l'ordre (`.first()`) trouve maintenant ceux du menu en premier.
- Les tests de bout en bout tournent aussi en grand écran : `e2e/tests/version-ordinateur.test.js` (1280 × 800, souris et clavier), et les deux tests de la politique de contenu de `securite-en-tetes.test.js` sur les deux mises en page.
