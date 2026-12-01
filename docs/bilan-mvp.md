# Bilan du MVP d'Elsewhere

État au 29 novembre 2026, jour du gel des fonctionnalités (ELS-30). Ce document dit **ce qui est livré, ce qui manque, ce qui est reporté et pourquoi**, pour la soutenance Jedha du 14 décembre 2026 et pour le jury du titre CDA (RNCP37873, mars 2027). Chaque ligne renvoie à sa preuve : le ticket Linear, la pull request fusionnée (`gh pr list --state merged`), le code ou le PRD ([`docs/prd.md`](prd.md), section 5).

Version en ligne : <https://elsewhere-web-ifej.onrender.com>, vérifiée le 29 novembre 2026 par `npm run verifier:en-ligne` (7 vérifications sur 7, voir [`docs/mise-en-production.md`](mise-en-production.md)).

**Légende.** **Livré** : codé, testé, fusionné sur `main` et en ligne. **Partiel** : une partie est livrée, ce qui manque est dit. **Reporté** : prévu, pas codé ; le ticket du Backlog ou du plan Linear est cité. **Hors périmètre** : écarté de la version solo par le PRD.

## 1. Les fonctions du PRD

### Must — le socle

| # | Fonction | État | Preuve, ou ce qui manque |
| --- | --- | --- | --- |
| F1 | Parcourir les lieux et ouvrir le tableau du direct | **Livré** | ELS-23 (#38, #39) ; titre en cours relevé pendant l'écoute, refusé dans le doute, affiché s'il a moins de 5 minutes : ELS-71 (#42). 6 lieux de départ en ligne. Recherche d'un lieu par son nom ou son pays sur téléphone (story A1, exception au gel) : ELS-92. Titres en cours dès l'ouverture d'un lieu ou d'un thème, pour les stations qui donnent leurs titres (moment « waouh » d'Aminata, exception au gel) : ELS-90. |
| F2 | Entrer par un thème | **Livré** | ELS-24 (#40) : liste fermée de 11 thèmes, stations de plusieurs lieux, thème vide expliqué avec un thème voisin. Limite : peu de stations par thème (voir section 3) ; ELS-70 ajoute la capitale de chaque pays (mesuré sur schéma jetable le 29/11/2026 : Afrobeats 5, Highlife 2, Cumbia 10, Jazz 119, Fado 1 ; en ligne : à mesurer après l'import). |
| F3 | Écouter une station et passer à la suivante | **Livré** | ELS-25 et ELS-65 (#43) : lecteur unique, radio suivante dans le lieu ou le thème d'entrée, flux en panne expliqué, écran verrouillé ; ELS-76 (#48) pour les commandes Android. Sur téléphone, depuis ELS-110, le lecteur est la vue Écoute du tiroir du passeport (replié, mi-hauteur, plein écran) : le son ne se coupe pas en changeant de hauteur (tests unitaires et de bout en bout ; essais sur vrais téléphones à refaire). |
| F4 | Créer un compte et se connecter | **Livré** | ELS-17 (#34) : mot de passe haché (Argon2id), session en base, cookie `HttpOnly`, `Secure`, `SameSite=Lax` ; écrans ELS-21 (#35). |
| F5 | Garder un moment | **Livré** | API ELS-19 (#37) ; bouton « Garder ce moment », y compris sans compte, moment conservé sans ressaisie : ELS-26 (#43). |
| F6 | Historique d'écoute et passeport par pays | **Livré** | ELS-20 et ELS-21 partie 2 (#41) : passeport par pays, page d'un pays, « Mes moments », privé. Sur ordinateur, vue Passeport de la refonte Atlas (ELS-103) : tampons des 7 derniers jours, tout le passeport, « N pays traversés », « N moments gardés ». Sur téléphone, les mêmes vues Atlas, dans le tiroir en plein écran (ELS-110, [ADR-0030](adr/0030-tiroir-du-passeport-sur-telephone.md)). |
| F7 | Consentement, export et suppression des données | **Partiel** | Consentement livré (ELS-18, #35). **Manquent l'export et la suppression du compte** : ELS-40 (jalon S8). |

### Should — les ajouts pour le référentiel

| # | Fonction | État | Preuve, ou ce qui manque |
| --- | --- | --- | --- |
| F8 | Listes personnalisées | **Reporté** | ELS-34, ELS-35, ELS-36 (jalon S6). Les tables `lists` et `list_stations` existent déjà (ELS-13, #30), sans route ni écran. |
| F9 | Cache des stations rafraîchi chaque nuit | **Partiel** | Le cache est rempli par une commande lancée à la main (`npm run stations:import`, ELS-22, #36). **Manquent la tâche de chaque nuit et le repli si l'annuaire tombe** : ELS-37 (jalon S7). |
| F10 | Rôles et espace administrateur | **Reporté** | ELS-38 (jalon S7). La colonne `role` existe en base (ELS-13), sans écran ni route. |
| F11 | Raccourcis vers les lieux et thèmes déjà explorés | **Reporté** | ELS-81 (Backlog). |
| F12 | Lien « Chercher ce titre » | **Reporté** | ELS-82 (Backlog). |
| F13 | Carte des lieux et « Surprends-moi » sur ordinateur, puis « Ailleurs » | **Livré** | ELS-80 (#51), sur la version ordinateur d'ELS-79 (#50) et l'habillage pixel art d'ELS-78 (#49). Décision de Gabriel du 29/11/2026 (ADR-0017). La refonte Atlas (décidée le 01/12/2026, ELS-109 ; coquille de l’ordinateur codée par ELS-97, carte cliquable par ELS-98, recherche et thèmes au-dessus de la carte par ELS-99, passeport fermé à l'entrée par ELS-101 ; [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md)) étend la carte au téléphone. « Ailleurs », dans la vue Écoute, remplace « Surprends-moi » (décision de Gabriel du 01/12/2026, ELS-100), dont le bouton est retiré avec les trois menus (ELS-99). |

### Stories complémentaires (C)

| # | Story | État | Preuve, ou ce qui manque |
| --- | --- | --- | --- |
| C1 | Se déconnecter, réinitialiser son mot de passe | **Partiel** | Déconnexion qui supprime la session en base : livrée (ELS-17, #34). **Réinitialisation par e-mail** : ELS-39 (jalon S8). |
| C2 | Consentement clair à l'inscription | **Livré** | ELS-18 (#35) : case jamais pré-cochée, date prise par le serveur, aucune question sur l'origine. |
| C3 | Modifier son e-mail et son mot de passe | **Reporté** | ELS-39 (jalon S8). |
| C4 à C7 | Listes : créer, ranger, écouter, accès privé (403) | **Reporté** | ELS-34, ELS-35, ELS-36 (jalon S6). |
| C8, C9 | Signaler une station ; modération par l'admin | **Reporté** | ELS-38 (jalon S7). |
| C10, C11 | Mise à jour de chaque nuit ; appli qui tient si l'annuaire tombe | **Reporté** | ELS-37 (jalon S7). En attendant, l'interface ne lit que le cache : elle ne dépend pas de Radio Browser pendant l'écoute. |
| C12 | API documentée, entrées validées | **Livré** | Validation et erreurs centrales : ELS-16 (#28) ; documentation OpenAPI vérifiée par les tests et page `/api/docs/` : ELS-29 (#44). |
| C13 | Tests avant chaque déploiement, retour arrière | **Partiel** | Livré : CI à 3 travaux (ELS-14, #31 ; ELS-28, #46), tous trois exigés avant fusion sur `main` (vérifié le 29/11/2026), et déploiement seulement si la CI est verte (ELS-15, #32, #33). Le retour arrière est **documenté** (bouton « Rollback » de Render, `docs/mise-en-production.md`) **mais pas encore essayé** : ELS-43 (jalon S9). |

### Hors périmètre de la version solo

| Story | État |
| --- | --- |
| J4 — Guide du lieu (chatbot RAG) | **Hors périmètre du MVP**. Décision du 29/11/2026 : ni Jedha ni le référentiel CDA ne l'exigent ; piste après le MVP (ELS-27, Backlog), sauf si le jury du RNCP demande un agent (PRD, écart n° 4 et section 8). |
| J8, A5 (récapitulatif par e-mail), A6 (badge artiste), A9 (tampons du passeport), J10 (partage public), A10 (abonnement), J9 (lieu de la semaine) | **Hors périmètre** (PRD, section 5). Aucun ticket. |

### Ajouté au MVP par ELS-30

- **ELS-69** : si le serveur ne répond pas quand on ouvre le site (souvent le réveil de l'API gratuite), « Mon compte », le passeport et « Mes moments » disent « Serveur injoignable. Réessayez dans un instant. » avec un bouton « Réessayer », au lieu de renvoyer un membre vers la connexion, par l'écran comme par l'onglet « Compte ». Une autre réponse inattendue (400, 429…) affiche « Impossible de lire votre session. Réessayez dans un instant. ». Un vrai 401 garde le comportement de visiteur. Captures : `docs/images/els-69-serveur-injoignable-390x844.png` et `…-1280x800.png`.
- **ELS-75** : la vérification des en-têtes de `/api/docs/` en préproduction est consignée (`docs/plan-de-tests.md`).

## 2. Ce qui a changé depuis le PRD

Le PRD du 30 octobre 2026 fait foi ; ses « écarts connus », en tête, notent les décisions prises depuis. Résumé :

| Décision | Date | Où elle est écrite |
| --- | --- | --- |
| Radios **musicales** uniquement | 10/11/2026 | PRD, écart n° 1 |
| Julien persona principal, Aminata secondaire | 11/11/2026 | PRD, écart n° 2 (ELS-63) |
| Produit minimum codé et en ligne pour le 14/12, déploiement continu dès le premier jalon (et non entre janvier et février) | — | PRD, écart n° 3 (ELS-15) |
| Guide du lieu (J4) : piste après le MVP, plus exigé par Jedha | 29/11/2026 | PRD, écart n° 4 (ELS-27, ELS-75) |
| Titre en cours relevé pendant l'écoute, classé strictement, refusé dans le doute | — | PRD, écart n° 5 ; [ADR-0010](adr/0010-titre-releve-pendant-l-ecoute.md) |
| Annuaire Radio Browser ; projet présenté en solo au RNCP | 11/11/2026 | PRD, écart n° 6 (ELS-6, ELS-66) ; [ADR-0005](adr/0005-importation-des-stations-depuis-radio-browser.md) |
| 9 tables, sans `track_plays` | 11/11/2026 | PRD, écart n° 7 et section 7 (ELS-63) |
| Application web responsive, téléphone et ordinateur, une seule base de code | 11/11/2026 | PRD, écart n° 8 (ELS-64) ; [ADR-0016](adr/0016-version-ordinateur-navigation-unique-et-barre-de-lecture.md) |
| Carte des lieux et « Surprends-moi » sur ordinateur (F13) | 29/11/2026 | PRD, écart n° 9 ; [ADR-0017](adr/0017-carte-des-lieux-sur-ordinateur-et-entree-a-chaque-visite.md) |
| La capitale de chaque pays devient un lieu (exception au gel) | 29/11/2026 | PRD, écart n° 10 ; [ADR-0019](adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md) |
| Sur ordinateur, tout se passe sur la page Lieux : bandeau de lecture complet, filtre « Thème », plus d'écran Lecteur ni de tableau du direct (exception au gel) | 29/11/2026 | PRD, écart n° 12 ; [ADR-0021](adr/0021-page-lieux-ecran-unique-sur-ordinateur.md) |
| Sur ordinateur, plus de page Thèmes (le filtre « Thème » la remplace), et un moment gardé avec un thème choisi enregistre ce thème (ELS-87, complément de la même exception) | 29/11/2026 | PRD, écart n° 12 ; [ADR-0021](adr/0021-page-lieux-ecran-unique-sur-ordinateur.md), section 5 |
| Chercher un lieu par son nom ou son pays sur téléphone, dans le navigateur, sans accents ni majuscules ; l'ordinateur ne change pas (ELS-92, story A1, exception au gel) | 30/11/2026 | PRD, écart n° 13 ; aucun ADR |
| L'import teste si le flux de chaque station donne ses titres (oui, non, pas encore testé), et refait ce test tous les 30 jours ; rien ne change encore à l'écran (ELS-89, exception au gel, prépare ELS-90 : les titres dès l'ouverture d'un lieu) | 30/11/2026 | PRD, écart n° 14 ; [ADR-0022](adr/0022-test-des-titres-a-l-import.md) |
| Les titres en cours dès l'ouverture d'un lieu ou d'un thème : seules les stations « oui » sans titre frais sont relues, par la route du lecteur, chaque titre s'ajoutant à sa place ; sur ordinateur, dans le menu « Radio » ; 300 demandes par minute et par visiteur (ELS-90, exception au gel, moment « waouh » d'Aminata) | 30/11/2026 | PRD, écart n° 15 ; [ADR-0023](adr/0023-titres-en-cours-des-l-ouverture-d-un-ecran.md) |
| Refonte Atlas, ordinateur : la carte à gauche, une colonne passeport à droite (cinq vues choisies par l'adresse, mini-lecteur hors vue Écoute) ; plus de menu à gauche ni de bandeau de lecture ; « Passeport » sans prénom, l'API n'en connaissant pas (ELS-97, ticket parent ELS-95) | 01/12/2026 | [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) (ELS-109) |
| Refonte Atlas, vue Écoute : carte claire de la maquette, « Ailleurs » à la place de « Surprends-moi », « Tamponner ce moment » (même action que « Garder ce moment »), « Titre non transmis par la radio » partout (ELS-100) | 01/12/2026 | [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) §6 |
| Refonte Atlas, vue Passeport sur ordinateur : tampons des 7 derniers jours (une ville, un tampon, dessin tiré d'un hachage de la ville), tout le passeport, compteurs ; un tampon choisit sa ville sur la carte ; sans compte, le moment en attente puis « Crée ton passeport pour les garder » (ELS-103) | 01/12/2026 | [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) |
| Refonte Atlas, entrée de l'ordinateur : le passeport fermé remplace l'antenne ; la carte est visible dès l'entrée, avec une ville où c'est le soir (radio à titres, 5 lectures au plus) ; un seul clic lance la radio et ouvre la vue Écoute ; le téléphone garde l'antenne jusqu'à ELS-114 (ELS-101) | 01/12/2026 | [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) §9 |
| Refonte Atlas, tampons de la semaine sous la vue Écoute sur ordinateur : la même grille que la vue Passeport (composant partagé), un clic choisit la ville sur la carte sans toucher au son, un moment tamponné apparaît aussitôt ; sans compte, le moment en attente puis « Crée ton passeport pour les garder » ; une seule clé de ville et une seule lecture des moments pour la carte et la grille (ELS-116) | 01/12/2026 | [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) |
| Refonte Atlas, vue Mes moments sur ordinateur : tampons ronds du pays, titre ou « Titre non transmis » ; un clic sur une ligne choisit la ville sur la carte et relance la radio du moment pendant le clic ; la corbeille retire le moment avec « Annuler » pendant 5 s, l'appel de suppression étant retardé (aucune route nouvelle) ; une seule lecture des moments pour la carte et la colonne (ELS-104) | 01/12/2026 | [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) §8 |
| Refonte Atlas, ordinateur : on clique une ville sur la carte pour l'écouter ; carte en pointillé qui remplit sa zone ; radios lues d'avance au survol ou au focus pour que le son parte dans le clic (sinon « Choisis-la encore pour écouter », texte d'ELS-99) ; un seul arrêt de Tab puis les flèches ; villes à moins de 12 px groupées ; villes tamponnées pour un membre (ELS-98, ticket parent ELS-95) | 01/12/2026 | [ADR-0027](adr/0027-carte-atlas-cliquable-projection-regroupement-et-son-dans-le-clic.md) |
| Refonte Atlas, ordinateur : au-dessus de la carte, une recherche « Aller à une ville ou une radio » (motif combobox, même comparaison que le téléphone, radios des villes déjà lues) et des puces de thèmes qui filtrent la carte ; le thème reste actif d'une ville à l'autre et part avec le moment gardé ; plus de menus « Thème », « Lieu », « Radio », ni « Écouter », ni « Surprends-moi » (ELS-99, ticket parent ELS-95) | 01/12/2026 | [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) §7 |
| Refonte Atlas, vue Compte sur ordinateur : une page d'identité du passeport ouverte par le bouton rond (anneau rose), avec le titulaire, la date d'inscription (« Délivré le »), le nombre de tampons et le consentement, tous tirés de l'API ; après « Se déconnecter », la colonne passe sur Écoute et la radio continue ; « Supprimer mes données » attend ELS-40 (ELS-105) | 01/12/2026 | [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) |
| Refonte Atlas, vue Connexion sur ordinateur : connexion et inscription dans la colonne, sans quitter la carte ni couper la radio ; deux onglets, retour à la vue de départ, « Ce qu’on garde » qui déplie le texte complet du consentement (ELS-106) | 01/12/2026 | [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) |
| Hébergement chez Render, une seule adresse | 28/11/2026 | [ADR-0003](adr/0003-hebergement-sur-render.md) |
| Gel des fonctionnalités jusqu'au 14/12 | 29/11/2026 | PRD, en tête ; `CONTRIBUTING.md` |
| Refonte Atlas : la carte au centre (aussi sur téléphone) et un seul passeport à cinq vues, en colonne sur ordinateur et en tiroir sur téléphone ; **gel levé pour cette refonte** (ELS-95 et ses sous-tickets, sauf ELS-108), l'ordinateur d'abord, chaque PR laissant le site utilisable (ELS-109) | 01/12/2026 | PRD, en tête et écart n° 16 ; `CONTRIBUTING.md` ; [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) |

## 3. Défauts connus et limites

| Limite | Conséquence | Suite |
| --- | --- | --- |
| **L'API est en offre gratuite chez Render** | Elle s'endort sans visite ; la première visite attend son réveil (jusqu'à une minute environ). Depuis ELS-69, l'interface le dit au lieu de renvoyer vers la connexion ; depuis ELS-119, la carte ou la liste dit « Le serveur se réveille… » après 3 s d'attente des lieux, et le serveur garde les lieux et les thèmes 5 minutes en mémoire, avec la connexion à la base ouverte dès le démarrage ([ADR-0029](adr/0029-memoire-courte-du-serveur-et-cache-du-navigateur.md)). | Passage en offre payante par Gabriel avant le 14/12 (`docs/mise-en-production.md`, section 8). |
| **Peu de stations par thème** | En ligne le 29/11/2026 : Afrobeats n'a aucune station, et 4 thèmes n'en ont qu'une (Highlife, Cumbia, Jazz, Fado). Le thème vide propose son voisin. Avec la capitale de chaque pays (ELS-70, exception au gel), mesuré sur schéma jetable le 29/11/2026 : 138 lieux sur 196 ont des stations, 2 618 stations ; Afrobeats 5, Highlife 2, Salsa 24, Cumbia 10, Vallenato 3, Reggaeton 11, Arabesk 3, Türkü 2, Jazz 119, Rock 144, Fado 1. Highlife et Fado restent pauvres. En ligne : à mesurer après l'import. | ELS-70 ([ADR-0019](adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md)) ; d'autres villes (Kumasi, Ibadan, Medellín) restent hors périmètre. |
| **Titres seulement pour les stations « oui »** | Depuis ELS-90, un lieu ou un thème montre dès son ouverture le titre des stations qui donnent leurs titres (environ un tiers attendu, d'après ELS-5, mesuré par l'import d'ELS-89) ; les autres restent « Titre non transmis par la radio ». Les titres de l'écran ne sont lus qu'une fois, à l'ouverture : seul le lecteur relit le sien toutes les 30 secondes. Sur ordinateur, un titre long est coupé par la largeur du menu « Radio ». La limite par visiteur (300 demandes par minute) compte par adresse IP, qu'un script peut falsifier : le plafond de 10 lectures simultanées du serveur reste la vraie barrière. | Relecture périodique de l'écran : à reprendre après le 14/12 si le besoin se montre ([ADR-0023](adr/0023-titres-en-cours-des-l-ouverture-d-un-ecran.md)). Vérifier en ligne la limite par visiteur (`docs/mise-en-production.md`, section 7). |
| **Adresse du visiteur derrière Render** | Depuis ELS-93, la limite du titre en cours ne croit plus une adresse écrite par le client : seuls les `TRUST_PROXY_HOPS` derniers relais de Render sont crus ([ADR-0025](adr/0025-adresse-du-visiteur-derriere-les-relais-de-render.md)). La mesure en ligne est faite (1er décembre 2026) : 6 relais par le site statique, 3 en direct ; la valeur retenue est **6**, que l'API accepte depuis ELS-102 (plafond passé de 5 à 10). Tant que 6 n'est pas réglé sur Render, tous les visiteurs partagent un compteur de 300 par minute. L'API reste joignable directement par son adresse `onrender.com`, où un script peut encore choisir son adresse en ajoutant 3 fausses entrées ; le plafond de 10 lectures simultanées du serveur reste la vraie barrière. | Par Gabriel, après la fusion d'ELS-102 : régler `TRUST_PROXY_HOPS` = 6 et supprimer `LOG_PROXY_HOPS` sur le tableau de bord de Render, puis vérifier la limite (`docs/mise-en-production.md`, section 7). |
| **Lieux et thèmes gardés 5 minutes** (ELS-119) | Un import ou une station masquée par un admin se voient dans la liste des lieux et des thèmes au plus 5 minutes plus tard (plus une minute dans le navigateur). Les tableaux du direct et les titres, eux, restent lus à chaque demande. La mémoire est propre à l'unique instance de l'API ; avec plusieurs instances, il faudrait un cache partagé. | Voulu ([ADR-0029](adr/0029-memoire-courte-du-serveur-et-cache-du-navigateur.md)). |
| **Tri musique et parole** | Le filtre des radios musicales repose sur les étiquettes de l'annuaire, imparfaites. | ELS-57 (Backlog). |
| **15 connexions à la base, partagées** | Le relais de Supabase (mode « session ») n'accepte que 15 connexions à la fois pour les CI, l'API en ligne et les commandes à la main. Le 30/11/2026, deux CI en même temps l'ont dépassé et ont échoué (`EMAXCONNSESSION`), ce qui bloque la mise en ligne. Depuis ELS-94, une CI en ouvre 4 au plus ; l'import lancé à la main garde le réglage de pg (jusqu'à 10). Le 01/12/2026, avec quatre ou cinq CI à la fois, la limite et la lenteur de la base sont revenues ; le même jour, Supabase a prévenu que le budget d'accès disque du projet était épuisé, ce qui ralentit aussi le site en ligne. Depuis ELS-117, la CI teste sur sa propre base PostgreSQL et ne touche plus Supabase. | Corrigé par ELS-94 ([ADR-0024](adr/0024-connexions-des-tests-bornees-sous-la-limite-de-supabase.md)) puis ELS-117 ([ADR-0028](adr/0028-base-postgresql-dans-la-ci-et-ports-de-bout-en-bout-reglables.md)) ; les tests lancés à la main passent encore par Supabase : ne pas lancer l'import pendant ces tests. |
| **Compteur des échecs de connexion en mémoire** | Il repart à zéro au redémarrage de l'API. | ELS-77 (Backlog, Redis). |
| **Inscription non limitée en nombre** | Un robot peut créer beaucoup de comptes. | ELS-42 (jalon S9). |
| **Station disparue de l'annuaire** | Elle reste dans le cache jusqu'à une nouvelle importation. | ELS-37 (jalon S7). |
| **Retour arrière non essayé** | Documenté, jamais exercé en vrai. | ELS-43 (jalon S9). |

**Ce qui n'est pas testé automatiquement** (détail dans [`docs/plan-de-tests.md`](plan-de-tests.md)) :

- **Les vrais téléphones** : essais à la main le 29/11/2026 sur iPhone et Android en préproduction ; tout marchait sauf la pause sur l'écran verrouillé d'Android, corrigée par ELS-76 (#48). Nouvel essai le 29/11/2026 sur Android et sur iPhone : les commandes de l'écran verrouillé restent présentes après la pause. Le tiroir du passeport (ELS-110) change tout l'écran du téléphone : la liste d'essais à refaire sur iPhone et Android (premier toucher, écran verrouillé, Media Session, changements de hauteur pendant l'écoute, bouton retour, barre de gestes) est dans sa pull request.
- **Les vrais flux** des radios et leur son réel ; les métadonnées réelles, mesurées une fois par ELS-5.
- **Le son sous Safari** et les autres navigateurs (Firefox, Safari) : les tests de bout en bout tournent dans Chromium seulement (ADR-0013). Safari n'est essayé qu'à la main, sur iPhone.
- **La charge** : vérifiée à la main.
- **L'accessibilité** : depuis ELS-107, le clavier, le focus visible, les contrastes, les noms lus par un lecteur d'écran et les tailles d'écran de l'ordinateur sont testés automatiquement ([`accessibilite.md`](accessibilite.md)) ; l'écoute avec un vrai lecteur d'écran et l'audit RGAA complet restent pour ELS-42.
- **La version en ligne** : vérifiée par le script d'ELS-30, lancé à la main ([ADR-0018](adr/0018-verification-en-ligne-a-la-main-apres-chaque-mise-en-ligne.md)), pas par la CI.

## 4. Les chiffres du jour

Comptés le 29 novembre 2026 sur la branche d'ELS-30 (donc `main` après sa fusion) :

| Mesure | Nombre | Comment le recompter |
| --- | --- | --- |
| Tests de l'API (unitaires et d'intégration avec la base) | **288** | `cd api && npm test` |
| Tests de l'interface (unitaires et d'écrans) | **250** | `cd web && npm test` |
| Tests de bout en bout (Playwright), dont 10 sans navigateur pour la vérification en ligne | **32** | `cd e2e && npm test` |
| Décisions d'architecture (ADR) | **18** | `ls docs/adr` |
| Migrations de la base | **4** | `ls api/src/db/migrations` |
| Routes documentées dans OpenAPI | **15 chemins, 16 opérations** | `api/openapi.yaml` (la page `/api/docs/` elle-même n'y figure pas) |
| Pull requests fusionnées | **51** | `gh pr list --state merged` |
| Vérifications en ligne réussies | **7 sur 7** | `cd e2e && npm run verifier:en-ligne` |

## 5. Après le 14 décembre : vers la version complète du RNCP (mars 2027)

Le plan Linear (projet Elsewhere) prévoit, dans l'ordre des jalons :

| Jalon | Tickets |
| --- | --- |
| S5 Soutenance Jedha | ELS-31 (diaporama), ELS-32 (deux répétitions chronométrées), ELS-33 (soutenance) |
| S6 Listes | ELS-34 (API des listes), ELS-35 (règle d'accès et test 403), ELS-36 (écrans des listes) |
| S7 Cache et admin | ELS-37 (tâche de chaque nuit, repli si l'annuaire tombe), ELS-38 (rôle admin, signalement, modération) |
| S8 Données et qualité | ELS-39 (réinitialisation du mot de passe, modification de l'e-mail), ELS-40 (export et suppression du compte), ELS-41 (plan de tests complet et jeu d'essai) |
| S9 Production et gel | ELS-42 (accessibilité RGAA, mentions légales, en-têtes), ELS-43 (production, retour arrière testé), ELS-44 (veille technologique et sécurité), ELS-45 (gel du code) |
| S10 Dossiers | ELS-46 (dossier de projet), ELS-47 (dossier professionnel) |
| S11 Révisions et passage | ELS-48 (révisions), ELS-49 (diaporama et vidéo de secours), ELS-50 (jurys blancs et passage) |

Hors jalon, dans le Backlog : ELS-27 (guide du lieu, si le jury demande un agent), ELS-57 (tri musique et parole), ELS-77 (compteur des échecs de connexion dans Redis), ELS-81 (raccourcis vers les lieux et thèmes déjà explorés, F11), ELS-82 (lien « Chercher ce titre » vers YouTube ou Spotify, F12).
