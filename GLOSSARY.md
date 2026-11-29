# Glossaire d'Elsewhere

Le vocabulaire du projet. Les termes sont en français ; la colonne « Dans le code » donne le nom anglais utilisé dans le code et la base (voir `CONTRIBUTING.md`).

| Terme | Dans le code | Définition |
| --- | --- | --- |
| Lieu | `place` | Ville ou région où se trouvent des stations, avec son pays et son fuseau horaire. On entre dans Elsewhere par un lieu ou par un thème. |
| Station | `station` | Radio musicale recopiée depuis l'annuaire Radio Browser dans le cache d'Elsewhere. Elle est active ou masquée par un admin. |
| Annuaire | `radio-browser-client` | Radio Browser, la base publique de stations d'où Elsewhere recopie les siennes. Seule l'API lui parle, jamais le navigateur. |
| Importation des stations | `importStations`, `npm run stations:import` | Recopie des stations de l'annuaire dans le cache, pour une liste de lieux. Elle ne garde que les flux en HTTPS, en ligne, sans doublon, rattachés à un lieu, et dit combien elle en a écarté et pourquoi. |
| Alias d'un lieu | `stateAliases` | Textes qui rattachent une station à un lieu (Lisboa, Lisbon pour Lisbonne), sans tenir compte des majuscules ni des accents : cherchés dans le champ libre « state » de l'annuaire, ou dans le nom de la station si ce champ est vide (« la région d'abord, sinon le nom »). |
| Tableau du direct | `getPlaceBoard`, `/lieux/:id` | Écran d'un lieu qui montre chacune de ses stations actives avec son titre en cours, ou « titre indisponible ». Ouvert sans compte. |
| Heure locale | `formatLocalTime` | Heure qu'il est dans un lieu, calculée par le navigateur à partir du fuseau du lieu, et mise à jour chaque minute. |
| Flux | `stream` | Le son en direct d'une station, lu par le navigateur sans passer par l'API. |
| Titre en cours | `last_title` (station) | Dernier artiste et morceau lus dans les métadonnées du flux d'une station, gardés seulement s'ils sont classés lisibles, avec l'heure de cette lecture (`last_title_read_at`). Affiché s'il a moins de 5 minutes, sinon « titre indisponible ». Jamais inventé. |
| Titre gardé | `track_title` (moment) | Copie du titre en cours au moment où le membre garde un moment. Vide si le titre était indisponible : on ne le complète jamais après coup. |
| Thème | `theme` | Genre musical d'une liste fermée de 11 thèmes (cumbia, highlife, fado…), rangée dans `config/themes.js`. Une station peut en avoir plusieurs. |
| Étiquette | `tags` | Mot libre qu'une station porte dans l'annuaire (« highlife », « news »). Une station reçoit un thème si l'une de ses étiquettes est exactement l'une de celles du thème, sans tenir compte des majuscules ni des espaces autour. |
| Thème voisin | `neighbor` | Thème proposé quand un thème n'a aucune radio, à la place d'une station au hasard. Si le voisin est vide aussi, on prend le sien, sans boucler ; si aucun n'a de radio, rien n'est proposé. |
| Lecteur | `PlayerProvider`, `usePlayer`, `/lecteur` | Le lecteur audio unique de l'interface : il lit le flux de la station en cours, la garde d'un écran à l'autre, et se montre en mini-lecteur au-dessus des onglets ou en grand sur l'écran Lecteur. Le son ne démarre qu'après un toucher. |
| Liste d'entrée | `entry` (`placeEntry`, `themeEntry`) | Les stations de l'écran d'où l'on a lancé la lecture : le tableau d'un lieu ou la page d'un thème. La radio suivante est prise dans cette liste, et nulle part ailleurs. |
| Radio suivante | `nextStation`, `next()` | La station qui suit la station en cours dans la liste d'entrée, en revenant au début après la dernière. Jamais une station prise ailleurs, et jamais lancée sans un toucher. |
| Flux en panne | `status: 'error'`, `failure` | Station dont le son n'arrive pas : erreur du lecteur, ou aucun son au bout de 10 secondes. L'écran en donne la cause en mots simples et propose « Réessayer » et la radio suivante. Différent du son bloqué par le navigateur, où la station marche mais attend un toucher. |
| Titre vu | `seenTitle` | Le titre que l'écran affichait quand l'auditeur a touché « Garder ce moment » (ou rien). Le serveur ne garde un titre que s'il est égal au titre en cours qu'il lit lui-même, encore frais. |
| Moment en attente | `pendingMoment` (`sessionStorage`) | Moment qu'un visiteur sans compte a voulu garder : il attend dans l'onglet du navigateur pendant l'inscription ou la connexion, puis il est envoyé sans ressaisie et effacé. |
| Membre | `user` (rôle `member`) | Auditeur qui a créé un compte. On écoute sans compte ; le compte n'est demandé que pour garder quelque chose. |
| Admin | `user` (rôle `admin`) | Membre qui entretient le catalogue : il masque ou réactive les stations signalées. |
| Consentement | `consent` (envoi), `consent_at` (base) | Accord que le nouveau membre donne lui-même, en cochant une case jamais pré-cochée, à la conservation de son e-mail, de la date de cet accord, puis de ses moments et de ses listes (C2). Sa date est prise par le serveur. Aucune question sur l'origine. |
| Session | `session` | Connexion ouverte d'un membre sur un appareil, valable 30 jours. Le navigateur garde un jeton secret dans un cookie, la base n'en garde que l'empreinte. Se déconnecter la supprime. |
| Moment | `moment` | Souvenir gardé par un membre pendant une écoute : station, lieu, heure locale, titre s'il était lisible, thème d'entrée. Il garde une copie de ces informations. |
| Passeport | `passport` | Les moments d'un membre rangés par pays, du pays le plus récemment visité au plus ancien, puis du moment le plus récent au plus ancien dans chaque pays (F6). Privé : seul le membre le voit. Il n'a pas de table : il est calculé à chaque lecture à partir des moments (ADR-0012). |
| Liste | `list` | Sélection personnelle et privée de stations faite par un membre (« Réveil »). |
| Signalement | `report` | Message d'un membre qui indique qu'une station ne marche pas, avec un motif choisi dans une liste courte. |
| Migration | `migrations/NNN_*.sql` | Fichier SQL numéroté qui fait évoluer la structure de la base ; appliqué une seule fois, jamais modifié ensuite. |
| Métadonnées ICY | `icy-client` | Petits textes qu'un serveur de flux glisse dans le son à intervalle régulier, quand on les lui demande (en-tête `Icy-MetaData: 1`). Les flux HLS et OGG n'en ont pas. |
| StreamTitle | `readStreamTitle` | Le champ des métadonnées ICY qui annonce ce qui passe, souvent « Artiste - Titre », parfois un slogan, un nom d'émission ou un numéro interne. Texte brut, jamais montré tel quel : il passe d'abord par la classification. |
| Classification du titre | `classifyTitle` | Règle qui décide si un StreamTitle est vraiment « Artiste – Titre ». Stricte : dans le doute, elle refuse, et la station reste « titre indisponible ». |
| Relevé du titre | `getNowPlaying`, `/api/stations/:id/now-playing` | Lecture du StreamTitle d'une station pendant qu'on l'écoute : le lecteur le demande toutes les 30 secondes, l'API relit le flux au plus une fois toutes les 25 secondes. |
| OpenAPI | `api/openapi.yaml`, `/api/docs/` | Format standard qui décrit une API HTTP : chaque adresse, ce qu'elle attend et ce qu'elle répond. Le document d'Elsewhere est écrit à la main et lisible sur la page `/api/docs/` (Swagger UI) ; un test le compare aux routes réelles (ADR-0014). |
| Test de bout en bout | `e2e/`, Playwright | Test qui joue un parcours comme un auditeur, dans un vrai navigateur, à travers l'interface, l'API et la base (jetable). Seuls le son et le titre lu dans le flux sont simulés. Voir `docs/plan-de-tests.md`. |
| Schéma jetable | `startTestDatabase` | Espace de noms PostgreSQL au nom tiré au hasard, créé chez Supabase pour une séance de tests, rempli par les migrations puis effacé. Les vraies tables ne sont jamais touchées (ADR-0002). |
| Politique de contenu (CSP) | `Content-Security-Policy` (`render.yaml`) | Liste, envoyée par le serveur avec chaque page, de ce que le navigateur a le droit de charger et d'exécuter. Celle de l'interface n'autorise que les scripts et les appels d'Elsewhere, et le son des radios en HTTPS : un script injecté est bloqué. |
| Écran d'entrée | `EntryRoute`, `entry-session.js` | Premier écran, repris du prototype : l'antenne en pixel art, « Elsewhere » et « Touchez l'antenne pour commencer ». Montré une seule fois par onglet, et seulement quand on ouvre Elsewhere par « / » ; jamais sur un lien direct. Toucher l'antenne ouvre les lieux, sans lancer de son (ADR-0015). |
| Drapeau en pixels | `PixelFlag` (`countryCode`) | Vignette d'un lieu, d'une radio, d'un moment ou d'un pays du passeport : le drapeau de son pays, dessiné en pixels, pour les six pays des lieux de départ. Décoratif (le nom du pays est écrit à côté). Un pays sans drapeau dessiné garde la petite antenne : jamais un faux drapeau (ADR-0015). |
