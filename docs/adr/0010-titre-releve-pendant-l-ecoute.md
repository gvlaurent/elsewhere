# ADR-0010 : le titre en cours est relevé pendant l'écoute, avec un cache de 25 secondes, une limite de lectures simultanées et une classification stricte

Date : 29 novembre 2026 (ELS-71). Statut : accepté ; le point « Pas de lecture à l'ouverture d'un écran » (décision 1) est remplacé par l'[ADR-0023](0023-titres-en-cours-des-l-ouverture-d-un-ecran.md) (ELS-90, 30 novembre 2026) : les stations qui donnent leurs titres sont relues à l'ouverture d'un lieu ou d'un thème, par cette même route. Le reste tient.

## Contexte

Les colonnes `stations.last_title` et `last_title_read_at` existent depuis la migration 001, mais personne ne les écrivait : le tableau du direct, les thèmes et les moments affichaient « titre indisponible » partout. Le bloc A6 de `docs/architecture.md` (« Relevé du titre (ICY) + classification ») était décidé, pas codé.

Ce qui était déjà acquis :

- **ELS-5** (`docs/els-5-metadonnees-icy.md`) : un titre seulement quand le flux le donne ; environ un tiers des radios musicales en donnent un vrai ; la règle simple « deux parties séparées par un tiret » laisse passer 29 % de faux titres ; une station envoie son titre dès la connexion, ou jamais ; HLS et OGG ne sont pas couverts.
- **La règle des 5 minutes** vit dans `services/fresh-title.js` (ADR-0007), et ne change pas.
- **Décision de Gabriel du 29 novembre 2026 : le titre est relevé pendant l'écoute.** Le lecteur (ELS-25) appelle une route toutes les 30 secondes pendant qu'on écoute une station.

Il restait à décider comment l'API lit le flux, quand elle le relit, comment elle se protège, et quelle règle sépare un vrai titre d'un faux.

Cet ADR rend caduque la conséquence de l'ADR-0007 selon laquelle `last_title` reste vide tant qu'aucun ticket ne relève le titre des flux : il est désormais écrit pendant l'écoute.

## Décision

### 1. Une route publique, appelée par le lecteur pendant l'écoute

`GET /api/stations/:id/now-playing`, sans compte. `:id` est fait de chiffres seulement (sinon 400) ; une station inconnue ou masquée donne 404 « Station introuvable », comme pour les moments (ADR-0009). Sinon 200 `{ stationId, title, readAt }` : `title` est « Artiste – Titre » ou `null`, `readAt` l'heure ISO de la lecture qui a donné ce titre, `null` avec un titre `null`. Ce contrat est partagé avec ELS-25 et ne change pas sans accord.

**Pourquoi pendant l'écoute, et pas autrement :**

- **Pas de tâche de fond** qui relirait toutes les stations : décision de Gabriel. L'offre gratuite de Render endort le service sans visite, et lire des centaines de flux en boucle pour des stations que personne n'écoute coûterait de la bande passante pour rien.
- **Pas de lecture à l'ouverture d'un écran** (tableau du direct, thème) : un écran montre des dizaines de stations, il faudrait ouvrir des dizaines de flux à chaque visite, et l'écran attendrait jusqu'à 5 secondes.
- **Conséquence assumée** : le tableau du direct et les thèmes montrent un titre seulement pour une station que quelqu'un a écoutée dans les 5 dernières minutes. Pour les autres, « titre indisponible », comme avant. C'est honnête : on ne montre que ce qu'on a lu.

### 2. Le lecteur ICY côté serveur (`clients/icy-client.js`)

- Il ouvre le flux avec l'en-tête `Icy-MetaData: 1`, lit `icy-metaint`, **saute le son sans le garder** jusqu'au premier bloc de métadonnées, en extrait `StreamTitle`, puis **coupe la connexion**.
- **5 secondes au plus** pour toute la lecture (connexion, redirections, son sauté), et **64 Ko au plus** : un serveur qui annonce un `icy-metaint` plus grand est abandonné d'emblée.
- **HTTPS seulement**, au départ comme après une redirection (3 au plus) : un serveur de flux ne peut pas renvoyer l'API vers une adresse en clair.
- **Le texte est décodé en UTF-8, sinon en latin-1** : l'ICY ne dit pas son encodage.
- **Il ne lève jamais d'erreur** : flux HLS (adresse `.m3u8` ou type `mpegurl`), OGG, sans `icy-metaint`, muet, lent, en erreur HTTP, coupé ou mal formé donnent `null`, jamais un 500.
- Il passe par `node:https` plutôt que `fetch` : certains serveurs répondent « ICY 200 OK », que `fetch` refuse.

### 3. Une lecture au plus toutes les 25 secondes par station, et une seule à la fois

Le service (`services/now-playing-service.js`) garde en mémoire, pour chaque station, l'heure de son dernier relevé, **avec ou sans titre**. Relue il y a moins de 25 secondes : il renvoie la valeur en base sans relire le flux. 25 secondes, un peu moins que les 30 secondes du lecteur : un auditeur seul déclenche bien une lecture à chaque appel, et dix auditeurs d'une même radio n'en déclenchent qu'une.

Deux appels pour la même station **pendant** une lecture attendent la même réponse : la lecture en cours est partagée.

### 4. Au plus 10 lectures de flux simultanées sur tout le serveur

La route est publique : sans limite, n'importe qui pourrait faire ouvrir des centaines de flux en même temps. `limitConcurrencyOrSkip` (`services/limit-concurrency.js`) borne les lectures à 10 ; **au-delà, la onzième requête reçoit tout de suite la valeur en base** (passée par `freshTitle`), sans attendre et sans erreur. Une lecture dure 5 secondes et 64 Ko au plus : 10 lectures tiennent dans la petite machine gratuite de Render.

### 5. Ce qui est écrit

- **Titre classé lisible** : `last_title` et `last_title_read_at` reçoivent le titre propre et l'instant de la lecture.
- **Texte refusé ou absent** : les deux colonnes sont effacées, pour qu'un ancien titre ne survive pas à un relevé qui n'en trouve plus.
- **L'instant est pris par le service**, pas par `now()` de la base : c'est la même horloge que celle qui applique ensuite la règle des 5 minutes. Sinon, une base en avance de quelques millisecondes ferait refuser par `freshTitle` un titre tout juste lu (il refuse les heures dans le futur).
- **L'adresse lue est celle enregistrée en base** : le navigateur n'envoie que l'identifiant de la station ; tout autre paramètre est ignoré.

### 6. La classification (`services/title-classifier.js`) : dans le doute, on refuse

Module pur, testé sur chaque texte réel relevé par ELS-5. Un texte est accepté seulement si, après nettoyage :

1. **Nettoyage** : entités HTML décodées (`&#8211;` → `–`, `&amp;` → `&`), espaces resserrés, tirets en trop retirés aux deux bouts (« - Sonny & The Sunsets - … »), préfixe d'annonce suivi de deux-points retiré (« Now On Air:Hozier - Too Sweet » → « Hozier – Too Sweet »).
2. **Exactement deux parties**, séparées par un tiret (`-`, `–` ou `—`) **entouré d'espaces**. Trois parties (« SPRINGBOK (511) - MONDAY - WEDNESDAY ») : refusé.
3. **Chaque partie contient au moins une lettre**, de n'importe quelle écriture : « 23087 - 20956 » est refusé, « 周传雄 - 青花 » accepté.
4. **Aucun mot d'antenne** dans une partie (mot entier, sans majuscules ni accents) : radio, fm, station, show, émission, programme, podcast, épisode, jingle, publicité, news, info, playlist, jukebox, compilation, nonstop, songs, bloco… « Radio Plus - Écouté ou pou tendé », « GOSPEL - SHOW Bloco3 » et « … Songs of Lata Mangeshkar - Jukebox 4 » sont refusés.
5. **Aucune valeur de remplissage** comme partie entière : unknown, artist, title, inconnu, sans titre… (« OMAR PENE - ARTIST », vu sur un vrai flux de Dakar, est refusé).
6. **Pas d'adresse web, de nom de fichier audio ni de nom de compte** (`://`, `www.`, `.mp3`, `.m4a`…, `_`, `@`) : « onetv_ng - … » est refusé.
7. **Pas de caractère de contrôle**, **200 caractères au plus**, et pas le seul nom de la station.

Le titre accepté est renvoyé sous la forme « Artiste – Titre » (tiret moyen), sans autre retouche.

**Cas tranchés prudemment :**

- **Tiret sans espaces** (« Dance On The Groove (and Do The Funk)-Love International », marqué « à trancher » par ELS-5) : **refusé**. Le tiret collé existe dans les noms (« Wee-Jay », « Jean-Jacques ») : on ne peut pas savoir où couper.
- **« Titre / Artiste »** (« Tonight / Reamonn », SWR3) : **refusé**. L'ordre varie selon les stations, et « / » existe dans les noms (AC/DC).
- **Le nom de la station seul ne suffit pas à refuser** : « ACDC - Send for the Man » sur la station « ACDC » est accepté, tel quel. On ne corrige pas « ACDC » en « AC/DC » : ce serait inventer.

## Options écartées

- **Une tâche de fond, ou une lecture à l'ouverture d'un écran** : voir la décision 1.
- **Une colonne « dernier relevé » en base (migration 004)**, pour savoir quand une station sans titre a été relue : utile seulement si l'API tournait sur plusieurs machines. Sur une seule machine, la mémoire suffit ; un redémarrage ne coûte qu'une lecture de plus par station. La migration 004, réservée pour ce ticket, n'est pas utilisée.
- **Attendre une place libre** (la file de `limitConcurrency`) : la requête attendrait jusqu'à plusieurs fois 5 secondes. Mieux vaut répondre tout de suite avec la valeur en base, que le lecteur redemandera 30 secondes plus tard.
- **La règle simple d'ELS-5** (« deux parties, n'importe quel séparateur ») : 29 % de faux titres.
- **Accepter le tiret collé ou le « / »** : quelques vrais titres de plus, mais des titres coupés au mauvais endroit ou à l'envers.
- **Un relais du son par l'API** pour lire les métadonnées au passage : le son ne passe jamais par l'API (bande passante, ADR-0005).

## Conséquences

- **Des vrais titres sont refusés exprès** : ceux qui contiennent un mot d'antenne (« Queen - Radio Ga Ga »), un tiret collé ou un « / ». C'est le prix de la règle « jamais de faux titre ».
- **Un faux titre de forme parfaite passe encore** : « Wild Bill Hickok - Ghost Town Gold », épisode d'un feuilleton sur une radio de parole, ressemble en tout à un morceau. Aucune règle de forme ne le distingue ; un test fixe ce comportement. Le filtre en amont prévu est le filtre des radios musicales (`isMusicStation`, qui écarte les radios de parole par leurs étiquettes) : **il n'existe encore que dans le script d'enquête d'ELS-5**, pas dans l'importation de l'application. Tant qu'il n'y est pas, une radio de parole importée peut afficher ce genre de faux titre.
- **HLS et OGG restent sans titre** (environ 13 % des stations testées par ELS-5).
- **La mémoire des relevés est propre à chaque application** (`createApp` fabrique un service) : les tests ne se gênent pas, et plusieurs machines (si un jour) feraient chacune leurs lectures, au plus une toutes les 25 secondes par station et par machine.
- **`updated_at` d'une station change à chaque titre écrit** (déclencheur de la migration 001). Une station qui reste sans titre n'est pas réécrite.
- **Sécurité** : la route ne lit que l'adresse de la base, en HTTPS, et ne renvoie qu'un titre classé. Une redirection HTTPS peut encore viser un autre serveur ; l'API n'en renvoie jamais le contenu, seulement un titre classé ou `null`.
