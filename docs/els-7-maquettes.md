# ELS-7 — Maquettes du MVP et enchaînement des écrans

Maquettes mobiles (390 × 844) du produit minimum présenté à la soutenance Jedha du 14 décembre 2026. Elles traduisent le périmètre Must du PRD (F1 à F7), le guide du lieu (J4, alors demandé par Jedha ; depuis le 29/11/2026, piste après le MVP : voir l'écart n° 4 du PRD) et la décision du 10 novembre : Elsewhere ne propose que des radios musicales.

- **Maquettes (Figma)** : https://www.figma.com/design/Xb3pF4tQ0bo3WLuQrk5iLU
- **Schéma de navigation (FigJam)** : https://www.figma.com/board/7qL2rGfQvIQdi2996D029e
- **Point de départ visuel** : la maquette V3 (palette crème et bleu, carte du monde), visible dans la page « Historique » du fichier Figma. Le nom « Radio Monde » y est remplacé par « Elsewhere ».

## Écrans

| # | Écran | Fonctionnalité | Ce qu'il montre |
| --- | --- | --- | --- |
| 01 | Lieux (accueil) | F1, A1 | Lieux curés avec heure locale et nombre de radios en direct, recherche d'un lieu, sans compte |
| 02 | Tableau du direct — Dakar | F1 | Titre en cours de chaque station, ou « titre indisponible » écrit en toutes lettres |
| 03 | Thèmes | F2 | Liste fermée de thèmes, avec le nombre de radios qui les jouent maintenant |
| 04 | Thème — Highlife | F2, F3 | Stations de plusieurs lieux ; « radio suivante » reste dans le thème ; mini-lecteur |
| 05 | Thème vide — Fado | F2 | Message honnête et thème voisin proposé, jamais une station au hasard |
| 06 | Lecteur | F3, F5, F12 | Station, lieu, heure locale, titre relevé et son âge, radio suivante, garder ce moment, chercher ce titre |
| 07 | Lecteur — flux en panne | F3, C8 | Cause expliquée, radio suivante du même lieu, réessayer, signaler |
| 08 | Garder ce moment — créer un compte | F4, F5, C2 | Le moment est gardé sans ressaisie ; consentement non pré-coché |
| 09 | Connexion | F4, C1 | Connexion, mot de passe oublié |
| 10 | Passeport | F6 | Moments rangés par pays, privé par défaut |
| 11 | Passeport — un pays | F6 | Moments du plus récent au plus ancien, titre ou « titre indisponible », thème d'entrée |
| 12 | Compte et données | F7, C3 | Export, modification, déconnexion, suppression confirmée par e-mail |
| 13 | Guide du lieu — Dakar | J4 (Jedha) | Réponse sourcée par une fiche de curateur ; « je ne sais pas » hors fiches |

Le fichier contient aussi les **composants** réutilisés par tous les écrans (boutons, puce de thème, lignes de station, mini-lecteur, barre d'onglets) et les **couleurs nommées** (variables Figma `Elsewhere`), qui deviendront les variables CSS de l'interface React.

Hors maquettes, car hors périmètre du produit minimum : listes personnalisées (F8), espace administrateur (F10), raccourcis (F11).

## Historique des maquettes

Le fichier Figma a une seconde page, **Historique**, qui garde la trace des maquettes faites sous l'ancien nom Radio Monde. Elles ne sont plus la référence.

| # | Élément | Fichier d'origine |
| --- | --- | --- |
| 1 | Premier jet, versions 1 et 2 | `figma/test_maquette_V1.png` |
| 2 | Version 3, référence visuelle | `figma/maquette_V3_reference.png` |
| 3 | Prototype graphique, reconstruit en calques Figma (textes modifiables) | `figma/ecrans_editables.svg`, `prototype/assets/ecran_1.webp`, `ecran_2.webp` |
| 4 | Ce qui a changé pour le MVP | — |

Figma est désormais la seule source de ces maquettes : le dossier `figma/` a été retiré du dépôt. Les fichiers restent récupérables dans l'historique Git (commit `6869406`). Les images du prototype, utilisées par `prototype/style.css`, restent dans `prototype/assets/`.

## Accessibilité (RGAA)

Les choix sont aussi notés dans le cadre « Accessibilité (RGAA) » du fichier Figma.

- **Contrastes** (critère 3.2), recalculés selon la formule WCAG pour l'habillage du prototype (ELS-78, [ADR-0015](adr/0015-habillage-pixel-art-et-ecran-d-entree.md)) :

  | Couleurs | Usage | Contraste |
  | --- | --- | --- |
  | `#0F2747` sur `#FCFAF6` | texte principal sur le fond crème | 14,4:1 |
  | `#5D6B7D` sur `#FCFAF6` / blanc / `#E5FAFF` | texte secondaire | 5,2:1 / 5,4:1 / 5,0:1 |
  | `#126CC5` sur `#FCFAF6` / blanc | liens, texte bleu | 5,1:1 / 5,3:1 |
  | blanc sur `#126CC5` | boutons principaux (pilules bleues) | 5,3:1 |
  | `#126CC5` sur `#E5FAFF` | puces de thème, boutons secondaires (pilules bleu clair) | 4,9:1 |
  | `#B3261E` sur `#FCFAF6` / blanc sur `#B3261E` | erreurs, bouton « supprimer » | 6,3:1 / 6,5:1 |
  | blanc sur `#2D8AFF` | icône du gros bouton lecture et des boutons ronds (forme, pas texte) | 3,4:1 |
  | `#2D8AFF` sur `#FCFAF6` | contour du gros bouton lecture, repère de l'onglet actif | 3,3:1 |
  | `#5D6B7D` sur `#FCFAF6` | contour des champs de formulaire | 5,2:1 |

  Tout texte dépasse 4,5:1, toute forme utile dépasse 3:1. Le bleu lumineux du prototype `#2D8AFF` n'est jamais utilisé pour du texte (3,3:1) : le texte bleu passe au bleu foncé `#126CC5`. Le gris clair des étiquettes du prototype (`#8A96A6`, 2,9:1) n'est pas repris.
- **Illustrations décoratives** : la carte du monde en pixels, l'antenne et le logo en onde n'ont aucune information ; elles ont un texte de remplacement vide (`alt=""`) et le lecteur d'écran les ignore. La carte ne montre pas où sont les radios.
- **Animations** (critère 13.8) : la lumière de l'antenne de l'écran d'entrée et la lueur du bouton lecture cessent de pulser si le système demande moins d'animations (`prefers-reduced-motion`) ; la sortie de l'écran d'entrée devient alors un simple fondu, et les lieux arrivent sans zoom. La forme d'onde du lecteur est toujours immobile : elle ne fait pas croire à un niveau sonore. Aucune ne clignote plus de trois fois par seconde.
- **Écran d'entrée** : toute l'antenne est un vrai bouton, nommé par la consigne visible « Touchez l'antenne pour commencer » (« Cliquez sur l'antenne pour commencer » à la souris, ELS-79), utilisable au clavier (Entrée, Espace), avec un focus visible ; il ne lance aucun son.
- **Pas d'information par la couleur seule** (critère 3.1) : « Titre indisponible » est écrit, avec une icône, en plus du gris.
- **Zones tactiles** d'au moins 44 × 44 px : boutons, onglets, lecture, retour, case de consentement.
- **Icônes accompagnées d'un libellé visible** ; dans le code, les boutons-icônes auront un nom accessible (`aria-label`).
- **Formulaires** (critère 11.1) : étiquette visible au-dessus de chaque champ, aide sous le champ mot de passe.
- **Messages d'erreur** qui donnent la cause et une action (flux en panne, thème vide).
- **Pas de lecture automatique** (critère 4.10) : le son ne démarre qu'après une action.

## Carte de navigation sur ordinateur (ELS-86)

Les maquettes Figma et le schéma FigJam décrivent le téléphone, qui ne change pas. Sur ordinateur (64rem de large et plus), depuis ELS-86 et son complément ELS-87 ([ADR-0021](adr/0021-page-lieux-ecran-unique-sur-ordinateur.md)), la page Lieux est l'écran unique où l'on écoute : on n'y ouvre plus le tableau du direct (02), le lecteur (06, 07) ni les thèmes (03, 04, 05), qui sont repris dans la page et dans le bandeau de lecture.

```mermaid
flowchart LR
    E86n0["Écran d'entrée<br/>(à chaque ouverture par /)"] --> E86n1["Lieux (01, ordinateur)<br/>carte + Thème, Lieu, Radio<br/>Écouter, Surprends-moi"]
    E86n1 -- "Écouter / Surprends-moi" --> E86n2["Bandeau de lecture<br/>(06 et 07 en bas de l'écran)<br/>Garder ce moment"]
    E86n2 -- "visiteur : bulle (08)" --> E86n3["Inscription ou connexion<br/>(08, 09)"]
    E86n3 -- "moment en attente :<br/>/lecteur → /lieux" --> E86n1
    E86n5["/lieux/:id, /lecteur, /themes<br/>ou /themes/:slug ouverts<br/>directement (ELS-87)"] -- "renvoi (thème choisi<br/>pour /themes/:slug)" --> E86n1
    E86n1 --- E86n6["Passeport, moments,<br/>compte (10, 11, 12)"]
```

| Maquette du téléphone | Sur ordinateur |
| --- | --- |
| 01 Lieux | La carte du monde et la carte « Lieux en direct » : menus « Thème », « Lieu » et « Radio », « Écouter » et « Surprends-moi » centrés |
| 02 Tableau du direct | Le menu « Radio » (nom et titre récent de chaque radio du lieu) ; `/lieux/:id` ramène à la page Lieux avec ce lieu choisi |
| 06 Lecteur | Le bandeau de lecture : drapeau, station, lieu et heure locale, titre et son âge ou « Titre indisponible », pause, radio suivante, état, « Garder ce moment » ; `/lecteur` ramène à la page Lieux |
| 07 Flux en panne | Une bulle au-dessus du bandeau : la cause, « Réessayer », « Radio suivante » |
| 08 Créer un compte pour garder ce moment | Une bulle au-dessus du bandeau, avec « Fermer » |
| 03 Thèmes, 04 et 05 Un thème | Le menu « Thème » de la page Lieux ; pas d'onglet Thèmes, et `/themes` et `/themes/:slug` ramènent à la page Lieux, avec ce thème choisi (ELS-87). Un moment gardé avec un thème choisi enregistre ce thème |

Captures : `docs/images/els-86-jazz-1280x800.png` (thème Jazz choisi, une radio en cours) et `docs/images/els-86-garder-ce-moment-1440x900.png` (« Garder ce moment » et son invitation).

## Limites

- Les stations, titres et chiffres sont des **exemples** : ce ne sont pas des relevés réels.
- Les contrastes ont été recalculés sur l'interface codée avec l'habillage du prototype (ELS-78).
- Les maquettes Figma sont en version mobile seulement. La version large (ordinateur) a été traitée directement dans l'interface React (ELS-79, [ADR-0016](adr/0016-version-ordinateur-navigation-unique-et-barre-de-lecture.md)) : au-delà de 1024 px, la barre d'onglets devient un menu à gauche, le mini-lecteur une barre de lecture en bas, et les écrans passent en deux colonnes, avec les mêmes composants, couleurs et contrastes. Captures : `docs/images/els-79-*.png`.
