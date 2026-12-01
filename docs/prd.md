# PRD Elsewhere — version solo pour la certification CDA

> **Source et statut.** Copie fidèle du document Claude Docs « PRD Elsewhere — version solo certification CDA » (version 1 du 30 octobre 2026), importée dans le dépôt le 11 novembre 2026 (ELS-62). Ce fichier fait désormais foi : toute modification du périmètre passe par une pull request.
>
> **Gel des fonctionnalités : depuis le 29 novembre 2026 (ELS-30), jusqu'à la soutenance du 14 décembre 2026.** Seules les corrections de défauts, la documentation et les réglages de mise en ligne entrent dans le code (`CONTRIBUTING.md`). **Six exceptions, décidées par Gabriel : le 29 novembre 2026, ELS-70, la capitale de chaque pays devient un lieu** (écart n° 10 ci-dessous), **ELS-85, un drapeau en pixels pour chaque pays** (écart n° 11), **et ELS-86, sur ordinateur, tout se passe sur la page Lieux** (écart n° 12) ; **le 30 novembre 2026, ELS-92, chercher un lieu par son nom sur téléphone** (écart n° 13), **ELS-89, repérer les stations qui donnent leurs titres** (écart n° 14), qui prépare ELS-90, **et ELS-90, les titres en cours dès l'ouverture d'un lieu** (écart n° 15). **Gel levé pour la refonte Atlas** : le 1er décembre 2026, Gabriel décide de lancer toute la refonte Atlas (le ticket parent ELS-95 et ses sous-tickets, sauf ELS-108 qui reste en attente ; écart n° 16 ci-dessous) sans attendre le 14 décembre ; ses sous-tickets n'ont pas besoin d'exception chacun ([ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md), qui dit le risque assumé et comment on le limite). Pour tout le reste, le gel tient. Bilan livré / reporté : [`docs/bilan-mvp.md`](bilan-mvp.md).
>
> **Écarts connus avec les décisions prises depuis le 30 octobre**, à arbitrer dans des tickets dédiés. En attendant, la décision du Journal Elsewhere ou du ticket Linear l'emporte sur le texte ci-dessous :
>
> 1. **Radios musicales uniquement** (décision du 10 novembre). Le PRD parle des « radios du monde entier » sans restriction.
> 2. ~~**Persona principal**~~ : **tranché le 11 novembre 2026** (ELS-63). Julien reste le persona principal, Aminata la secondaire, comme dans la section 3.
> 3. **Calendrier (section 10)** : le PRD place le développement entre le 5 janvier et le 8 février. Le projet Linear prévoit un produit minimum codé et déployé pour la soutenance du 14 décembre (jalons S1 à S4), avec le déploiement continu dès le S1 (ELS-15).
> 4. ~~**Guide du lieu (J4, chatbot RAG)**~~ : **tranché le 29 novembre 2026** (ELS-75). Ni Jedha ni le référentiel CDA ne l'exigent : il n'est plus planifié en S4 et ne fait pas partie du MVP du 14 décembre. Il devient une piste après le MVP (ELS-27, Backlog), sauf si le jury du RNCP demande un agent (section 8). L'écran 13 des maquettes (ELS-7) reste un dessin, non codé.
> 5. **Métadonnées (section 6)** : le test est fait (ELS-5). Un tiers des radios musicales donnent un vrai titre, et la règle actuelle afficherait 29 % de faux titres. La classification stricte est codée (ELS-71, [ADR-0010](adr/0010-titre-releve-pendant-l-ecoute.md)) : le titre est relevé pendant l'écoute, et refusé dans le doute.
> 6. ~~**Questions ouvertes (section 11)**~~ : **tranché le 11 novembre 2026** (ELS-66). L'annuaire est choisi (Radio Browser, ELS-6). Le projet est présenté en solo au jury RNCP ; seule la présentation Jedha de 5 minutes du 14 décembre se fait en équipe (voir la section 1). Les dates du jury et la question de l'agent restent ouvertes en section 11.
> 7. ~~**Modèle de données (section 7)**~~ : **tranché le 11 novembre 2026** (ELS-63). 9 tables, `track_plays` remplacé par deux colonnes de `stations`. La section 7 est à jour.
> 8. ~~**Écrans visés**~~ : **tranché le 11 novembre 2026** (ELS-64). Le PRD ne disait pas sur quels écrans tourne Elsewhere : c'est une application web responsive, pour mobile et desktop, avec une seule base de code. Voir les sections 4 et 7. Les contraintes de l'audio sur mobile sont traitées dans ELS-65.
> 9. **« Surprends-moi » et la carte des lieux sur ordinateur** : **décidé par Gabriel le 29 novembre 2026** (ELS-80, [ADR-0017](adr/0017-carte-des-lieux-sur-ordinateur-et-entree-a-chaque-visite.md)). Sur ordinateur, chaque lieu est une antenne cliquable sur la carte du monde, on choisit le lieu et la radio dans deux menus, et **« Surprends-moi »** lance une radio au hasard (un lieu qui a des radios en direct, puis une de ses radios). C'est une fonction de la version ordinateur (F13, section 5) ; le téléphone garde la liste des lieux. Le modèle de données gagne la position des lieux (section 7). **Remplacé en partie par l'écart n° 16** (refonte Atlas) : la carte arrive aussi sur téléphone, et les menus « Lieu » et « Radio » disparaissent.
> 10. **Exception au gel : la capitale de chaque pays** : **décidé par Gabriel le 29 novembre 2026** (ELS-70, [ADR-0019](adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md)). Malgré le gel des fonctionnalités, Elsewhere ajoute aux six lieux de départ la capitale de chaque pays présent dans la source (194 pays, capitales tirées de Natural Earth, 196 lieux en tout ; les cas laissés de côté, dont la Palestine et Nauru, sont listés dans l'ADR-0019), pour remplir les thèmes presque vides. Sur ordinateur, la carte passe en points (des ondes seulement sur le lieu choisi et au survol ; sans mât d'antenne depuis ELS-83) et « Surprends-moi » tire sa radio par l'API. Les autres villes restent hors périmètre.
> 11. **Exception au gel : un drapeau en pixels pour chaque pays** : **décidé par Gabriel le 29 novembre 2026** (ELS-85, [ADR-0020](adr/0020-drapeaux-en-pixels-de-tous-les-pays-tires-de-flag-icons.md)). Malgré le gel des fonctionnalités, chaque pays a son drapeau en pixels (18 × 12), fabriqué automatiquement à partir de la bibliothèque libre flag-icons (licence MIT) : 249 pays, dont les six dessinés à la main, qui gardent leur dessin. Les drapeaux sont chargés à la demande. Sur ordinateur, le drapeau du lieu choisi est devant le menu « Lieu », et un petit drapeau précède chaque lieu dans la bulle de la carte. Un pays sans drapeau dans la source garde l'antenne : jamais un faux drapeau.
> 12. **Exception au gel : sur ordinateur, tout se passe sur la page Lieux** : **décidé par Gabriel le 29 novembre 2026** (ELS-86, [ADR-0021](adr/0021-page-lieux-ecran-unique-sur-ordinateur.md)). Malgré le gel des fonctionnalités, sur ordinateur seulement : l'écran Lecteur et le tableau du direct d'un lieu disparaissent (leurs adresses ramènent à la page Lieux) ; le bandeau de lecture porte tout le lecteur (titre, commandes, état, « Garder ce moment », problèmes du flux) ; un filtre « Thème » restreint les menus « Lieu » et « Radio » et le tirage de « Surprends-moi », la carte gardant tous ses points ; « Écouter » et « Surprends-moi » sont centrés. Complément du même jour (ELS-87) : la page Thèmes disparaît aussi sur ordinateur (pas d'onglet, `/themes` et `/themes/:slug` ramènent à la page Lieux, avec le thème choisi dans le filtre), et un moment gardé avec un thème choisi enregistre ce thème (celui du lancement de la radio). Le téléphone ne change pas. L'API gagne un paramètre facultatif `?theme=` sur `GET /api/places`, `GET /api/places/{id}/stations` et `GET /api/places/random`, sans migration. **Remplacé en partie par l'écart n° 16** (refonte Atlas) : le bandeau de lecture, le menu « Thème » et les boutons centrés disparaissent, au fil des tickets.
> 13. **Exception au gel : chercher un lieu par son nom sur téléphone** : **décidé par Gabriel le 30 novembre 2026** (ELS-92, story A1 d'Aminata, Must). Malgré le gel des fonctionnalités, la page Lieux du téléphone gagne le champ de recherche des maquettes (écran 01, ELS-7) : la liste se filtre à chaque lettre, sur le nom du lieu et du pays en français, sans tenir compte des accents ni des majuscules (« dak » et « senegal » trouvent Dakar). Le filtre se fait dans le navigateur, sur la liste déjà reçue : aucune nouvelle route, aucune migration. Aucun résultat : un message clair et un bouton qui vide le champ ; le nombre de résultats est annoncé aux lecteurs d'écran. Sur ordinateur, le menu « Lieu » ne change pas.
> 14. **Exception au gel : repérer les stations qui donnent leurs titres** : **demandé par Gabriel le 30 novembre 2026** (ELS-89, [ADR-0022](adr/0022-test-des-titres-a-l-import.md)). Malgré le gel des fonctionnalités, la commande d'import lit une fois le flux de chaque station « à tester » (jamais testée, ou testée il y a plus de 30 jours), avec le lecteur ICY et la classification stricte de l'ADR-0010, et range dans la base si elle donne ses titres (oui, non, pas encore testé, avec la date du test). Le rapport d'import compte ces stations, au total et pour les six lieux de départ. Rien ne change à l'écran : ce ticket prépare ELS-90, le moment « waouh » d'Aminata (section 3), qui affichera les titres dès l'ouverture d'un lieu. Le modèle de données gagne deux colonnes de `stations` (section 7, migration 005).
> 15. **Exception au gel : les titres en cours dès l'ouverture d'un lieu** : **demandé par Gabriel le 30 novembre 2026** (ELS-90, moment « waouh » d'Aminata, section 3 ; [ADR-0023](adr/0023-titres-en-cours-des-l-ouverture-d-un-ecran.md), qui remplace le point « Pas de lecture à l'ouverture d'un écran » de l'ADR-0010). Malgré le gel des fonctionnalités, à l'ouverture d'un lieu ou d'un thème, l'écran s'affiche tout de suite avec ce qui est en base, puis le titre en cours de chaque station « donne ses titres » (ELS-89) sans titre frais est demandé une fois, et s'ajoute à sa place dès qu'il est lu, sans changer l'ordre des radios ; jamais pour les stations « non » ni « pas encore testées ». Sur téléphone : le tableau du direct d'un lieu et la page d'un thème. Sur ordinateur : le titre s'écrit à côté du nom de la radio dans le menu « Radio » de la page Lieux, sans nouvel élément à l'écran. Jamais de faux titre : classification stricte et règle des 5 minutes inchangées. L'API réutilise la route du lecteur (`GET /api/stations/{id}/now-playing`), limitée à 300 demandes par minute et par visiteur (429 au-delà), et dit pour chaque station si elle donne ses titres (`givesTitles`) ; aucune migration. Pas de relecture périodique de l'écran : seul le lecteur relit le titre pendant l'écoute.
> 16. **Refonte Atlas : la carte au centre et un seul passeport, sur ordinateur et sur téléphone** : **décidé par Gabriel le 1er décembre 2026** (ELS-95, ELS-109, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) ; maquettes dans [`docs/design/atlas/`](design/atlas/README.md)), **gel levé pour cette refonte**. La carte du monde devient le centre de l'écran, **sur ordinateur et sur téléphone** : on touche une ville pour l'écouter. Tout le reste est regroupé dans **un seul passeport**, couleur encre, à cinq vues (Écoute, Passeport, Mes moments, Compte, Connexion), qui change de vue sans recharger la page : **une colonne à droite sur ordinateur**, **un tiroir en bas à trois hauteurs sur téléphone** (replié en mini-lecteur, à mi-hauteur pour l'écoute, plein écran pour les autres vues), avec sur téléphone une **bascule « Carte / Liste »** qui garde la liste des lieux. La lecture ne s'arrête jamais : hors de la vue Écoute, un mini-lecteur reste visible. Disparaissent, ticket par ticket : sur ordinateur, le menu à gauche, le bloc « Lieux en direct » et ses trois menus, le bouton « Écouter » en double et le bandeau de lecture ; sur téléphone, les écrans séparés du lecteur, du passeport, des moments et du compte. Ne changent pas : l'API et la base (section 7 inchangée, aucune migration), le lecteur unique et les contraintes audio du téléphone (ELS-65, ELS-76), les drapeaux en pixels (ELS-85) et les adresses `/`, `/lieux`, `/passeport`, `/moments`, `/compte`. Remplace en partie les écarts n° 9 et n° 12. Ordre : l'ordinateur d'abord, puis le téléphone, qui garde sa navigation actuelle jusqu'à ELS-110 ; ELS-108 (connexion par lien e-mail) reste en attente. **Recherche des radios sur ordinateur (ELS-99, ADR-0026 §7)** : la recherche au-dessus de la carte trouve une ville par son nom ou son pays, toujours (taper un pays propose ses villes, sans suggestion « pays » à part ; Entrée sans suggestion active choisit la première) ; elle trouve une radio par son nom **seulement si sa ville a déjà été lue** (survolée, choisie, ou trouvée par la recherche), car l'API, qui ne change pas, ne liste pas toutes les radios. Par le nom de sa ville, une radio se trouve toujours. Une vraie recherche des radios côté serveur est le ticket **ELS-118** (« Trouver une radio par son nom, même si sa ville n'a pas encore été ouverte », dans le backlog). Le titre en cours écrit dans le menu « Radio » de l'ordinateur (écart n° 15) disparaît avec ce menu : il se lit dans la vue Écoute.

Auteur : Gabriel. Version 1, 30 octobre 2026. Statut : brouillon à valider.

## 1. Contexte et objectif

Elsewhere donne accès aux radios du monde entier, en montrant ce qui passe en ce moment dans un lieu ou dans un genre musical. Le projet d'équipe est présenté à la soutenance Jedha du 14 décembre 2026, en une courte présentation de 5 minutes.

Ce document décrit **ma version solo**, codée seule de bout en bout, qui servira de projet pour le titre professionnel **Concepteur développeur d'applications (RNCP37873, 3 blocs)**. Elle reprend le concept, les personas et les user stories de l'équipe, mais aucune ligne de code commun.

Double objectif :

- démontrer chaque compétence du référentiel CDA avec un code que je peux expliquer intégralement ;
- livrer une application sobre, cohérente et réellement utilisable.

Passage visé : première quinzaine de mars 2027, sous réserve des sessions de jury proposées par Jedha.

## 2. Problème utilisateur

Écouter une radio étrangère aujourd'hui, c'est écouter à l'aveugle. On ne sait pas ce qui passe avant d'avoir lancé le flux, les genres des annuaires sont imprécis, et un morceau qui plaît disparaît sans laisser de trace. Les algorithmes de streaming, eux, resservent ce qu'on connaît déjà.

## 3. Personas

### Julien, l'explorateur (principal)

36 ans, développeur à Lyon, sans lien personnel avec les lieux qu'il explore. Il cherche un fond sonore qui le surprenne, en télétravail ou le week-end en cuisinant. Il entre par un **thème** (cumbia, highlife, rock turc) ou par un lieu aperçu dans un film.

- **Frustrations :** les algorithmes tournent en rond, Radio Garden relève du hasard, les genres des annuaires sont imprécis.
- **Objectifs :** trouver en deux minutes une station qui joue son thème maintenant, comprendre ce qu'il entend, réécouter un titre ailleurs.
- **Refuse :** une appli qui invente, ou qui impose un compte pour essayer.
- **Moment « waouh » :** il choisit « highlife » et voit trois stations d'Accra et de Lagos qui en jouent en ce moment.

### Aminata, la reliée (secondaire)

42 ans, infirmière à Nantes, née à Dakar. Le soir, après le coucher des enfants, elle a 20 à 30 minutes et une envie de Dakar. Elle entre par un **lieu** : elle sait où elle veut aller.

- **Frustrations :** elle ne sait pas ce qui passe avant d'écouter, et elle perd les morceaux qui lui plaisent.
- **Objectifs :** tomber vite sur une musique qui sonne « chez elle », garder une trace de ces moments.
- **Refuse :** qu'on lui demande d'où elle vient, ou de créer un compte avant d'avoir entendu quoi que ce soit.
- **Moment « waouh » :** elle ouvre Dakar, voit sept radios en direct avec leurs morceaux en cours, touche une station et le son arrive.

**Règle d'arbitrage :** en cas de conflit entre les deux personas, Julien passe d'abord.

## 4. Principes produit

- On écoute **sans compte**. Le compte n'est demandé qu'au moment de garder quelque chose.
- **Jamais de faux titre.** Si une station ne diffuse pas ses métadonnées, elle est affichée comme « Titre non transmis par la radio » (jamais « titre indisponible », qui ressemblait à une panne, ELS-100).
- On ne demande jamais à l'utilisateur pourquoi il écoute ni d'où il vient.
- Les données personnelles restent à l'utilisateur : export et suppression possibles.
- **Mobile et desktop.** Elsewhere est une application web qui s'utilise aussi bien sur téléphone que sur ordinateur. La mise en page est pensée d'abord pour le petit écran, puis élargie.

## 5. Périmètre fonctionnel

Les identifiants J et A renvoient aux user stories de l'équipe (page Notion « Personas et user stories »). Les fonctionnalités F sont propres à ma version solo.

### Must — socle à livrer en priorité

| # | Fonctionnalité | Stories liées | Critères d'acceptation principaux |
| --- | --- | --- | --- |
| F1 | Parcourir les lieux et ouvrir le tableau du direct | J1, A1 | Lieux listés avec heure locale et nombre de radios en direct. Sans compte. Titre en cours relevé il y a moins de 5 min, sinon « Titre non transmis par la radio ». |
| F2 | Entrer par un thème | J2 | Liste fermée de thèmes. Stations de plusieurs lieux. Thème vide : message honnête et thème voisin proposé. |
| F3 | Écouter une station et passer à la suivante | J3, A2 | Son rapide. « Radio suivante » reste dans le thème ou le lieu d'entrée. Flux en panne : message clair et station suivante proposée. |
| F4 | Créer un compte et se connecter | J6, A3 | Inscription par e-mail et mot de passe. Mot de passe haché. Sessions sécurisées. |
| F5 | Garder un moment (favori horodaté) | J6, A3 | Lieu, station, heure locale, titre s'il est lisible, thème d'entrée s'il existe. Sans compte : création du compte puis moment conservé sans ressaisie. |
| F6 | Historique d'écoute et passeport par pays | A4 | Moments rangés par pays, du plus récent au plus ancien. Privé par défaut. Permet de retrouver un titre entendu il y a sept jours. |
| F7 | Consentement, export et suppression des données | A7 | Export complet en un fichier. Suppression du compte et de toutes ses données. |

### Should — ajouts qui complètent le référentiel

| # | Fonctionnalité | Intérêt pour la certification |
| --- | --- | --- |
| F8 | **Listes personnalisées** (« jazz du monde », « réveil ») | Relation plusieurs à plusieurs entre listes et stations. Règle d'accès : personne ne voit ni ne modifie la liste d'un autre. |
| F9 | **Cache des stations**, rafraîchi chaque nuit depuis l'annuaire externe | Récupération, nettoyage et mise à jour de données externes par une tâche planifiée. L'appli tient même si l'annuaire tombe. |
| F10 | **Rôles et espace administrateur** | Les utilisateurs signalent une station morte ; l'admin masque ou réactive. L'API vérifie le rôle à chaque action. |
| F11 | Raccourcis vers les lieux et thèmes déjà explorés | J7, A8 |
| F12 | Lien « Chercher ce titre » vers YouTube ou Spotify | J5. Bouton absent si le titre est illisible. |
| F13 | **Carte des lieux et « Ailleurs »** (décidé par Gabriel le 29/11/2026, ELS-80 ; étendu au téléphone par la refonte Atlas le 01/12/2026, ELS-109, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) ; « Ailleurs » remplace « Surprends-moi », décidé par Gabriel le 01/12/2026, ELS-100) | Chaque lieu est un point cliquable sur la carte du monde (position du lieu en base) ; on touche une ville pour l'écouter. « Ailleurs », dans la vue Écoute, tire au hasard dans le monde entier un lieu qui a des radios en direct, puis une radio, et lance l'écoute dans le clic ; message clair s'il n'y a rien. Il remplace « Surprends-moi », dont le bouton sous la carte a disparu avec les trois menus (ELS-99) : sur ordinateur, une recherche « Aller à une ville ou une radio » et des puces de thèmes, au-dessus de la carte, les remplacent. Sur ordinateur et sur téléphone : sur téléphone, une bascule « Carte / Liste » garde la liste des lieux. Jusqu'à la refonte du téléphone (ELS-110), la version en ligne passe encore par la liste sur téléphone. |

### User stories complémentaires (version solo)

Les stories J et A ne couvrent ni les listes (F8), ni le cache (F9), ni l'admin (F10), ni l'API documentée. Elles laissent aussi des trous sur le compte (F4) et les données (F7). Les stories C comblent ces trous.

| # | Fonctionnalité | En tant que… je veux… afin de… | Critères d'acceptation | Priorité |
| --- | --- | --- | --- | --- |
| C1 | F4 | En tant que membre, je veux me déconnecter et réinitialiser mon mot de passe par e-mail, afin de ne jamais perdre l'accès à mes moments. | Lien de réinitialisation à usage unique, expiré après 1 h. Déconnexion qui invalide la session côté serveur. | Must |
| C2 | F4, F7 | En tant que nouveau membre, je veux voir et accepter clairement l'usage de mes données à l'inscription, afin de savoir ce qui est gardé. | Case de consentement non pré-cochée. Date du consentement enregistrée. Aucune question sur l'origine. | Must |
| C3 | F7 | En tant que membre, je veux modifier mon e-mail et mon mot de passe, afin de garder un compte à jour. | Mot de passe actuel demandé avant tout changement. | Should |
| C4 | F8 | En tant que membre, je veux créer, renommer et supprimer une liste de stations, afin de retrouver mes ambiances. | Nom obligatoire et unique pour un même membre. Suppression avec confirmation. | Should |
| C5 | F8 | En tant que membre, je veux ajouter une station à une ou plusieurs listes depuis le lecteur, afin de la ranger sans quitter l'écoute. | Une station peut être dans plusieurs listes. Pas de doublon dans une même liste. | Should |
| C6 | F8 | En tant que membre, je veux écouter une liste et passer à la station suivante dans cette liste, afin d'enchaîner mes stations préférées. | « Radio suivante » reste dans la liste. Station masquée par l'admin : sautée avec un message. | Should |
| C7 | F8 | En tant que membre, je veux que personne d'autre ne puisse voir ni modifier mes listes, afin de garder mes goûts privés. | Toute requête sur la liste d'un autre membre renvoie un refus (403), testé automatiquement. | Should |
| C8 | F10 | En tant qu'auditeur, je veux signaler une station qui ne marche pas, afin qu'elle soit corrigée. | Un signalement par station et par membre. Motif à choisir dans une liste courte. | Should |
| C9 | F10 | En tant qu'administrateur, je veux voir les stations signalées et les masquer ou les réactiver, afin de garder un catalogue fiable. | Liste triée par nombre de signalements. Action tracée avec date et auteur. Accès refusé à un membre sans le rôle admin. | Should |
| C10 | F9 | En tant qu'administrateur, je veux que le catalogue des stations soit mis à jour chaque nuit, afin que les nouvelles stations apparaissent et que les mortes disparaissent. | Tâche planifiée. Journal du nombre de stations ajoutées, modifiées et retirées. Une station masquée par l'admin le reste. | Should |
| C11 | F9 | En tant qu'auditeur, je veux que l'appli fonctionne même si l'annuaire externe est en panne, afin de ne pas tomber sur une page vide. | Le front ne lit que le cache. Annuaire injoignable : dernier cache conservé, erreur journalisée. | Should |
| C12 | API | En tant que développeur, je veux une API documentée avec des entrées validées, afin de faire évoluer l'appli sans casser l'existant. | Chaque route est décrite (OpenAPI). Données invalides refusées avec une erreur claire (400). Requêtes paramétrées contre les injections. | Must |
| C13 | Qualité | En tant que développeur, je veux que les tests passent automatiquement avant chaque déploiement, afin de ne jamais mettre en ligne une version cassée. | Tests lancés à chaque push. Déploiement bloqué si un test échoue. Retour arrière possible vers la version précédente. | Must |

### Hors périmètre de la version solo

Guide du lieu, chatbot avec RAG (J4) — ni Jedha ni le référentiel CDA ne l'exigent (décision du 29 novembre 2026) ; piste après le MVP (ELS-27), sauf si le jury du RNCP demande un agent. Récapitulatif hebdomadaire par e-mail (J8, A5), badge « un de vos artistes passe » (A6), tampons du passeport (A9), partage public (J10), abonnement (A10), lieu de la semaine (J9). Ces fonctionnalités restent dans le projet d'équipe ; elles pourront être ajoutées après la certification.

## 6. Hypothèse critique : les métadonnées

L'historique des titres repose sur une hypothèse non vérifiée : les flux radio diffusent le titre en cours. Beaucoup de stations ne le font pas.

- **Test à faire avant le 14 décembre :** relever une vingtaine de stations variées, dans plusieurs lieux, et mesurer combien diffusent artiste et titre.
- **Plan B :** si la proportion est faible, l'historique enregistre les stations écoutées avec lieu et horaire, et le titre seulement quand il est disponible. Le principe « jamais de faux titre » reste valable.

## 7. Architecture technique

| Couche | Choix | Raison |
| --- | --- | --- |
| Front-end | React avec Vite, application web responsive (mobile et desktop) | Vu en cours Jedha, un seul langage avec le back. Une seule base de code pour tous les écrans, sans application mobile native. |
| Back-end | Node.js avec Express | Vu en cours Jedha, supports de révision disponibles. |
| Base de données | PostgreSQL, hébergée chez Supabase | Outil déjà connu. **Supabase sert uniquement de base** : l'API, l'authentification et les règles d'accès sont codées dans mon back-end, pour que le jury voie mon travail. |
| Tests | Tests automatisés de l'API | Priorité aux tests de sécurité : accès refusé sans connexion, accès refusé à la liste d'un autre, accès admin refusé à un utilisateur. |
| Déploiement | Déploiement automatique à chaque modification de la branche principale, avec intégration continue | Mis en place dès la première semaine de janvier, sur une version vide. |

**Organisation du back-end en couches :** routes, puis contrôleurs, puis services (logique métier), puis accès aux données. C'est la structure attendue par le bloc « application organisée en couches ».

### Modèle de données envisagé

- **users** : compte, e-mail, mot de passe haché, rôle (utilisateur ou admin).
- **places** : lieux, pays, fuseau horaire, position facultative (latitude, longitude : le point du lieu sur la carte, ELS-80).
- **stations** : stations en cache, lieu, URL du flux, statut (active, masquée), dernier titre lu et heure de cette lecture, et si son flux donne ses titres (oui, non, pas encore testé) avec la date de ce test (ELS-89).
- **themes** et **station\_themes** : thèmes et liaison avec les stations.
- **moments** : moments gardés par un utilisateur.
- **lists** et **list\_stations** : listes personnalisées et leur contenu.
- **reports** : signalements de stations en panne.

Cela fait 9 tables liées, avec deux relations plusieurs à plusieurs (`station_themes` et `list_stations`), largement plus que les quatre tables liées attendues.

*Arbitrage du 11 novembre 2026 (ELS-63)* : la table `track_plays` prévue au départ est retirée. Aucune fonctionnalité n'utilise un historique complet des titres : le tableau du direct (F1) n'a besoin que du dernier titre lu de moins de 5 minutes, porté par deux colonnes de `stations`, et le titre qu'un utilisateur veut retrouver est copié dans son moment (F5, F6). Les tables techniques de session et de réinitialisation du mot de passe (C1) seront décidées avec l'authentification (ELS-17).

## 8. Couverture du référentiel CDA

| Bloc | Ce qu'il faut démontrer | Où je le démontre |
| --- | --- | --- |
| 1. Développer une application sécurisée | Interfaces utilisateur, composants métier, gestion de projet, sécurité | Front React (F1 à F3, F6, F8), authentification (F4), validation des entrées, droits par utilisateur (F8) et par rôle (F10), données personnelles (F7) |
| 2. Concevoir et développer une application sécurisée organisée en couches | Analyse des besoins, maquettes, modélisation de la base, accès aux données, composants métier | Personas et user stories, modèle de données (section 7), API Express en couches, cache et tâche planifiée (F9) |
| 3. Préparer le déploiement d'une application sécurisée | Plan de tests, environnement de déploiement, mise en production continue | Tests automatisés de l'API, intégration continue, déploiement automatique, documentation de mise en production |

À vérifier dans la page Notion « Comment les projets répondent aux critères du jury (CDA) » : back-end à soi, quatre tables liées, agent, intégration continue, environnements de prévisualisation, retour arrière. **Point ouvert : l'agent.** Si le jury l'exige, il faudra réintroduire une forme simple du guide IA (J4). Décision du 29 novembre 2026 : aucune exigence de Jedha ni du référentiel CDA ; l'agent RAG reste hors périmètre de la version solo, et devient une piste après le MVP (ELS-27) si le jury du RNCP le demande.

## 9. Ordre de développement

1. API avec comptes, moments et historique (F4 à F7), branchée sur le cache minimal des stations.
2. Tableau du direct, thèmes et lecture (F1 à F3).
3. Listes personnalisées (F8).
4. Cache complet avec tâche nocturne (F9).
5. Espace admin (F10), en dernier.

Si le temps manque, l'application reste cohérente à chaque étape.

## 10. Calendrier

| Période | Objectif |
| --- | --- |
| Jusqu'au 14 décembre | Soutenance d'équipe. En parallèle : test des métadonnées, maquettes, modèle de données. |
| 15 décembre → 4 janvier | Pause. Bonus éventuel : relire le référentiel. |
| 5 janvier → 8 février | Développement, avec tests et déploiement continus. Gel du code le 8 février. |
| 9 → 22 février | Dossier de projet et dossier professionnel. |
| 23 février → début mars | Révisions par compétence et jurys blancs. |
| Première quinzaine de mars | Passage du titre. |

## 11. Questions ouvertes

- Dates des sessions de jury et date limite de dépôt des dossiers.
- Confirmer auprès de Jedha que l'agent n'est pas exigé pour le passage RNCP.
- Proportion réelle de stations qui diffusent leurs métadonnées.
- Hébergeur du back-end et du front-end.
