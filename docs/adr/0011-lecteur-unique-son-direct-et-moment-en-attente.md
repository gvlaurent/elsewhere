# ADR-0011 : un seul lecteur en contexte React, le son lu en direct sans relais, la radio suivante prise dans la liste d'entrée, et le moment en attente gardé dans sessionStorage

Date : 29 novembre 2026 (ELS-25, ELS-65, ELS-26 ; pause revue avec ELS-76). Statut : accepté. Le texte « Titre indisponible » est remplacé par « Titre non transmis par la radio » (ELS-100).

## Contexte

F3 demande d'écouter une station avec un son rapide, de passer à la radio suivante sans quitter le thème ou le lieu d'entrée, et d'expliquer un flux en panne en proposant une autre station. ELS-65 ajoute les contraintes du téléphone : le son ne démarre jamais seul, la radio continue écran verrouillé si le navigateur le permet, et l'écran verrouillé montre la radio (Media Session). F5 (ELS-26) demande de garder un moment, y compris sans compte : le visiteur crée son compte, puis le moment est gardé sans ressaisie.

La règle « jamais de faux titre » (PRD, section 4) s'applique aussi en différé : un titre peut changer entre le moment où l'écran l'affiche et le moment où l'auditeur touche « Garder ce moment ».

## Décision

**1. Un seul lecteur, dans un contexte React.** `player/PlayerProvider.jsx` garde l'état du lecteur (station en cours, liste d'entrée, état : arrêt, chargement, lecture, pause, panne, son bloqué) et possède **le seul élément `<audio>`** de l'application. Il est placé dans `Layout`, autour des écrans : la radio continue quand on change d'écran. Les composants le lisent avec `usePlayer()`, sur le modèle de `useAuth()` (ADR-0006).

**2. Le son ne passe jamais par l'API.** L'élément `<audio>` lit directement le flux HTTPS de la station (`streamUrl`). L'API ne sert qu'au titre en cours. Pour une radio en direct, reprendre après une pause recharge le flux (adresse du flux remise, puis `load()` et `play()`) : on entend le direct, pas la suite gardée en mémoire. **En pause, la source reste branchée (ELS-76)** : l'élément est seulement mis en pause. Essai du 29/11/2026 sur un vrai Android (Chrome) : quand la pause retirait la source, Chrome considérait qu'il n'y avait plus de média et retirait la radio et ses boutons de l'écran verrouillé (l'iPhone, lui, les gardait). Seuls une panne, un son bloqué, un changement de radio et l'arrêt complet du lecteur retirent ou remplacent la source. Coût en données : le navigateur peut garder la connexion au flux un moment pendant la pause ; il remplit sa mémoire tampon puis le réseau ralentit l'envoi, et beaucoup de serveurs de radio coupent alors l'auditeur. Le coût attendu est borné, de l'ordre de quelques mégaoctets par pause (environ 1 Mo par minute à 128 kbit/s), à mesurer sur un vrai téléphone.

**3. Le son démarre seulement pendant un geste.** `audio.play()` est appelé dans le gestionnaire du toucher ou du clic (bouton d'une ligne de station, du mini-lecteur, de l'écran Lecteur, ou bouton de Media Session), jamais dans un effet. Si le navigateur refuse quand même (`NotAllowedError`), l'état « son bloqué » affiche un message et un bouton « Relancer le son » : ce n'est pas une panne.

**4. La liste d'entrée.** Lancer une radio enregistre aussi les stations de l'écran d'où on la lance : le tableau d'un lieu (avec l'identifiant du lieu) ou la page d'un thème (avec son slug). « Radio suivante » prend la station qui suit dans cette liste, en revenant au début après la dernière (`player/entry-list.js`) ; jamais une station prise ailleurs. Sans autre station dans la liste, le bouton n'est pas affiché. Il n'y a pas de lecture automatique de la radio suivante.

**5. La détection de panne.** Une radio est déclarée en panne si l'élément `<audio>` lève une erreur (son code devient une cause en mots simples : connexion coupée, son abîmé, flux illisible), si le flux s'arrête (`ended` : un direct ne finit jamais de lui-même), ou si **aucun son n'arrive au bout de 10 secondes** (`STALL_TIMEOUT_MS`), au lancement ou quand le son s'interrompt faute de données (`waiting`). Pendant une pause, le délai est annulé, et `waiting`, `error` et `ended` sont ignorés : une connexion coupée par la radio pendant la pause n'est pas une panne, la reprise la rouvre. L'écran propose « Réessayer » et « Radio suivante » de la même liste. On n'écoute pas l'événement `stalled` : sur un flux en direct, il arrive alors que le son joue encore.

**6. Le titre en cours est demandé toutes les 30 secondes, pendant la lecture seulement** (`player/use-now-playing.js`), à la route du contrat commun `GET /api/stations/:id/now-playing` (ELS-71) : dès que le son est là, puis toutes les 30 secondes ; arrêt à la pause, au changement de radio et au démontage. Un appel en échec affiche « Titre indisponible », jamais l'ancien titre ; une réponse arrivée trop tard (radio changée entre-temps) est écartée. Le navigateur n'applique pas lui-même la règle des 5 minutes : il montre ce que l'API renvoie, et en déduit l'âge (« Titre relevé il y a 2 minutes »).

**7. Media Session**, si `navigator.mediaSession` existe : titre = nom de la station, album = lieu, artiste = titre en cours **seulement s'il est transmis** ; boutons lecture, pause et radio suivante. C'est l'élément `<audio>` qui joue : la lecture écran verrouillé dépend du navigateur, Media Session ne fait que l'afficher.

**8. « Garder ce moment » envoie le slug du thème et le titre vu.** `POST /api/moments` reçoit `{ stationId, themeSlug?, seenTitle? }` (au lieu de `themeId`, qu'aucun écran n'utilisait) :

- `themeSlug` est vérifié dans la route (forme du slug, 400) puis dans le service contre la liste fermée de `config/themes.js` (404 sinon) ;
- `seenTitle` est le titre que l'écran affichait, ou null. **Le serveur ne garde `trackTitle` que si `seenTitle` est égal au titre frais qu'il lit lui-même** (moins de 5 minutes, `freshTitle`) ; sinon `trackTitle` est null. Si le morceau a changé entre l'affichage et le toucher, l'auditeur gardait l'ancien : on ne lui attribue pas le nouveau. Le navigateur ne peut pas imposer un titre : un `seenTitle` inventé n'est égal à aucun titre frais.

**9. Le moment en attente vit dans `sessionStorage`.** Sans compte, toucher « Garder ce moment » range `{ stationId, stationName, placeName, themeSlug, seenTitle }` sous la clé `elsewhere.pendingMoment` et propose de créer un compte ou de se connecter. L'inscription ou la connexion réussie mène alors à l'écran Lecteur (au lieu du compte), qui envoie le moment, l'efface et confirme « Moment gardé » (`role="status"`). Le titre vu reste soumis à la même vérification : après une longue inscription, le titre n'est plus frais et le moment est gardé sans titre.

## Options écartées

- **Un élément `<audio>` par ligne de station** : plusieurs sons pourraient jouer ensemble, et le son s'arrêterait en quittant l'écran.
- **Relayer le son par l'API** : il chargerait le serveur de tous les flux en direct, pour rien (ADR-0005 garde déjà seulement les flux HTTPS).
- **Faire confiance au titre envoyé par le navigateur, ou l'ignorer** : le croire permettrait d'inventer un titre ; l'ignorer (relire seulement le titre du serveur) pourrait garder un titre que l'auditeur n'a jamais vu, arrivé entre l'affichage et le toucher. L'égalité exigée couvre les deux cas.
- **Garder le moment en attente dans `localStorage`** : il resterait des jours sur l'appareil. **En mémoire de la page seulement** : il serait perdu au moindre rechargement pendant l'inscription.
- **Un sondage plus fréquent du titre, ou une connexion permanente (WebSocket, SSE)** : le titre ne change que toutes les quelques minutes ; 30 secondes suffisent, avec un simple appel HTTP.
- **Retirer la source à la pause** (choix d'ELS-25, abandonné avec ELS-76) : aucune donnée consommée en pause, mais Chrome sur Android retire alors les commandes de l'écran verrouillé, et l'auditeur ne peut plus reprendre depuis son téléphone verrouillé.
- **Retirer la source après plusieurs minutes de pause** : bornerait le coût en données, mais ferait disparaître les mêmes commandes au bout de ce délai. Non codé : point ouvert, à trancher après la mesure sur un vrai téléphone.
- **Garder le titre affiché pendant la pause** : il pourrait vieillir au-delà de 5 minutes sans être relu. On l'oublie et on le redemande à la reprise.

## Conséquences

- Le titre en cours ne s'affiche qu'une fois la route d'ELS-71 en place ; avant, l'appel répond 404 et le lecteur montre « Titre indisponible ».
- La lecture écran verrouillé et le blocage du son ne se testent que sur de vrais téléphones : la PR donne une courte liste de vérifications à faire en préproduction. Celle d'ELS-76 ajoute la pause depuis l'appli et depuis l'écran verrouillé, sur Android et sur iPhone.
- Une pause garde la connexion au flux ouverte un moment : quelques mégaoctets de données mobiles au plus par pause, selon le navigateur et le serveur de la radio.
- Un moment gardé sans compte n'a de titre que si celui-ci est encore frais quand le moment arrive à l'API : on préfère un moment sans titre à un titre douteux.
