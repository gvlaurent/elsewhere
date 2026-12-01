# Accessibilité d'Elsewhere : ce qui est vérifié

État au 2 décembre 2026 (ELS-107, vérification de la refonte Atlas sur ordinateur ; ELS-110, le tiroir du passeport sur téléphone). Cette note sert de point de départ à **ELS-42** (audit RGAA complet, déclaration d'accessibilité, mentions légales).

Elle dit, critère par critère, **ce qui est conforme, comment c'est prouvé, et ce qui reste à faire**. « Prouvé par un test » veut dire qu'un test automatique le vérifie à chaque modification du code (la CI) : si quelqu'un casse la règle, la croix rouge apparaît sur sa pull request.

Les choix d'accessibilité des écrans du téléphone (maquettes ELS-7, habillage ELS-78) sont dans [`els-7-maquettes.md`](els-7-maquettes.md), section « Accessibilité (RGAA) ». Les tests eux-mêmes sont listés dans [`plan-de-tests.md`](plan-de-tests.md).

## Quelques mots utiles

- **RGAA** : le référentiel français d'accessibilité des sites publics (106 critères). Il reprend les **WCAG**, les règles internationales.
- **Focus** : l'élément qui reçoit les touches du clavier. Il doit toujours se voir (un contour autour de lui).
- **Contraste** : l'écart de luminosité entre un texte et son fond, de 1:1 (invisible) à 21:1 (noir sur blanc). Seuil : 4,5:1 pour un texte courant, 3:1 pour un grand texte (24 px et plus) et pour les contours et formes utiles.
- **Lecteur d'écran** : le logiciel qui lit la page à voix haute (Orca sous Linux, VoiceOver sur Mac et iPhone, TalkBack sur Android). Il lit le **nom** de chaque bouton, et les **annonces** des zones « vivantes » (`aria-live`, `role="status"`).

## Le bilan, critère par critère

| Critère | Conforme ? | Comment c'est prouvé | Reste pour ELS-42 |
| --- | --- | --- | --- |
| **Tout au clavier** (RGAA 12.13, WCAG 2.1.1) | Oui, sur ordinateur | `clavier-ordinateur.test.js` : tout le parcours avec les seules touches (Tab, Maj+Tab, Entrée, Espace, flèches, Échap) — couverture, écoute, inscription, recherche, tamponner, thèmes, carte, Mes moments (réécouter, supprimer, annuler), mini-lecteur, Compte, déconnexion, connexion. Sur téléphone : `version-ordinateur.test.js` et les tests d'interface (écran d'entrée au clavier). | Refaire le parcours à la main avec un vrai lecteur d'écran (liste plus bas). |
| **Ordre du focus logique** (RGAA 12.8) | Oui | Même test : lien d'évitement → recherche → puces de thèmes → carte (un seul arrêt, puis les flèches) → bouton rond → la vue → mini-lecteur. | — |
| **Rien ne piège le focus** (RGAA 12.14, WCAG 2.1.2) | Oui | Même test : après le dernier élément, la touche Tab sort de la page puis revient au lien d'évitement. Échap ferme la liste de la recherche (puis vide le champ), le texte de « Ce qu'on garde » à l'inscription (le focus reste sur le bouton) et la liste d'un point groupé de la carte (`carte-atlas.test.js`). | — |
| **Focus toujours visible** (RGAA 10.7, WCAG 2.4.7 et 1.4.11) | Oui | À **chaque** arrêt de Tab du parcours, le test mesure le contour : plein, 2 px au moins, et **3:1 au moins contre le fond réel** derrière lui, élément dans la fenêtre. Corrigé par ELS-107 : quand un lien disparaît avec sa vue (« Tout le passeport », « Tous mes moments », « Retour au passeport »), le focus tombait sur la page entière, invisible ; il va maintenant à la zone de la vue, entourée de bleu ciel. Seulement dans ce cas : après un clic de souris qui laisse le focus sur la page (sur la carte, sous Safari), il ne bouge pas, et la page ne défile pas vers la colonne (`AtlasShell.test.jsx`). Capture : `els-107-focus-vue-1280x800.png` au rapport de la CI. | Les titres qui reçoivent le focus par le code (Mes moments vide) n'ont pas de contour : ce ne sont pas des commandes, c'est permis, mais à confirmer à l'audit. |
| **Contrastes du texte** (RGAA 3.2, WCAG 1.4.3) | Oui | Deux preuves. `web/src/atlas-tokens.test.js` calcule chaque couple de couleurs du tableau plus bas, et échoue si une couleur de texte du CSS Atlas n'a aucun couple vérifié. `contrastes-ordinateur.test.js` mesure **chaque texte réellement affiché** dans 18 états (survols, erreurs, tampons, puce choisie…), fond réel compris. Corrigé par ELS-107 : le survol d'une ligne de Mes moments (lieu à 3,7:1, tampons à 2,7:1). | Le détail d'un pays et la note « Crée ton passeport » gardent les couleurs de l'ancien habillage (conformes, mais à remplacer). |
| **Contrastes des contours et formes** (RGAA 3.3, WCAG 1.4.11) | Oui | `atlas-tokens.test.js` : contours de focus, cercles des villes, trait du survol, corbeille (tableau plus bas). | — |
| **Noms lus par un lecteur d'écran** (RGAA 11.9 et 6.1) | Oui | `clavier-ordinateur.test.js` lit l'arbre d'accessibilité de Playwright (`ariaSnapshot`) de `/lieux`, `/passeport`, `/moments`, `/connexion`, `/inscription` : aucun bouton, lien ou champ sans nom. Chaque ville de la carte se nomme « Lisbonne, Portugal, 2 radios ». Les boutons icône ont un `aria-label` (« Mettre en pause Lisboa Jazz », « Supprimer le moment de Lisboa Jazz », « Mon compte », « Me connecter »). | Écoute avec un vrai lecteur d'écran. |
| **Annonces** (RGAA 7.5, WCAG 4.1.3) | Oui | Ajouté par ELS-107 : la colonne annonce le nom de la nouvelle vue (« Passeport », « Mes moments », « Mon compte »…) dans une zone `aria-live`, testé par `AtlasShell.test.jsx` et `clavier-ordinateur.test.js`. Déjà là : l'état du lecteur (« En direct »), le titre en cours ou « Titre non transmis par la radio », « Moment tamponné », « Moment supprimé », le nombre de suggestions, les erreurs des formulaires (`role="alert"`). | Vérifier à l'oreille qu'aucune annonce n'est doublée ou coupée. |
| **Zones cliquables de 44 px** (règle du projet ; WCAG 2.5.8 en demande 24) | Oui, avec deux exceptions justifiées | `tailles-ordinateur.test.js` mesure chaque bouton, lien et champ de la carte et de la colonne, aux 4 tailles. Corrigé par ELS-107 : « Tout le passeport » (18 px de haut) et le champ de la recherche (cliquable sur 21 px). Exceptions : les villes de la carte (24 px, chacune s'atteint aussi au clavier et par la recherche, ADR-0027) et la case du consentement (son libellé est cliquable). | — |
| **Moins d'animations** (RGAA 13.8, WCAG 2.3.3) | Oui | `tailles-ordinateur.test.js` avec le réglage « réduire les animations » : ni fondu de la couverture, ni transition des villes. Sur téléphone (ELS-110), la hauteur du tiroir change d'un coup (classe `drawer--still` et règle CSS, `PassportDrawer.test.jsx`). Les autres animations (arrivée du téléphone, tampons) suivent la même règle dans `index.css`. | Vérifier l'écran d'entrée du téléphone (antenne qui pulse). |
| **Gestes doublés de boutons** (RGAA 13.9, WCAG 2.5.1 et 2.5.7) | Oui, sur téléphone (ELS-110) | Le tiroir du passeport se glisse (Pointer Events), mais chaque changement de hauteur a aussi un vrai bouton : la poignée est un `<button>` avec un nom (« Ouvrir l’écoute », « Replier le passeport », « Réduire le passeport ») et `aria-expanded` ; la ligne du mini-lecteur ouvre l'Écoute ; le titre « Passeport » ouvre tout le passeport ; la flèche « Retour » et le bouton retour du téléphone redescendent. Prouvé par `PassportDrawer.test.jsx` (boutons, glissement simulé) et `telephone-tiroir.test.js` (au toucher). Décision : [ADR-0030](adr/0030-tiroir-du-passeport-sur-telephone.md). | Essayer le glissement avec VoiceOver et TalkBack (gestes du lecteur d'écran). |
| **Contenu caché vraiment inatteignable** (RGAA 12.10 et 10.8, WCAG 2.4.3) | Oui, sur téléphone (ELS-110) | En plein écran, la page derrière le tiroir reçoit l'attribut `inert` : ni clic, ni Tab, ni lecteur d'écran n'y vont, et elle perd son rôle de zone principale (une seule à la fois) ; le focus va à la vue du tiroir. Replié ou à mi-hauteur, la page reste utilisable. Prouvé par `PassportDrawer.test.jsx` et `telephone-tiroir.test.js`. Le tiroir respecte la zone sûre du bas (`env(safe-area-inset-bottom)`, `viewport-fit=cover`). | Vérifier `inert` sur un vieil iPhone (Safari 15.5 et plus le connaissent). |
| **Zoom à 200 %** (RGAA 10.4, WCAG 1.4.4) | Oui | `version-ordinateur.test.js` (ELS-79) : un écran de 1280 px zoomé à 200 % passe sur la version téléphone, sans rien couper. | Zoom du texte seul (Firefox) et 400 % (WCAG 1.4.10). |
| **Tailles d'écran** (WCAG 1.4.10) | Oui | `tailles-ordinateur.test.js` en 1024, 1280, 1440 et 1920 px de large : la page ne défile ni de côté ni en hauteur, la carte, la colonne, le bouton de la couverture, le mini-lecteur et les 12 puces de thèmes se voient en entier. Corrigé par ELS-107 : les puces de thèmes défilaient de côté (à 1024 px, 2 sur 12 visibles, et la molette ne les faisait pas défiler) ; elles passent maintenant à la ligne. Téléphone en 360 et 390 px : `telephone-tiroir.test.js` (ELS-110 : tiroir sous 140 px replié, à 55-70 % de l'écran à mi-hauteur, haut à environ 64 px en plein écran, rien qui défile de côté). | — |
| **Langue, titre de page, structure** (RGAA 8 et 9) | En partie | Langue déclarée (`<html lang="fr">`, `web/index.html`). Un seul titre de niveau 1 par page, celui de la vue (`AtlasShell.test.jsx`) ; régions nommées (« Carte des lieux », « Passeport », « En écoute », « Mini-lecteur »). | Le titre de l'onglet reste « Elsewhere » sur toutes les vues (RGAA 8.6 demande un titre par page) ; hiérarchie des titres : à l'audit. |

## Les couples de couleurs vérifiés

Tous calculés par `web/src/atlas-tokens.test.js`, avec la formule des WCAG. Les noms sont ceux des jetons de la refonte (`web/src/atlas-tokens.css`) ou, pour l'ancien habillage, de `web/src/index.css`.

**Texte** (seuil 4,5:1) :

| Texte | Fond | Contraste | Où on le voit |
| --- | --- | --- | --- |
| `--encre` | `--papier` | 11,76:1 | texte sur la carte : « Elsewhere », nom de ville des étiquettes, suggestion survolée ou active de la recherche |
| `--encre-claire` | `--papier` | 5,13:1 | texte secondaire sur la carte : légende, message sous la recherche |
| `--tampon-magenta` | `--papier` | 5,03:1 | ville choisie, « Choisis-la encore » sur la carte |
| `--encre` | `--page-passeport` | 12,18:1 | texte d'une page claire : puce de thème, champ de recherche, info-bulle, vue Écoute, Compte, bouton « Écouter … » de la couverture |
| `--encre-claire` | `--page-passeport` | 5,31:1 | texte secondaire d'une page claire : pays et heure, titre en cours, état du lecteur, info-bulle, « Titulaire » |
| `--tampon-magenta` | `--page-passeport` | 5,21:1 | ville choisie dans la liste d'un point groupé |
| `--page-passeport` | `--encre` | 12,18:1 | texte de la colonne : titres, puce de thème choisie, nom des radios de Mes moments, « Se déconnecter », messages d'erreur |
| `--texte-colonne-2` | `--encre` | 8,54:1 | texte secondaire de la colonne : phrase de la couverture, étiquettes des champs, lieux de Mes moments, compteurs |
| `--tampon-rose` | `--encre` | 6,20:1 | tampon rose, et erreur d'un champ (Connexion) |
| `--tampon-ciel` | `--encre` | 7,91:1 | liens de la colonne (« Retour… », « Tout le passeport »), « Annuler », consigne de la couverture, tampon ciel |
| `--tampon-ocre` | `--encre` | 8,35:1 | tampon ocre, et sa date |
| `--encre` | `--tampon-rose` | 6,20:1 | texte du bouton principal (« Se connecter », « Créer mon passeport ») |
| `--page-passeport` | `--bordure-colonne` | 7,26:1 | texte sur un séparateur de la colonne |
| `--page-passeport` | `--tampon-magenta` | 5,21:1 | pastille « En direct », nombre d'un point groupé choisi |
| `--tampon-magenta-texte` | `--page-passeport` | 6,51:1 | « Tamponner ce moment » et « Moment tamponné » |

**Contours de focus** (seuil 3:1) :

| Contour | Fond | Contraste | Où on le voit |
| --- | --- | --- | --- |
| `--tampon-ciel` | `--encre` | 7,91:1 | dans la colonne (en-tête, vues, mini-lecteur), et autour de la vue elle-même |
| `--tampon-magenta` | `--papier` | 5,03:1 | sur la carte : villes, champ de recherche, puces de thèmes |
| `--tampon-magenta` | `--page-passeport` | 5,21:1 | une ville dans la liste d'un point groupé |
| `--primaire` | `--page-passeport` | 4,85:1 | sur une page claire de la colonne (vue Écoute, détail d'un pays) |
| `--primaire` | `--papier` | 4,69:1 | le lien d'évitement, posé sur la carte |

**Formes utiles** (seuil 3:1) :

| Forme | Fond | Contraste | Où on la voit |
| --- | --- | --- | --- |
| `--encre` | `--papier` | 11,76:1 | cercle d'une ville en direct |
| `--tampon-magenta` | `--papier` | 5,03:1 | ville choisie, ville déjà tamponnée (pointillé) |
| `--tampon-ciel` | `--encre` | 7,91:1 | trait du survol d'une ligne de Mes moments et de « Se déconnecter » |
| `--page-passeport` | `--encre-claire` | 5,31:1 | icône de la corbeille survolée |
| `--tampon-magenta` | `--page-passeport` | 5,21:1 | pointillé de « Tamponner ce moment » |

**Ancien habillage encore visible dans la colonne** (seuil 4,5:1) :

| Texte | Fond | Contraste | Où on le voit |
| --- | --- | --- | --- |
| `--texte` | `--primaire-clair` | 13,88:1 | titre de la note « Crée ton passeport pour tamponner… » |
| `--texte-secondaire` | `--primaire-clair` | 5,03:1 | texte de cette note |
| `--primaire` | `--primaire-clair` | 4,89:1 | lien « Se connecter » de cette note |
| `--sur-primaire` | `--primaire` | 5,28:1 | bouton « Crée ton passeport », lien d'évitement |
| `--primaire` | `--page-passeport` | 4,85:1 | lien « Passeport » du détail d'un pays |
| `--texte-secondaire` | `--page-passeport` | 4,99:1 | nombre de moments du détail d'un pays |
| `--encre` | `--surface` | 13,25:1 | nom de la radio d'un moment du détail d'un pays |
| `--texte-secondaire` | `--surface` | 5,43:1 | lieu d'un moment du détail d'un pays |
| `--erreur` | `--surface` | 6,54:1 | « Supprimer » d'un moment du détail d'un pays |

Trois couleurs ne sont jamais du texte, trop proches de leur fond : `--trait`, `--pointille-carte` et `--bordure-colonne` (traits, séparateurs, points des terres).

## Ce que les tests automatiques ne remplacent pas

Un test vérifie que les noms et les annonces **existent** ; seule une écoute réelle dit s'ils sont **compréhensibles**. À faire par Gabriel, avec Orca (Linux) ou VoiceOver (Mac, Cmd+F5), en préproduction :

1. Ouvrir `/`, appuyer sur Tab : « Aller au contenu, lien ». Continuer jusqu'à « Écouter <Ville>, <heure>, bouton », Entrée : on entend « Mettre en pause <radio>, bouton », et le son part.
2. Dans la vue Écoute : l'état « En direct » est annoncé quand le son arrive ; en lisant la vue, on entend le titre en cours, ou « Titre non transmis par la radio ».
3. Sur la carte (Tab jusqu'à une ville) : « Lisbonne, Portugal, 2 radios, bouton » ; les flèches passent à la ville voisine, qui est lue.
4. Dans la recherche, taper « lis » : le nombre de suggestions est annoncé, et les flèches lisent « Lisboa Jazz — Lisbonne, Portugal ».
5. Une puce de thème : « Jazz, bouton bascule, non enfoncé », puis « enfoncé » après Espace.
6. « Tamponner ce moment » : on entend « Moment tamponné ».
7. « Tout le passeport » : on entend « Passeport » (le nom de la vue), et Tab repart dans la vue.
8. Mes moments, corbeille : « Moment supprimé » est annoncé, Tab mène à « Annuler ».

## Ce qui reste pour ELS-42

- L'**audit RGAA complet** (106 critères), page par page, sur ordinateur et téléphone, avec un vrai lecteur d'écran (liste ci-dessus) et TalkBack sur Android.
- La **déclaration d'accessibilité** (obligatoire pour un service public, conseillée ici) : état de conformité, résultats de l'audit, contact, voies de recours.
- Les **mentions légales** (éditeur, hébergeur Render, données personnelles).
- Le **titre de l'onglet** propre à chaque vue, et la hiérarchie des titres de la colonne.
- Le **zoom du texte seul** et le zoom à 400 % (WCAG 1.4.10).
- Les couleurs de l'**ancien habillage** encore visibles dans la colonne (note « Crée ton passeport », détail d'un pays) : conformes, mais à remplacer par les jetons Atlas avec le ticket qui reprendra ces écrans.
