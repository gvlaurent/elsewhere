# Architecture d'Elsewhere

État au 2 décembre 2026 (ELS-22, ELS-21, ELS-18, ELS-23 avec ses corrections après relecture, ELS-19, ELS-24, ELS-71 et ELS-72, puis le lecteur ELS-25, ELS-65 et ELS-26, puis le passeport ELS-20 et ELS-21 partie 2, puis la documentation OpenAPI ELS-29, puis les tests de bout en bout et de sécurité ELS-28, puis l'habillage pixel art du prototype et l'écran d'entrée ELS-78, puis la version ordinateur ELS-79, puis la carte des lieux sur ordinateur et l'écran d'entrée à chaque visite ELS-80, puis la mise en ligne du MVP et le gel des fonctionnalités ELS-30, avec le serveur injoignable au chargement ELS-69 et la vérification des en-têtes de `/api/docs/` ELS-75, puis la capitale de chaque pays ELS-70, exception au gel, le point sans mât sur la carte ELS-83 et l'icône de l'onglet ELS-84, puis un drapeau en pixels pour chaque pays ELS-85, seconde exception au gel, puis la page Lieux écran unique de l'ordinateur ELS-86, troisième exception au gel, complétée par ELS-87 : plus de page Thèmes sur ordinateur et thème du filtre gardé avec un moment, puis le retrait des règles CSS d'ordinateur devenues inutiles ELS-88, puis la recherche d'un lieu sur téléphone ELS-92, quatrième exception au gel, puis le test des titres à l'import ELS-89, cinquième exception au gel, puis les titres en cours dès l'ouverture d'un lieu ELS-90, sixième exception au gel, puis la relecture automatique des pull requests par Claude, puis les connexions des tests bornées sous la limite de Supabase, ELS-94, puis l'adresse du visiteur derrière les relais de Render ELS-93, complétée par la mesure en ligne, 6 relais, ELS-102, puis la décision de la refonte Atlas, la carte au centre et un seul passeport sur ordinateur et sur téléphone, gel levé pour elle, ELS-109, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) : décidée, puis ses jetons de design, ELS-96, puis sa première tranche codée, la coquille de l'ordinateur, ELS-97 : la carte à gauche, la colonne passeport à droite ; puis la vue Écoute de la maquette Atlas, ELS-100 : « Ailleurs », « Tamponner ce moment », « Titre non transmis par la radio » ; puis la carte Atlas cliquable de l'ordinateur, ELS-98, [ADR-0027](adr/0027-carte-atlas-cliquable-projection-regroupement-et-son-dans-le-clic.md) : un clic sur une ville lance une de ses radios ; puis la base PostgreSQL lancée par la CI pour les tests de l'API et de bout en bout, à la place de Supabase, et les ports réglables du bout en bout, ELS-117, [ADR-0028](adr/0028-base-postgresql-dans-la-ci-et-ports-de-bout-en-bout-reglables.md) ; puis la vue Compte de la maquette Atlas, ELS-105 : la page d'identité du passeport, ouverte par le bouton rond ; puis la vue Passeport de la maquette Atlas, ELS-103 : les tampons de la semaine, tout le passeport et les compteurs ; puis ces mêmes tampons sous la vue Écoute, ELS-116, avec une seule clé de ville et une seule lecture des moments pour la carte et la colonne ; puis la vue Connexion dans la colonne, ELS-106 : « Fais tamponner ton passeport », deux onglets, retour à la vue de départ ; puis la recherche et les thèmes au-dessus de la carte, ELS-99, ADR-0026 §7 : les trois menus et « Surprends-moi » retirés ; puis la vue Mes moments dans la colonne, ELS-104 avec ses corrections après relecture : une ligne relance sa radio pendant le clic, la corbeille s'annule pendant 5 s, et le choix sur la carte est partagé par la carte et la colonne, `MapChoiceProvider` ; les cinq vues du passeport ont leur rendu Atlas ; puis le passeport fermé, l'entrée de l'ordinateur, ELS-101, ADR-0026 §9 : à `/`, la carte et la couverture, et un seul clic lance une radio ; puis la performance, ELS-119, [ADR-0029](adr/0029-memoire-courte-du-serveur-et-cache-du-navigateur.md) : les lieux et les thèmes gardés 5 minutes dans le serveur, la connexion à la base ouverte dès le démarrage, les fichiers de `/assets/` gardés un an par le navigateur, et le message de réveil du serveur après 3 s d'attente ; puis la vérification de la refonte sur ordinateur, ELS-107 : clavier, contrastes, lecteurs d'écran et tailles d'écran testés de bout en bout, un changement de vue de la colonne qui garde le focus et s'annonce, les puces de thèmes qui passent à la ligne, [`accessibilite.md`](accessibilite.md) ; puis le passeport en tiroir sur téléphone, ELS-110 : replié, mi-hauteur ou plein écran, la hauteur portée par l'adresse pour que le bouton retour du téléphone ramène à la hauteur d'avant, des boutons pour chaque geste, la page derrière inerte en plein écran, la barre d'onglets et les anciens écrans du téléphone retirés, [ADR-0030](adr/0030-tiroir-du-passeport-sur-telephone.md)). Ce document décrit Elsewhere en quatre vues, du métier à l'infrastructure, puis détaille les couches de l'API et le déroulé de deux requêtes. Il complète la section 7 du PRD (`docs/prd.md`) et **il est mis à jour dans chaque pull request qui change l'architecture** (voir la dernière section).

## Pourquoi ce document

Le titre CDA demande de savoir **définir l'architecture logicielle** d'une application organisée en couches. Ce document en garde la preuve : quels processus l'application sert, quels blocs fonctionnels les portent, quels composants communiquent, et où tout cela tourne.

## Légende des statuts

Les schémas utilisent quatre couleurs, les mêmes partout :

```mermaid
flowchart LR
    A["Codé"]:::code
    B["Décidé, pas codé"]:::decide
    C["À trancher"]:::trancher
    D["Externe"]:::externe
    A ~~~ B ~~~ C ~~~ D

    classDef code fill:#d3f9d8,stroke:#2b8a3e,color:#000
    classDef decide fill:#d0ebff,stroke:#1c7ed6,color:#000
    classDef trancher fill:#ffe8cc,stroke:#e8590c,color:#000
    classDef externe fill:#ffffff,stroke:#333333,stroke-dasharray:4 3,color:#000
```

## 1. Vue métier : les processus

Ce que fait un auditeur, dans l'ordre où il le vit. Le compte n'est demandé qu'au moment de garder un moment.

```mermaid
flowchart LR
    P1["Découvrir : par lieu ou par thème"]:::decide
    P2["Écouter une station, passer à la suivante"]:::code
    P3["Garder un moment<br/>(compte demandé ici seulement)"]:::code
    P4["Retrouver : passeport par pays,<br/>mes moments (ELS-20)"]:::code
    P20c["Retrouver : listes personnalisées (F8)"]:::decide
    P5["Maîtriser ses données : export, suppression"]:::decide
    P6["Administrateur : entretenir le catalogue des stations"]:::decide

    P1 --> P2 --> P3 --> P4 --> P5
    P3 --> P20c --> P5

    classDef code fill:#d3f9d8,stroke:#2b8a3e,color:#000
    classDef decide fill:#d0ebff,stroke:#1c7ed6,color:#000
```

## 2. Vue fonctionnelle : quartiers et îlots

Les fonctions de l'application, regroupées par grand domaine (les « quartiers »). Les codes F et C renvoient au PRD.

| Découverte | Écoute | Mémoire du membre | Identité et données personnelles | Catalogue et administration |
| --- | --- | --- | --- | --- |
| Lieux et heure locale (F1) | Lecture du flux (F3) | Moments horodatés (F5) | Compte et connexion (F4) | Cache des stations (F9) |
| Tableau du direct (F1) | Radio suivante (F3) | Passeport par pays (F6, ELS-20) | Session, mot de passe oublié (C1) | Synchro nocturne (C10) |
| Thèmes (F2, ELS-24) | Titre en cours : jamais de faux titre | Listes personnalisées (F8) | Consentement à l'inscription (C2) | Masquer / réactiver (F10) |
| | Signaler une station en panne (C8) | Raccourcis (F11) | Export et suppression (F7) | Rôles vérifiés par l'API |

Le compte, la connexion (F4), la déconnexion de C1 et le consentement à l'inscription (C2) sont codés : l'API avec ELS-17, les écrans avec ELS-21 et ELS-18. Le remplissage du cache des stations (F9) est codé sous forme d'une commande lancée à la main (ELS-22) ; la tâche de chaque nuit viendra avec ELS-37. Les lieux avec leur heure locale et le tableau du direct (F1) sont codés (ELS-23) ; le tableau montre le titre d'une station seulement s'il a été relevé il y a moins de 5 minutes, sinon « titre non transmis par la radio ». L'API des moments horodatés (F5) est codée (ELS-19) : garder, lister du plus récent au plus ancien, supprimer, chacun réservé à son propriétaire. Le passeport par pays (F6) est codé (ELS-20, ELS-21 partie 2) : une requête groupée par pays sur les moments du membre, l'écran Passeport, l'écran d'un pays et « Mes moments », avec la suppression confirmée d'un moment. L'entrée par thème (F2) est codée (ELS-24) : la liste fermée de 11 thèmes avec leur nombre de stations actives, la page des stations d'un thème, et un thème voisin proposé quand un thème est vide ; l'importation rattache les stations aux thèmes d'après leurs étiquettes Radio Browser. Le relevé du titre en cours (« jamais de faux titre ») est codé côté API (ELS-71) : pendant l'écoute, le lecteur demande le titre toutes les 30 secondes et l'API relit le flux de la station au plus une fois toutes les 25 secondes, avec une classification stricte. L'import teste aussi, une fois tous les 30 jours, si le flux de chaque station donne ses titres (ELS-89, [ADR-0022](adr/0022-test-des-titres-a-l-import.md)) : la base le sait, et depuis ELS-90 ([ADR-0023](adr/0023-titres-en-cours-des-l-ouverture-d-un-ecran.md)) les écrans d'un lieu et d'un thème demandent une fois, dès leur ouverture, le titre en cours de ces stations-là : il s'ajoute à sa place, sans changer l'ordre. La lecture du flux et la radio suivante (F3) sont codées (ELS-25, ELS-65) : un lecteur unique, le son lu en direct sans relais, la radio suivante prise dans le lieu ou le thème d'entrée, le flux en panne expliqué, Media Session sur l'écran verrouillé ; le titre en cours vient de la route d'ELS-71. « Garder ce moment » est codé à l'écran (ELS-26), y compris sans compte. L'API documentée (C12) est codée (ELS-29) : chaque route est décrite dans `api/openapi.yaml` et lisible sur la page `/api/docs/`. Les autres fonctions sont décidées, pas encore codées.

## 3. Vue applicative : composants et flux

Qui parle à qui. Le navigateur ne parle qu'à l'API d'Elsewhere, et seule l'API parle à la base.

```mermaid
flowchart LR
    subgraph NAV["Navigateur : React + Vite"]
        direction TB
        N0["Socle : navigation (React Router),<br/>mise en page, appel à l'API,<br/>état « qui est connecté » (ELS-21)"]:::code
        N1["Écrans codés : inscription<br/>avec consentement, connexion, compte"]:::code
        N1b["Écrans codés : lieux avec heure locale,<br/>tableau du direct (ELS-23)"]:::code
        N1c["Écrans codés : thèmes, stations d'un thème,<br/>thème vide et son voisin (ELS-24)"]:::code
        P20a["Écrans codés : passeport, un pays,<br/>mes moments, suppression confirmée ;<br/>privés (ELS-20)"]:::code
        L25a["Écrans codés : lecteur, mini-lecteur,<br/>flux en panne, garder ce moment,<br/>y compris sans compte (ELS-25, ELS-26)"]:::code
        R79a["Mise en page responsive (ELS-79) :<br/>au-delà de 1024 px, menu latéral,<br/>deux colonnes, barre de lecture en bas ;<br/>mêmes composants, changés par le CSS"]:::code
        E80a["Carte des lieux sur ordinateur (ELS-80) :<br/>projection partagée, menus Lieu et Radio,<br/>Écouter, Surprends-moi (retirés<br/>par ELS-99) ; entrée à chaque visite"]:::code
        E70a["Carte dense (ELS-70) : un point par case,<br/>ondes sur le lieu choisi et au survol<br/>(sans mât, ELS-83) ;<br/>Surprends-moi lit un tirage de l'API"]:::code
        E86a["Page Lieux, écran unique sur ordinateur<br/>(ELS-86) : bandeau de lecture complet,<br/>filtre Thème ; /lecteur et /lieux/:id<br/>ramènent à /lieux"]:::code
        E87a["Plus de page Thèmes sur ordinateur<br/>(ELS-87) : pas d'onglet, /themes et<br/>/themes/:slug → /lieux (thème choisi) ;<br/>moment gardé avec le thème du filtre"]:::code
        N3["Lecteur audio unique (contexte React) :<br/>lit le flux de la station, sans relais ;<br/>titre demandé toutes les 30 s ;<br/>Media Session (ELS-25, ELS-65)"]:::code
        E92a["Recherche d'un lieu sur téléphone<br/>(ELS-92) : filtre dans le navigateur,<br/>nom du lieu et du pays, sans accents<br/>ni majuscules ; aucune nouvelle route"]:::code
        E90a["Titres dès l'ouverture (ELS-90) :<br/>use-live-titles demande une fois le titre<br/>des stations « oui » sans titre frais,<br/>4 à la fois ; tableau du direct, thème,<br/>menu Radio de l'ordinateur"]:::code
        AT1["Refonte Atlas (ELS-95, ADR-0026) :<br/>carte au centre ; un seul passeport à<br/>5 vues, colonne (ordinateur) ou tiroir<br/>(téléphone) ; un seul lecteur,<br/>placé au-dessus avec ELS-97"]:::decide
        E97a["Coquille Atlas de l'ordinateur (ELS-97) :<br/>carte à gauche, colonne passeport à droite,<br/>cinq vues choisies par l'adresse, mini-lecteur ;<br/>plus de menu latéral ni de bandeau"]:::code
        E100a["Vue Écoute Atlas (ELS-100) :<br/>carte claire, « Ailleurs » (remplace<br/>Surprends-moi), « Tamponner ce moment »,<br/>« Titre non transmis par la radio »"]:::code
        E103a["Vue Passeport Atlas (ELS-103) :<br/>tampons des 7 derniers jours, tout le<br/>passeport, compteurs ; un tampon choisit<br/>sa ville sur la carte ; aucune route nouvelle"]:::code
        E98a["Carte Atlas cliquable (ELS-98, ADR-0027) :<br/>clic ou Entrée sur une ville = écoute ;<br/>radios lues d'avance au survol ou au focus ;<br/>un seul arrêt de Tab, flèches ; villes<br/>groupées à moins de 12 px ; tamponnées"]:::code
        E99a["Recherche et thèmes au-dessus de la carte<br/>(ELS-99, ADR-0026 §7) : combobox ville ou radio<br/>(match-place.js, radios des villes lues) ;<br/>puces de thèmes qui filtrent la carte ;<br/>plus de menus ni de Surprends-moi"]:::code
        E80a --- E86a --- E87a
        E86a -. "remplacé par" .-> AT1
        E105a["Vue Compte Atlas (ELS-105) :<br/>page d'identité ouverte par le bouton<br/>rond (anneau rose) ; titulaire, délivré le,<br/>tampons, consentement ; déconnexion →<br/>vue Écoute, le son continue"]:::code
        E106a["Vue Connexion Atlas (ELS-106) :<br/>« Fais tamponner ton passeport »,<br/>onglets Se connecter / Créer mon passeport,<br/>retour à la vue de départ, radio continue"]:::code
        AT1 --- E97a --- E100a
        E97a --- E98a --- E99a
        E97a --- E103a
        E116a["Tampons sous la vue Écoute (ELS-116) :<br/>même grille que la vue Passeport<br/>(WeekStamps) ; moment tamponné visible<br/>aussitôt ; une clé de ville (cityKey)"]:::code
        E103a --- E116a
        E104a["Vue Mes moments Atlas (ELS-104) :<br/>tampon rond du pays, titre ou<br/>« Titre non transmis » ; une ligne relance<br/>sa radio dans le clic ; corbeille et<br/>« Annuler » 5 s (DELETE retardé)"]:::code
        E103a --- E104a
        E97a --- E105a
        E110a["Tiroir du passeport sur téléphone<br/>(ELS-110, ADR-0030) : replié, mi-hauteur,<br/>plein écran ; hauteur portée par l'adresse<br/>(bouton retour du téléphone) ; gestes<br/>doublés de boutons ; mêmes 5 vues"]:::code
        AT1 --- E110a
        E97a --- E106a
        N1b --- E92a
        N1b --- E90a
    end

    subgraph API["API Express : en couches"]
        direction TB
        A1["Routes · validation des entrées (400)"]:::code
        A2["Contrôleurs"]:::code
        A3["Services (logique métier) : titres,<br/>listes, admin<br/>+ droits d'accès"]:::decide
        A3b["Service des comptes : inscription,<br/>connexion, déconnexion (ELS-17)"]:::code
        A3d["Service des lieux : titre montré<br/>s'il a moins de 5 min (freshTitle),<br/>sinon null (ELS-23)"]:::code
        A3e["Service des moments : garder, lister,<br/>supprimer ; accès propriétaire (404) ;<br/>titre de moins de 5 min et égal<br/>au titre vu (ELS-19, ELS-26)"]:::code
        A3c["Service d'importation des stations :<br/>HTTPS seulement, hors ligne et doublons<br/>écartés, lieu et thèmes depuis les<br/>étiquettes (ELS-22, ELS-24)"]:::code
        A3f["Service des thèmes : liste, stations,<br/>voisin si thème vide (ELS-24)"]:::code
        P20b["Service du passeport : pays groupés<br/>en SQL (GROUP BY), moments d'un pays ;<br/>404 si aucun moment (ELS-20)"]:::code
        A4["Accès aux données : SQL paramétré<br/>(comptes, sessions, lieux, stations,<br/>thèmes, moments, passeport,<br/>titre en cours)"]:::code
        A4b["Client Radio Browser : serveurs par DNS,<br/>délai maximal (ELS-22) ; 3 pays à la fois,<br/>pause si demandée (ELS-70)"]:::code
        A10["Commande npm run stations:import<br/>(ELS-22) ; 196 lieux : 6 choisis +<br/>la capitale de chaque pays (ELS-70)"]:::code
        T89a["Service du test des titres : chaque<br/>station à tester (jamais, ou il y a<br/>plus de 30 jours) lue une fois,<br/>10 à la fois ; oui / non (ELS-89)"]:::code
        E70b["Tirage « Surprends-moi » :<br/>GET /api/places/random,<br/>un lieu puis une radio (ELS-70)"]:::code
        E70c["Script build-capitals.js (à la main) :<br/>Natural Earth + zone.tab →<br/>config/capitals.js versionné (ELS-70)"]:::code
        E86b["Filtre ?theme= sur les lieux,<br/>le tableau du direct et le tirage ;<br/>404 thème inconnu (ELS-86)"]:::code
        A1 --> A2 --> A3 --> A4
        A2 --> A3b --> A4
        A2 --> A3d --> A4
        A3d --- E70b
        A3d --- E86b
        E86a -. "?theme=" .-> E86b
        A2 --> A3e --> A4
        A2 --> A3f --> A4
        A2 --> P20b --> A4
        A10 --> A3c --> A4
        A10 -- "après l'import" --> T89a --> A4
        T89a --> A6
        E70c -. "écrit la liste lue par" .-> A10
        A3c --> A4b
        A5["Middleware de session requireAuth :<br/>qui es-tu ? (401) ; essais limités (429)"]:::code
        A9["Erreurs centrales : 400, 404, 500"]:::code
        A6["Relevé du titre (ICY) + classification<br/>stricte, pendant l'écoute (ELS-71)<br/>et au test des titres (ELS-89)"]:::code
        T71a["Service du titre en cours : relu au plus<br/>toutes les 25 s, 10 lectures à la fois au plus,<br/>freshTitle (ELS-71)"]:::code
        T90a["Limite par visiteur du titre en cours :<br/>300 demandes par minute et par IP<br/>(TRUST_PROXY_HOPS relais crus, ELS-93),<br/>429 (ELS-90)"]:::code
        A1 --> T90a
        A2 --> T71a --> A4
        T71a --> A6
        A7["Tâche nocturne de synchro<br/>(ELS-37, réutilise l'importation)"]:::decide
        A8["GET /api/health<br/>codée en couches (ELS-12)"]:::code
        O29a["Documentation (C12, ELS-29) :<br/>openapi.yaml, GET /api/openapi.json,<br/>page Swagger UI /api/docs/ en lecture seule,<br/>comparée aux routes par les tests"]:::code
        A1 -- "sert la documentation" --> O29a
    end

    DB[("PostgreSQL chez Supabase<br/>9 tables + sessions,<br/>migrations 001 à 005<br/>(004 : position des lieux, ELS-80 ;<br/>005 : stations qui donnent<br/>leurs titres, ELS-89)")]:::code

    subgraph EXT["Services externes"]
        direction TB
        X1["Serveurs de flux des stations<br/>(audio + ICY)"]:::externe
        X2["Radio Browser : annuaire,<br/>224 pays (ELS-6)"]:::externe
        X3["Envoi d'e-mails : prestataire à choisir"]:::trancher
        X4["YouTube / Spotify : « chercher ce titre »"]:::externe
    end

    NAV -- "HTTPS · JSON" --> API
    A4 -- "SQL" --> DB
    N3 -- "audio en direct" --> X1
    A6 -- "lit les métadonnées" --> X1
    A4b -- "recopie les stations<br/>(HTTPS · JSON)" --> X2
    A7 -.-> A3c

    classDef code fill:#d3f9d8,stroke:#2b8a3e,color:#000
    classDef decide fill:#d0ebff,stroke:#1c7ed6,color:#000
    classDef trancher fill:#ffe8cc,stroke:#e8590c,color:#000
    classDef externe fill:#ffffff,stroke:#333333,stroke-dasharray:4 3,color:#000
```

- **Le son ne passe pas par l'API** : le lecteur lit directement le flux de la station, sans relais, pour ne pas surcharger le serveur. Conséquence, tranchée avec ELS-22 : une page en HTTPS ne peut lire que des flux en HTTPS, donc seules les stations à flux `https://` entrent dans le cache (environ 30 % des stations en ligne sont écartées pour cette raison, [ADR-0005](adr/0005-importation-des-stations-depuis-radio-browser.md)).
- **Le navigateur ne parle jamais à l'annuaire** (C11) : l'API recopie les stations dans sa base et les sert depuis là. Aujourd'hui par la commande `npm run stations:import` (ELS-22), demain chaque nuit (ELS-37).
- **Supabase sert uniquement de base** : authentification, règles d'accès et validation sont codées dans l'API. Son API automatique est fermée : la sécurité par ligne (RLS) est activée sur chaque table, sans aucune règle (voir `docs/donnees.md`).

## 4. Vue technique : où ça tourne

```mermaid
flowchart LR
    T1["Poste de dev : Ubuntu, Node 24,<br/>Cursor, Claude Code"]:::code
    T2["GitHub : main protégé,<br/>une PR par ticket"]:::code
    T3["Intégration continue (GitHub Actions) :<br/>lint + tests à chaque push (ELS-14),<br/>bout en bout dans Chromium (ELS-28),<br/>tests sur une base PostgreSQL<br/>lancée par la CI (ELS-117),<br/>relecture de chaque PR par Claude"]:::code
    T4["Hébergement chez Render (ELS-15) :<br/>API + interface sur une seule adresse,<br/>déployées si la CI est verte"]:::code
    T5["Supabase : PostgreSQL seul,<br/>son API auto fermée par la RLS"]:::code
    T6["Secrets en variables d'environnement,<br/>jamais dans le dépôt"]:::code
    T7["Navigateur de l'auditeur,<br/>mobile et desktop, en HTTPS"]:::decide
    T8["Flux des stations : seuls les flux<br/>HTTPS entrent dans le cache (ELS-22)"]:::code

    T1 --> T2 --> T3 --> T4 --> T5
    T7 --> T4
    T7 -- "audio en direct" --> T8

    classDef code fill:#d3f9d8,stroke:#2b8a3e,color:#000
    classDef decide fill:#d0ebff,stroke:#1c7ed6,color:#000
    classDef trancher fill:#ffe8cc,stroke:#e8590c,color:#000
```

Le détail des outils et de leurs versions est dans `docs/els-11-environnement.md`.

**L'intégration continue** (`.github/workflows/ci.yml`) rejoue à chaque push, sur une machine neuve de GitHub Actions, ce qu'on lance en local, en trois travaux : ESLint et les tests pour l'API ; ESLint, les tests et la construction pour l'interface ; et, depuis ELS-28, les tests de bout en bout (« Bout en bout (Playwright) »), qui publient leur rapport HTML en artefact. Depuis ELS-117, les tests de base de la CI ne visent plus Supabase : les travaux « API » et « Bout en bout » démarrent chacun une base PostgreSQL 17 sur la machine de la CI (service `postgres` de GitHub Actions), effacée à la fin, et les tests y créent leurs schémas jetables. La CI ne prend plus aucune des 15 connexions de Supabase ni de son budget d'accès disque, partagés avec le site en ligne, et les trois travaux de toutes les CI tournent en parallèle ([ADR-0028](adr/0028-base-postgresql-dans-la-ci-et-ports-de-bout-en-bout-reglables.md)). Les tests lancés à la main visent toujours Supabase, avec une connexion par schéma jetable et 3 fichiers à la fois (ELS-94, [ADR-0024](adr/0024-connexions-des-tests-bornees-sous-la-limite-de-supabase.md)). Une PR ne peut être fusionnée que si les contrôles exigés sont verts (règle de protection de `main` : les trois travaux sont exigés, vérifié le 29 novembre 2026). Les niveaux de tests et les tests de sécurité sont décrits dans [`docs/plan-de-tests.md`](plan-de-tests.md).

**La relecture automatique** (`.github/workflows/claude-code-review.yml`, depuis le 30 novembre 2026) complète la CI : la CI dit si le code marche, la relecture dit s'il est bien écrit et sans faille. À l'ouverture d'une pull request, puis à chaque nouveau push dessus, Claude Code Action lance la relecture `code-review` (la même que `/code-review` en local) et publie ses remarques sur la PR : un commentaire sur chaque ligne en cause, ou une synthèse s'il ne trouve rien. Elle conseille sans bloquer : elle ne fait pas partie des contrôles exigés pour fusionner. Le jeton du workflow ne fait que lire ; les commentaires sont publiés par l'application GitHub Claude, et l'accès à Claude passe par le secret GitHub `CLAUDE_CODE_OAUTH_TOKEN`.

**L'hébergement** est décrit dans `render.yaml` ([ADR-0003](adr/0003-hebergement-sur-render.md)) : l'API (`elsewhere-api`, Node 24, Francfort) et l'interface (`elsewhere-web`, site statique) sont chez Render. Le navigateur ne connaît qu'une adresse, celle de l'interface : Render y transmet `/api/*` à l'API, comme Vite le fait en développement. Les deux services ne se déploient qu'après une CI verte sur `main` ; l'API lance la migration de la base à son démarrage. Adresse de préproduction : <https://elsewhere-web-ifej.onrender.com>. Le site statique de l'interface reçoit de Render ses en-têtes de sécurité (`headers` dans `render.yaml`, ELS-28) : une politique de contenu (CSP) qui n'autorise que les scripts et les appels d'Elsewhere, et le son des radios en HTTPS, plus la protection contre l'affichage dans un cadre. Depuis ELS-119, il reçoit aussi ses règles de cache ([ADR-0029](adr/0029-memoire-courte-du-serveur-et-cache-du-navigateur.md)) : les fichiers de `/assets/`, dont le nom porte une empreinte que Vite change à chaque version, sont gardés un an (`public, max-age=31536000, immutable`) ; la page (`/` et `/index.html`) est toujours revérifiée (`no-cache`), et les adresses profondes gardent la valeur par défaut de Render (`max-age=0`). Les chemins des règles ne se chevauchent pas : la documentation de Render ne dit pas quelle règle gagnerait. L'offre gratuite de Render endort l'API après un moment sans visite (30 à 60 s au réveil) : l'interface le dit après 3 s d'attente des lieux.

**La mise en production** (ELS-30) est décrite pour le jury dans [`docs/mise-en-production.md`](mise-en-production.md) : la chaîne du push à la bascule, ce qui se passe quand une étape échoue (l'ancienne version reste en ligne), les variables d'environnement par leur nom, les migrations vers l'avant, le retour arrière, l'importation des stations, l'offre de Render et la recréation de zéro. Après chaque mise en ligne, `npm run verifier:en-ligne` (dans `e2e/`) vérifie la version servie par Render, en lectures seulement ([ADR-0018](adr/0018-verification-en-ligne-a-la-main-apres-chaque-mise-en-ligne.md)) ; vérifié le 29 novembre 2026 : 7 sur 7 (9 vérifications depuis ELS-119, qui ajoute le cache des fichiers et de la page), et Render ne pose pas la politique de contenu de l'interface sur `/api/docs/` (ELS-75). **Le MVP est gelé** depuis ELS-30 jusqu'au 14 décembre 2026 (`CONTRIBUTING.md`) ; ce qui est livré et reporté est dans [`docs/bilan-mvp.md`](bilan-mvp.md).

**Les tests de bout en bout** (ELS-28, [ADR-0013](adr/0013-tests-de-bout-en-bout-avec-playwright.md)) vivent dans leur propre dossier. Playwright y démarre la vraie API sur un schéma jetable, avec un jeu de données de test et un faux client ICY, puis l'interface construite, et pilote Chromium en écran de téléphone, et en grand écran pour la version ordinateur (ELS-79) :

```text
e2e/
├── package.json              Playwright, ESLint, yaml (lecture de render.yaml)
├── README.md                 lancer les tests, régler les ports (E2E_API_PORT, E2E_WEB_PORT), deux séries en même temps (ELS-117)
├── playwright.config.js      Chromium en 390 px, deux serveurs (API 3100, interface 4173 par défaut), rapport HTML
├── servers/
│   └── start-api.js          schéma jetable (outil d'ADR-0002) + jeu de données + faux client ICY ; efface le schéma à l'arrêt
├── support/
│   ├── environment.js        ports réservés (API 3100, interface 4173, réglables par E2E_API_PORT et E2E_WEB_PORT, ELS-117) et présence de la base, écrits une seule fois
│   ├── test-data.js          lieux, stations, thèmes et titres de test, dont les textes piégés (XSS)
│   ├── fixtures.js           saut sans base, son simulé et flux demandés (playedSources), attente des radios d'une ville (waitForBoard), membre et moment créés par l'API, passage de l'écran d'entrée (ELS-78 ; sur ordinateur, le passeport fermé puis /lieux, ELS-101)
│   ├── accessibilite.js      mesures d'accessibilité : focus visible (contour, 3:1 contre son fond), avance au clavier, contraste du texte affiché, débordements (ELS-107)
│   └── online-checks.js      logique de la vérification en ligne : 9 lectures, en-têtes lus dans render.yaml selon le chemin, cache de /assets/ et de la page (ELS-119), attente du réveil (ELS-30)
├── scripts/
│   └── verifier-en-ligne.js  npm run verifier:en-ligne [-- adresse] : vérifie la version servie par Render, à la main après chaque mise en ligne (ELS-30, ADR-0018)
└── tests/
    ├── parcours-principal.test.js   écouter, garder un moment sans compte, s'inscrire, passeport, supprimer, se déconnecter
    ├── entree-par-theme.test.js     un thème, ses stations, la radio suivante reste dans le thème
    ├── connexion-ordinateur.test.js   1280 × 800 : inscription dans la colonne, onglets qui changent l'adresse, consentement obligatoire, retour à l'Écoute sans couper la radio (ELS-106)
    ├── version-ordinateur.test.js   1280 × 800 : carte à gauche, colonne passeport à droite (320 à 420 px), vue Écoute (pause, suivante, clavier), changement de vue sans couper le son, retour du navigateur, mini-lecteur, retour au téléphone sous 1024 px et à 200 %, son gardé en changeant de largeur (ELS-79, ELS-97)
    ├── carte-des-lieux.test.js      1280 × 800 : entrée à chaque ouverture par « / », carte sans défiler, villes et info-bulle, clic sur Lagos qui joue, recherche au clavier (flèches sans son, Entrée qui joue), plus de menus ni « Surprends-moi » (ELS-80, ELS-99, ELS-70, ELS-98)
    ├── passeport-ferme.test.js      1280 × 800 et 1440 × 900 : la couverture à « / », une ville sélectionnée, un seul clic qui joue et ouvre la vue Écoute (focus sur le bouton lecture/pause), une ville de la carte qui joue aussi (ELS-101)
    ├── carte-atlas.test.js          1280 × 800 et 1440 × 900 : carte qui remplit sa zone à ses proportions, survol (info-bulle, radios lues d'avance), clic qui lance une radio, un seul arrêt de Tab et les flèches ; les 196 lieux : points groupés, liste, Échap, toutes les villes atteignables (ELS-98)
    ├── recherche-et-themes.test.js  1280 × 800 et 1440 × 900 : marque et champ sur une ligne, puces de 44 px dessous sur deux rangées au plus, sans défilement (ELS-107), recherche au clavier (flèches, Échap), texte en 16 px, thème sans radio (ELS-99)
    ├── clavier-ordinateur.test.js   1280 × 800, clavier seul : tout le parcours (couverture, écoute, inscription, recherche, thèmes, carte, tamponner, Mes moments, mini-lecteur, compte, connexion), focus visible à chaque arrêt de Tab, rien de piégé ; noms lus par un lecteur d'écran (ELS-107)
    ├── contrastes-ordinateur.test.js   1440 × 900 : le contraste de chaque texte affiché, dans 18 états (survols, erreurs, tampons), contre son fond réel (ELS-107)
    ├── tailles-ordinateur.test.js   1024, 1280, 1440 et 1920 px : rien ne déborde ni n'est coupé, zones cliquables de 44 px ; « réduire les animations » respecté (ELS-107)
    ├── telephone-tiroir.test.js   360 et 390 px, au toucher : antenne, lieux, recherche, radio jouée dans le geste, lieu → radio → mi-hauteur → Mes moments plein écran → retour → replié sans coupure du son, captures des trois hauteurs, adresses → hauteurs (ex-telephone-inchange d'ELS-107, ELS-110)
    ├── ordinateur-tout-sur-lieux.test.js   1280 × 800 et 1440 × 900 : puce Jazz, radio choisie dans la recherche, écouter et garder un moment sans quitter /lieux ; le thème reste actif d'une ville à l'autre (ELS-99) ; vue Écoute sans défilement (ELS-86, ELS-97)
    ├── icone-onglet.test.js         l'onglet déclare /favicon.svg, le logo d'Elsewhere et non celui de Vite (ELS-84)
    ├── carte-dense.test.js          1280 × 800 et 1440 × 900 : les 196 vrais lieux, deux points jamais à moins de 12 px (ELS-98), ville choisie dans la recherche montrée sur la carte (ELS-70, ELS-99)
    ├── planche-drapeaux.test.js     les 249 drapeaux se chargent depuis /flags/ ; capture de la planche jointe au rapport (docs/images/els-85-planche-drapeaux.png, ELS-85)
    ├── drapeaux.test.js             les 196 vrais lieux : un drapeau chargé pour chacun sur téléphone, moins de la moitié demandés à l'ouverture, antenne sans drapeau ; devant chaque suggestion de la recherche (ELS-99) et dans la bulle sur ordinateur (ELS-85)
    ├── securite-xss.test.js         textes piégés affichés comme du texte, sur chaque écran
    ├── securite-acces.test.js       sans compte : rien de privé ; un membre B face aux moments de A
    ├── securite-session.test.js     cookie HttpOnly, SameSite=Lax, Secure ; inutilisable après déconnexion
    ├── securite-entrees.test.js     400 propres, sans trace technique ; identifiant piégé refusé avant la base
    ├── securite-en-tetes.test.js    en-têtes de l'API ; CSP de render.yaml rejouée, son compris, sur téléphone et en grand écran, et sur /api/docs/ (pire cas, absent en préproduction le 29/11, ELS-75) ; règles de cache, jamais deux règles pour un même en-tête, empreinte dans le nom de chaque fichier de /assets/ (ELS-119)
    └── verification-en-ligne.test.js   la vérification en ligne sans réseau : chaque panne repérée, seulement des GET et HEAD (ELS-30)
```

## L'interface React

L'interface est servie en fichiers statiques. Elle ne parle qu'à l'API, toujours par `/api/...` à sa propre adresse, et toujours par un seul module (`api/api-client.js`). Les choix sont expliqués dans l'[ADR-0006](adr/0006-routage-et-organisation-de-l-interface.md).

```mermaid
flowchart LR
    M["main.jsx"] --> BR["BrowserRouter<br/>(adresse ↔ écran)"] --> AP["AuthProvider<br/>qui est connecté ?"] --> APP["App.jsx<br/>carte des écrans"] --> L["Layout<br/>AtlasShell (ordinateur)<br/>ou PhoneShell (téléphone)"]
    L --> PL["PlayerProvider<br/>lecteur unique + élément audio<br/>(ELS-25)"]
    PL --> P["pages/ : un écran par fichier"]
    P -- "usePlayer()" --> PL
    APP -- "« / », premier passage<br/>de la séance (téléphone)" --> E78a["EntryRoute : écran d'entrée<br/>du prototype, hors Layout<br/>(ELS-78)"]
    E78a -- "toucher l'antenne" --> L
    P --- E78b["PixelArt.jsx : carte du monde,<br/>antenne, logo, drapeaux<br/>en pixels (assets/pixel/, ELS-78)"]
    L --- R79b["≥ 1024 px (ELS-79, remplacé par ELS-97) :<br/>TabBar devenait le menu latéral,<br/>MiniPlayer la barre de lecture"]
    P --- E80b["≥ 1024 px (ELS-80, useDesktop) :<br/>PlacesDesktop, carte (PlacesMap),<br/>menus, Surprends-moi (retirés par ELS-99)"]
    E78b --- E85a["Drapeaux de 249 pays (ELS-85) :<br/>public/flags/&lt;code&gt;.svg, chargés à la demande ;<br/>flag-codes.js dit lesquels existent"]
    E80b --- E70d["Carte dense (ELS-70) : un point par case<br/>(placeDots), ondes sur le lieu choisi<br/>et au survol, sans mât (ELS-83) ; tirage lu d'avance<br/>(GET /api/places/random) ; points et ondes<br/>remplacés par ELS-98"]
    E80b --- E86c["Écran unique (ELS-86) : menu Thème<br/>(?theme=) ; MiniPlayer devient PlayerBar,<br/>le bandeau qui porte tout le lecteur ;<br/>/lecteur et /lieux/:id → /lieux"]
    P --- E92b["Téléphone (ELS-92) : champ « Chercher<br/>un lieu » de PlacesPage, filtre de<br/>places/match-place.js sur la liste reçue,<br/>nombre de résultats annoncé (aria-live)"]
    PL --- AT2["Refonte Atlas (ELS-95, ADR-0026), décidée :<br/>PlayerProvider, dans Layout, est au-dessus<br/>de la colonne (ordinateur, ELS-97) et<br/>du tiroir (téléphone, ELS-110) ;<br/>5 vues du passeport écrites une fois ;<br/>adresses gardées"]:::decide
    E86c --- E87b["ELS-87 : TabBar sans Thèmes ;<br/>ThemesRoute, ThemeRoute → /lieux ;<br/>placeEntry porte le thème du filtre,<br/>gardé avec le moment"]
    L --- E97b["≥ 1024 px (ELS-97) : AtlasShell remplace<br/>TabBar, main et MiniPlayer : PlacesDesktop<br/>monté une fois, PassportColumn (en-tête,<br/>Outlet, PassportMiniPlayer) ; /lieux → ListenView ;<br/>PlayerBar supprimé, même PlayerProvider"]
    E97b --- E98b["ELS-98 : PlacesMap réécrite (fond<br/>land-dots.svg en masque, clusterPlaces,<br/>map-keyboard, use-place-boards,<br/>use-stamped-places) ; KeepMomentProvider<br/>monte dans AtlasShell (carte + colonne)"]
    E98b --- E99b["ELS-99 : PlaceSearch (combobox ARIA,<br/>buildSuggestions de match-place.js, cache<br/>use-place-boards) et ThemeChips dans<br/>PlacesDesktop ; menus, Surprends-moi et<br/>dice.svg retirés"]
    L --- E100b["ELS-100 : ListenView (carte claire,<br/>Ailleurs via useRandomDraw, tampon) ;<br/>PlayToggle partagé par ListenView,<br/>PassportMiniPlayer et MiniPlayer ;<br/>keptPlaceId exposé par KeepMomentProvider"]
    L --- E103b["ELS-103 : PassportPage → PassportView<br/>sur ordinateur (Stamp, stampStyle,<br/>weekStamps) ; GET /moments, /passport,<br/>/places ; un tampon → /lieux + state.placeId"]
    E103b --- E116b["ELS-116 : WeekStamps partagé par<br/>PassportView et ListenView ;<br/>MemberMomentsProvider (dans<br/>AtlasShell) : un seul GET /moments<br/>pour la carte et la colonne ; cityKey"]
    E97b --- E101b["ELS-101 : « / » dans Layout, qui garde<br/>la couverture ouverte ; au premier son,<br/>/lieux remplace « / » ; ClosedPassport<br/>dans PassportColumn (cover) ; suggest-city<br/>(soir, givesTitles, 5 lectures au plus,<br/>cache commun) ; replayMoment dans le clic"]
    E116b --- E104b["ELS-104 : MomentsPage → MomentsView<br/>sur ordinateur ; MapChoiceProvider (dans<br/>AtlasShell) : choix de la carte, cache<br/>use-place-boards et useChooseOrPlay<br/>partagés ; use-moment-deletion (keepalive)"]
    L --- E105b["ELS-105 : AccountPage → AccountView<br/>sur ordinateur (useDesktop) ; tampons =<br/>longueur de GET /api/moments ;<br/>aria-current sur le bouton rond ;<br/>déconnexion → /lieux sur ordinateur"]
    L --- E110b["Téléphone (ELS-110, ADR-0030) : PhoneShell<br/>remplace TabBar, main et MiniPlayer : la page<br/>de l'adresse (inert en plein écran) et<br/>PassportDrawer (drawer-heights.js,<br/>use-drawer-drag.js) ; PassportProviders et<br/>use-passport-view partagés avec AtlasShell ;<br/>/lecteur → /lieux à mi-hauteur"]
    L --- E106b["ELS-106 : SignInView (onglets = liens,<br/>état from), LoginForm et RegisterForm<br/>partagés avec le téléphone ;<br/>passport/return-to.js"]
    PL -- "flux audio en direct, sans relais" --> FX["Flux HTTPS des stations"]
    P -- "useAuth()" --> AP
    AP -- "auth-api.js" --> C["api-client.js<br/>fetch /api, erreurs communes"]
    C -- "HTTPS · JSON + cookie" --> API["API Express"]

    classDef code fill:#d3f9d8,stroke:#2b8a3e,color:#000
    class M,BR,AP,APP,L,P,C,PL,E78a,E78b,R79b,E80b,E70d,E85a,E86c,E87b,E110b code
    classDef decide fill:#d0ebff,stroke:#1c7ed6,color:#000
    class AT2 decide
```

| Adresse | Écran | Maquette |
| --- | --- | --- |
| `/` | Écran d'entrée du prototype au premier passage de la séance sur téléphone (ELS-78), à chaque ouverture sur ordinateur (ELS-80) ; sinon redirection vers les lieux | |
| `/lieux` | Lieux en direct, triés par pays en français (environ 200 lieux, ELS-70) : pays, heure locale mise à jour chaque minute, nombre de radios (F1). Sur ordinateur : la vue Écoute de la colonne passeport (ELS-97), qui porte tout le lecteur, à droite de la carte Atlas (un clic sur une ville lance une de ses radios, ELS-98 ; au-dessus d'elle, la recherche d'une ville ou d'une radio et les puces de thèmes, ELS-99, qui remplacent les menus « Thème », « Lieu », « Radio », « Écouter » et « Surprends-moi » d'ELS-80, ELS-70 et ELS-86). La carte reste affichée sous toutes les vues de la colonne. Sur téléphone (ELS-110) : la liste, derrière le tiroir du passeport replié, avec « Écouter par thème » ; mi-hauteur si la navigation le demande. | 01 |
| `/lieux/:id` | Tableau du direct d'un lieu : chaque station avec son titre, ou « Titre non transmis par la radio » ; lieu introuvable (F1). Sur ordinateur : ramène à `/lieux` avec ce lieu choisi (ELS-86). Sur téléphone : derrière le tiroir replié (ELS-110). | 02 |
| `/inscription` | Créer un compte, avec la case de consentement non cochée (C2). Sur ordinateur : la vue Connexion de la colonne, onglet « Créer mon passeport » (ELS-106). Sur téléphone : la même vue, dans le tiroir en plein écran (ELS-110). | 08 |
| `/connexion` | Se connecter. Sur ordinateur : la vue Connexion de la colonne, onglet « Se connecter » ; après le succès, retour à la vue de départ (ELS-106). Sur téléphone : la même vue, dans le tiroir en plein écran ; s'il y a un moment en attente, le retour ouvre le tiroir à mi-hauteur (ELS-110). | 09 |
| `/compte` | Mon compte : e-mail, date du consentement, déconnexion. Sur ordinateur : la vue Compte de la colonne (ELS-105), une page d'identité du passeport (titulaire, « Délivré le » = date d'inscription, « Tampons » = nombre de moments, consentement), ouverte par le bouton rond qui prend un anneau rose, avec « Retour au passeport » ; après « Se déconnecter », la colonne passe sur Écoute (`/lieux`) et la radio continue. « Supprimer mes données » attend ELS-40. Sans compte : la connexion (sur ordinateur, la vue Connexion, qui ramène au compte après le succès, ELS-106). Sur téléphone : la même vue, dans le tiroir en plein écran (ELS-110). | 12 (partie) |
| `/themes` | Liste fermée des thèmes et nombre de radios. Sur ordinateur : ramène à `/lieux`, et l'onglet Thèmes n'existe pas (ELS-87). Sur téléphone : derrière le tiroir replié, avec « ← Lieux » (plus d'onglet, ELS-110). | 03 |
| `/themes/:slug` | Radios du thème, ou thème vide et voisin proposé. Sur ordinateur : ramène à `/lieux` avec ce thème choisi dans le filtre, « Tous les thèmes » s'il est inconnu (ELS-87). Sur téléphone : derrière le tiroir replié (ELS-110). | 04, 05 |
| `/lecteur` | Lecteur : station, lieu et heure locale, titre et son âge ou « Titre non transmis par la radio », pause, radio suivante, flux en panne, garder ce moment ; sans radio, un lien vers les lieux (F3, F5). Sur ordinateur : ramène à `/lieux`, la vue Écoute de la colonne passeport porte tout cela (ELS-86, ELS-97). Sur téléphone (ELS-110) : ramène aussi à `/lieux`, avec le tiroir à mi-hauteur sur la vue Écoute ; l'écran Lecteur a disparu. | 06, 07, 08 |
| `/passeport` | Passeport : pays du membre et nombre de moments, privé ; lien « Tous mes moments » (F6, ELS-20). Sur ordinateur, la vue Passeport de la colonne (ELS-103) ; sur téléphone, la même, dans le tiroir en plein écran (ELS-110). | 10 |
| `/passeport/:countryCode` | Un pays : moments du plus récent au plus ancien, suppression confirmée ; pays absent (F6). Sur téléphone : dans le tiroir en plein écran (ELS-110). | 11 |
| `/moments` | Mes moments : tous les moments, du plus récent au plus ancien, suppression confirmée (F6). Sur ordinateur, la vue Mes moments de la colonne (ELS-104) ; sur téléphone, la même, dans le tiroir en plein écran (ELS-110). | 10, 11 |
| toute autre | Page introuvable | |

- **Qui est connecté** : au chargement, `AuthProvider` appelle `GET /api/auth/me` (200 : le membre ; 401 : personne). Le cookie de session est `HttpOnly` : seule l'API sait s'il est valide. Les écrans de compte affichent « Chargement… » jusqu'à la réponse, puis redirigent si besoin. Une réponse de `/me` arrivée après une connexion ou une inscription réussie est ignorée. Si `/me` ne répond pas (réseau, erreur 5xx, API gratuite qui se réveille), ce n'est pas un visiteur : `AuthProvider` expose `loadError` et `retryLoad()`, et « Mon compte » et les écrans privés affichent `SessionLoadError` (« Serveur injoignable. Réessayez dans un instant. » pour le réseau ou une erreur 5xx, « Impossible de lire votre session. Réessayez dans un instant. » pour une autre réponse inattendue, annoncé, avec « Réessayer »), sans renvoyer vers la connexion, et l'onglet « Compte » mène alors au compte, pas à la connexion ; les écrans publics restent utilisables (ELS-69). L'onglet « Compte » mène au compte ou à la connexion selon la réponse.
- **Les erreurs de l'API** sont placées par `forms/form-errors.js` : un champ fautif (400, ou 409 pour l'e-mail déjà inscrit) a son message sous le champ, relié par `aria-describedby`, et reçoit le focus ; les autres (401, 429, 500, réseau coupé) s'affichent en tête du formulaire, dans une zone `role="alert"` lue par les lecteurs d'écran. Les erreurs sont vidées à chaque envoi (une erreur identique est ainsi annoncée de nouveau), et celle d'un champ disparaît dès qu'on le modifie.
- **Les écrans qui lisent l'API** (lieux, tableau du direct, passeport, un pays du passeport, mes moments) passent par le crochet `useApiData` ; les trois écrans privés l'appellent à travers `useMemberData`, qui confie un 401 à la garde `MembersOnly` : « Chargement… » annoncé (`role="status"`), puis l'erreur avec un bouton « Réessayer », ou les données. Une réponse qui arrive après un changement de lieu est ignorée. Un lieu inconnu (404) affiche « Lieu introuvable » ; une adresse qui ne contient pas que des chiffres (`/lieux/abc`, `/lieux/..`) l'affiche aussi, sans même appeler l'API. L'écran garde toujours un titre `<h1>`, y compris pendant le chargement, et lui donne le focus à l'ouverture d'un lieu : le lecteur d'écran annonce le nouvel écran.
- **L'heure locale** est calculée par le navigateur avec `Intl.DateTimeFormat` et le fuseau IANA du lieu ; elle avance au début de chaque minute, sans rappeler l'API ([ADR-0007](adr/0007-lieux-et-tableau-du-direct.md)).
- **Les écrans privés** (passeport, un pays, mes moments) passent par `MembersOnly` : sans compte, ils ne montrent rien de privé et n'appellent pas l'API ; un message (`SignInRequired`) invite à se connecter ou à créer un compte. Une session expirée (401), à l'ouverture comme pendant une suppression, mène au même message : l'écran ou la ligne le signale par `useSessionExpired`, et la garde remplace l'écran. Le jour « dernier le … » d'un pays est celui vécu sur place (`lastLocalTime`), comme l'heure des moments. L'écran d'un pays donne le focus à son titre à l'ouverture. Une même ligne de moment (`MomentRow`) sert aux deux listes : station, lieu, heure sur place recopiée telle que le serveur l'a calculée, titre ou « Titre non transmis par la radio », thème d'entrée. La suppression se confirme dans la ligne même, sans fenêtre du navigateur ([ADR-0012](adr/0012-passeport-calcule-a-la-lecture-par-group-by.md)).
- **Le lecteur** (ELS-25, ELS-65, [ADR-0011](adr/0011-lecteur-unique-son-direct-et-moment-en-attente.md)) : `PlayerProvider`, placé dans `Layout`, garde la station en cours, la liste d'entrée et l'état (arrêt, chargement, lecture, pause, panne, son bloqué), et possède le seul élément `<audio>` de l'application. Chaque ligne de station a un bouton « Écouter … » ; le son ne démarre que dans le gestionnaire du toucher, et l'élément lit directement le flux HTTPS de la station. Le mini-lecteur s'affiche au-dessus des onglets ; l'écran `/lecteur` montre tout en grand. Depuis ELS-97, `PlayerProvider` entoure, dans `Layout`, les deux versions (téléphone et coquille Atlas de l'ordinateur) : changer de largeur de fenêtre ou de vue ne recrée jamais l'élément audio.
- **La radio suivante** est prise dans la liste d'entrée (les stations du lieu ou du thème d'où l'on a lancé la radio), en boucle, jamais ailleurs. **Un flux en panne** (erreur de l'élément audio, ou aucun son au bout de 10 secondes) affiche sa cause en mots simples, « Réessayer » et la radio suivante du même lieu ou thème. Un son bloqué par le navigateur affiche un bouton « Relancer le son ».
- **Le titre en cours** est demandé à `GET /api/stations/:id/now-playing` (contrat commun, route codée par ELS-71) pendant la lecture seulement : dès que le son arrive, puis toutes les 30 secondes ; arrêt à la pause, au changement de radio et au démontage. Un appel en échec affiche « Titre non transmis par la radio », jamais l'ancien titre. Media Session montre le nom de la station et le titre seulement s'il est transmis, avec lecture, pause et radio suivante.
- **La refonte Atlas** (ELS-95, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md), **décidée le 1er décembre 2026 ; sur ordinateur, la coquille est codée par ELS-97** (voir le point suivant) ; maquettes dans [`docs/design/atlas/`](design/atlas/README.md)) : la carte devient le centre de l'écran sur ordinateur **et** sur téléphone, et tout le reste passe dans un seul passeport à cinq vues (Écoute, Passeport, Mes moments, Compte, Connexion), en colonne à droite sur ordinateur et en tiroir à trois hauteurs sur téléphone. `PlayerProvider` et son seul `<audio>` (ADR-0011), placés *dans* `Layout` (l'écran d'entrée du téléphone, `EntryPage`, étant hors de `Layout`), sont au-dessus des deux conteneurs depuis ELS-97 : changer de vue, de hauteur de tiroir ou de largeur ne coupera jamais le son. Les vues sont écrites une fois, seul le conteneur change ; les adresses sont gardées : `/` ouvre la carte et, sur ordinateur à l'ouverture par `/`, le passeport fermé (ELS-101 ; le téléphone garde l'antenne jusqu'à ELS-114) ; `/lieux` ouvre Écoute ; `/passeport` et `/passeport/:countryCode`, Passeport ; `/moments`, Mes moments ; `/compte`, Compte (ou Connexion sans compte) ; `/connexion` et `/inscription`, Connexion ; `/lecteur`, `/lieux/:id`, `/themes` et `/themes/:slug` sont renvoyées vers Écoute. Sans prénom dans l'API, la colonne affiche « Passeport », et le bouton rond l'initiale de l'e-mail (ou une silhouette sans compte). L'API et la base ne changent pas. Le téléphone garde sa navigation jusqu'à ELS-110.
- **Les titres dès l'ouverture d'un écran** (ELS-90, [ADR-0023](adr/0023-titres-en-cours-des-l-ouverture-d-un-ecran.md), exception au gel) : `hooks/use-live-titles.js` reçoit la liste des stations affichées et, une seule fois à l'ouverture (et à chaque nouveau lieu ou thème), demande à `GET /api/stations/:id/now-playing` le titre de chaque station `givesTitles === true` qui n'a pas de titre frais, jamais les « non » ni les « pas encore testées ». 4 demandes à la fois au plus, 60 par écran au plus ; erreurs et 429 ignorés sans rien afficher ; un `AbortController` coupe tout quand l'écran est quitté. Il rend la même liste, dans le même ordre, avec les titres arrivés : `PlaceBoardPage` et `ThemePage` (téléphone) l'affichent dans leurs lignes. Le menu « Radio » de l'ordinateur, qui les montrait aussi, a été retiré par ELS-99 : sur ordinateur, le titre se lit dans la vue Écoute, une fois la radio lancée. Pas de relecture périodique : seul le lecteur relit le titre, toutes les 30 secondes.
- **Garder ce moment** (ELS-26) : connecté, l'écran envoie `POST /api/moments` et annonce « Moment gardé » (`role="status"`). Sans compte, le moment attend dans `sessionStorage` et l'écran propose de créer un compte ou de se connecter ; après la réussite, l'interface ouvre le lecteur, qui envoie le moment sans ressaisie, l'efface et le confirme (depuis la refonte Atlas : la vue Écoute de la colonne, ou du tiroir à mi-hauteur sur téléphone, ELS-110 ; le moment part de `KeepMomentProvider`, toujours monté).
- **L'habillage** (ELS-78, [ADR-0015](adr/0015-habillage-pixel-art-et-ecran-d-entree.md)) reprend le prototype en pixel art : ses couleurs, rayons, ombres et lueurs sont les variables CSS de `index.css` ; le bleu lumineux `--primaire-vif` est réservé aux formes, le texte bleu est `--primaire` (contrastes dans `docs/els-7-maquettes.md`). Les illustrations, toutes décoratives (`alt=""`), sont des composants de `components/PixelArt.jsx` : la carte du monde en pixels (lieux, lecteur), le drapeau en pixels du pays (`PixelFlag`, vignette des lieux, des stations, des moments et des pays du passeport ; la petite antenne pour un pays sans drapeau dessiné, jamais une image inventée d'un lieu), le logo en onde, et l'antenne sur son île recadrée du prototype. Le même logo en onde, sur un carré bleu nuit, est l'icône de l'onglet du navigateur (`web/public/favicon.svg`, ELS-84 ; elle remplace l'éclair de Vite laissé par le modèle de départ). Les SVG sont fabriqués par `web/scripts/build-pixel-art.js` à partir de Natural Earth (domaine public), versionnés, et le script n'est pas lancé au build.
- **Les jetons de design Atlas** (ELS-96, première brique de la refonte Atlas, ELS-95) : `web/src/atlas-tokens.css`, chargé une seule fois par `main.jsx` avant `index.css`, pose à la racine (`:root`), pour l'ordinateur et le téléphone, les douze couleurs de la maquette (`--papier`, `--encre`, `--encre-claire`, `--trait`, `--pointille-carte`, `--page-passeport`, `--texte-colonne-2`, `--bordure-colonne`, `--tampon-magenta`, `--tampon-rose`, `--tampon-ciel`, `--tampon-ocre`), plus `--tampon-magenta-texte` (le magenta foncé du texte de « Tamponner ce moment », ajouté par ELS-100), et deux polices, `--police-titre` (Big Shoulders Display 600 à 800) et `--police-texte` (Libre Franklin 400 à 600), avec leurs polices de secours. Les composants de la refonte n'écrivent aucune couleur en dur, seulement ces variables. **Les polices sont auto-hébergées** (licence OFL, fichiers et licences dans `web/src/assets/fonts/`) : Vite les sert depuis Elsewhere, la politique de contenu de `render.yaml` (`font-src 'self'`) ne change pas et aucune visite n'est signalée à Google. Ce choix revient sur le point 4 de l'[ADR-0015](adr/0015-habillage-pixel-art-et-ecran-d-entree.md) (« pas de police téléchargée ») pour la refonte seulement ; l'ADR de la refonte (ADR-0026, ELS-109) le reprend. Chaque police est une police variable coupée en deux fichiers (`latin`, `latin-ext`, par `unicode-range`), avec `font-display: swap` : le navigateur ne télécharge un fichier que lorsqu'un texte l'emploie, donc rien tant qu'aucun écran de la refonte n'existe. Un test (`atlas-tokens.test.js`) vérifie les noms et les valeurs, les polices déclarées une seule fois, et le contraste (formule WCAG) de chaque couple texte/fond de la maquette : tous les couples des jetons dépassent 4,5:1, vérifié par `atlas-tokens.test.js`, seule source des rapports. Le **focus visible** est une règle commune : contour de 2 px décalé de 2 px (au lieu de 3 et 3), de la couleur `--focus-couleur` (le bleu `--primaire` sur les écrans actuels ; une zone de la refonte la change selon son fond). Les écrans actuels ne changent pas d'apparence, à ce contour près.
- **Les drapeaux de tous les pays** (ELS-85, [ADR-0020](adr/0020-drapeaux-en-pixels-de-tous-les-pays-tires-de-flag-icons.md), exception au gel) : 249 drapeaux en pixels (18 × 12), six dessinés à la main et les autres tirés de flag-icons 7.6.0 (licence MIT) par `web/scripts/build-pixel-flags.js` (rendu sans anticrénelage par `@resvg/resvg-js`, dépendance de développement, puis dans chaque case la couleur la plus fréquente, les couleurs rares d'un emblème pesant plus ; coins transparents du Népal gardés). Ce ne sont pas des imports : ce sont des fichiers statiques de `web/public/flags/`, servis à `/flags/<code>.svg` (`img-src 'self'`), avec leur `LICENSE`. `PixelFlag` lit la liste produite `components/flag-codes.js` pour savoir, sans requête, si un code a un drapeau ; seul un code de la liste devient une adresse, tout autre garde l'antenne. `loading="lazy"` : le navigateur ne demande que les drapeaux proches de l'écran. Sur ordinateur, le drapeau est devant chaque suggestion de la recherche au-dessus de la carte (ELS-99 ; avant, devant le menu « Lieu ») et l'info-bulle d'un point de la carte, comme la liste d'un point groupé (ELS-98), montre le drapeau de chaque lieu.
- **L'écran d'entrée** (ELS-78) : à `/`, `EntryRoute` le montre seulement si c'est la première adresse de l'application (clé `default` de React Router) et, sur téléphone, s'il n'a pas déjà été vu dans l'onglet (`sessionStorage`, `pages/entry-session.js`) ; sur ordinateur, il revient à chaque ouverture par `/` (ELS-80, la largeur étant lue à l'arrivée) ; sinon il redirige vers `/lieux`. **Depuis ELS-101**, la route `/` est dans `Layout` : sur téléphone, `Layout` montre l'antenne seule (ni onglets ni mini-lecteur) ; sur ordinateur, la colonne montre le passeport fermé (voir « Le passeport fermé » plus bas), et ce qui suit ne vaut que pour le téléphone. Toute l'antenne est un bouton ; la sortie joue le zoom du prototype (un fondu si `prefers-reduced-motion`) et, à sa fin (`animationend`, repli de 1,5 s), ouvre `/lieux` en remplaçant `/` dans l'historique ; `Layout` joue l'arrivée puis efface l'état `fromEntry` de l'historique, pour qu'un rechargement ne la rejoue pas. Aucun son ne démarre.
- **La coquille Atlas de l'ordinateur** (ELS-97, refonte Atlas, ticket parent ELS-95, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md)) : au-delà de 64rem (`useDesktop`), `Layout` affiche `AtlasShell` à la place de la barre d'onglets, du contenu et du mini-lecteur : **la carte à gauche** (`PlacesDesktop` ; ses trois menus sont remplacés par la recherche et les puces de thèmes d'ELS-99) et **la colonne passeport à droite** (`PassportColumn`, entre 320 et 420 px, fond encre). `PlacesDesktop` est monté **une seule fois**, dans la coquille, et plus par la route `/lieux` : il reste visible sous toutes les vues et garde son état ; il relit donc le lieu ou le thème demandés (`state.placeId`, `state.themeSlug`) à chaque navigation, et plus seulement à son premier affichage. La colonne a un en-tête (« Passeport », et un bouton rond : l'initiale de l'e-mail vers `/compte`, ou une silhouette vers `/connexion` ; l'API n'a pas de prénom, on n'en invente pas), puis la vue de l'adresse (`<Outlet />`), puis, hors vue Écoute, le mini-lecteur (`PassportMiniPlayer` : lecture/pause, ville, heure locale, radio). La vue est l'adresse : `passport/passport-views.js` (`viewForPath`, fonction pure, la même pour le tiroir du téléphone, ELS-110) dit laquelle des cinq vues (Écoute, Passeport, Mes moments, Compte, Connexion) correspond à un chemin ; changer de vue est une navigation, sans rechargement, et le retour du navigateur revient à la vue précédente. La vue Écoute (`ListenView`, rendue par `PlacesPage` sur ordinateur) reprend tout l'ancien bandeau de lecture ; les autres vues reprennent les écrans existants en attendant leur nouveau rendu (ELS-103 et 104 ; la vue Compte a le sien depuis ELS-105, la vue Connexion depuis ELS-106). `useKeepMoment` est appelé une seule fois, par `player/KeepMomentProvider.jsx`, qui entoure la colonne (toujours montée ; depuis ELS-98, il est posé dans `AtlasShell` et entoure aussi la carte, qui passe une ville en pointillé dès qu'un moment y est gardé) et partage son état par un contexte React dédié (`player/keep-moment-context.js`, `useSharedKeepMoment`) : un moment en attente part une fois, quelle que soit la vue d'arrivée, et la vue Écoute marche dans n'importe quel conteneur (le tiroir d'ELS-110 l'entoure du même fournisseur, par `PassportProviders`). Un choix sur la carte ou dans la recherche (ELS-98, ELS-99) lance le son pendant le geste, puis ouvre la vue Écoute. Supprimés : `PlayerBar`, le menu latéral (logo, onglets), le « Fermer » des bulles, le lieu et « Radio suivante » cachés du mini-lecteur du téléphone et tout le CSS de l'ancienne mise en page d'ordinateur. Une adresse sans vue montre la page introuvable dans la colonne, avec « Retour à l'écoute » et le mini-lecteur. Couleurs et polices : seulement les jetons d'ELS-96 (`atlas-tokens.css` : `--encre`, `--papier`…, `--police-titre`, `--police-texte`). « Elsewhere » au-dessus de la carte est une marque (`<p>`) : le seul `<h1>` de la page est celui de la vue (« En écoute », lu mais non dessiné, pour la vue Écoute). Le téléphone ne changeait pas jusqu'à son tiroir (ELS-110, point suivant). **Changement de vue au clavier** (ELS-107) : si l'élément de la colonne qui avait le focus disparaît avec l'ancienne vue (« Tout le passeport », « Se déconnecter »…), `PassportColumn` donne le focus à la zone de la vue (jamais quand le focus était déjà sur la page, après un clic de souris sur la carte : la page ne défile pas) (contour bleu ciel au clavier seulement, `:focus-visible`) ; une zone `aria-live` masquée annonce le nom de la nouvelle vue (« Passeport », « Mes moments », « Mon compte »…, `viewName` de `passport/passport-views.js`, à côté de la règle des adresses), même quand le focus reste en place (bouton rond, recherche). Cette règle remplace l'état `focusView` que la déconnexion passait par l'adresse (ELS-105).
- **La vue Écoute de la maquette Atlas** (ELS-100, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) §6) : `ListenView` est une **carte claire qui s'arrête après le lecteur** ; dessous, le fond encre de la colonne (la zone de la vue prend la classe `passport-column__view--listen`), avec « Tout le passeport ». Dans la carte : le drapeau en pixels, la ville en grand (Big Shoulders Display 800, 44 px), l'état en pastille (magenta « En direct » quand la radio joue), « pays, heure locale » (mise à jour chaque minute), la radio, le titre ou « Titre non transmis par la radio », puis le bouton rond lecture/pause, « Radio suivante » (s'il y a une autre radio dans le lieu) et **« Ailleurs »**, et enfin **« Tamponner ce moment »** en pointillé magenta. « Ailleurs » **remplace « Surprends-moi »** (décision de Gabriel, 1er décembre 2026) : le même tirage dans le monde entier (`GET /api/places/random`, sans thème), **lu d'avance** par `player/use-random-draw.js` (`useRandomDraw`, sorti de `PlacesDesktop.jsx`) pour que `play()` parte pendant le clic, sans `await` (règle Safari) ; le bouton « Surprends-moi » sous la carte a été retiré par ELS-99. « Tamponner ce moment » est l'action « Garder ce moment » (mêmes appels, avec ou sans compte) avec d'autres mots (`player/keep-moment-wording.js`) ; une fois faite pour la radio en cours, le bouton dit « Moment tamponné ». `useKeepMoment` expose `keptPlaceId`, le lieu du moment qui vient d'être gardé (`status` reste `'kept'`), pour la ville en pointillé sur la carte (ELS-98) : chaque station de la liste d'entrée d'un lieu porte désormais `placeId` (null pour un thème), jamais envoyé à l'API. **Copies regroupées** : le bouton lecture/pause (`components/PlayToggle.jsx`, avec la classe de chaque endroit : le téléphone ne change pas d'apparence), pour la vue Écoute, le mini-lecteur de la colonne et celui du téléphone ; et « texte, heure locale » (`withLocalTime`, `time/local-time.js`), pour la vue Écoute (« Nigeria, 22 h 58 ») et le mini-lecteur de la colonne (« Séoul, 17 h 24 ») ; le mini-lecteur de l'ancien téléphone n'affichait pas d'heure (depuis ELS-110, le tiroir emploie le mini-lecteur du passeport, avec l'heure). Un titre absent s'écrit partout « Titre non transmis par la radio » (`MISSING_TITLE`, `player/player-context.js`, à côté de `STATUS_TEXT`). Après un échec du tirage, « Ailleurs » devient « Réessayer le tirage », comme « Surprends-moi ». Une fois le moment tamponné, la confirmation (`role="status"`) reste lue par le lecteur d'écran mais n'est plus dessinée, le bouton disant déjà « Moment tamponné » ; le texte du bouton est en magenta foncé (`--tampon-magenta-texte`, jeton ajouté par ELS-100, 6,5:1). Un seul bouton lecture visible à la fois : vue Écoute ou mini-lecteur.
- **La vue Passeport de la maquette Atlas** (ELS-103, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md)) : sur ordinateur, `/passeport` ouvre `PassportView` (rendue par `PassportPage` quand `useDesktop` répond oui ; le téléphone garde son écran jusqu'à ELS-113), posée sur le fond encre de la colonne : depuis la fusion d'ELS-105, « passport » était dans la liste des vues Atlas (`hasAtlasPage`, retirée par ELS-104 quand toutes les vues ont été converties, `passport/passport-views.js`), la colonne donne à sa zone la classe `passport-column__view--passport`, sans page claire ni « Retour à l'écoute » : la vue pose le sien, et le détail d'un pays (`/passeport/:countryCode`, même vue) pose sa propre page claire (`.passport-country`). De haut en bas : **« Cette semaine, N villes »** et le lien « Tout le passeport » ; une grille de **tampons** sur 3 colonnes ; **« Tout le passeport »**, la liste de tous les pays (l'ancien écran Passeport, chaque pays vers `/passeport/:countryCode`, qui garde son détail) et « Tous mes moments » ; enfin le pied **« N pays traversés »** et **« N moments gardés »**. Aucune route ni table nouvelle : les tampons viennent de `GET /api/moments`, les pays et leur nombre de `GET /api/passport`, le nombre de moments de la longueur de `GET /api/moments`. **« Cette semaine » = les 7 derniers jours glissants** : un moment compte si son `keptAt` date de moins de 7 × 24 heures (`passport/week-stamps.js`, `weekStamps`, fonction pure) ; une ville ne fait qu'un tampon, avec l'heure sur place de son moment le plus récent. Le **tampon** est un composant réutilisable (`components/Stamp.jsx`, repris par ELS-104) : la ville en Big Shoulders Display 800 (majuscules par le CSS), « 30 nov., 22 h 05 » en petit (`formatMomentShortTime`), le drapeau en pixels ; sa forme (cercle ou rectangle), son trait (plein ou pointillé), sa couleur (`--tampon-rose`, `--tampon-ciel`, `--tampon-ocre`) et son angle (−5° à +5°) sont **calculés par un hachage FNV-1a de la ville** (« SN:Dakar », `passport/stamp-style.js`, `stampStyle`, fonction pure) : jamais de `Math.random()`, une ville garde son tampon d'une visite à l'autre. **Un clic sur un tampon choisit la ville sur la carte** : un moment ne porte pas l'identifiant de son lieu, la vue le retrouve par le pays et le nom dans `GET /api/places`, puis navigue vers `/lieux` avec `state.placeId` (le renvoi de `/lieux/:id`, lu par `PlacesDesktop`) ; aucun `play()`. Une ville absente de la carte (renommée, ou sans radio en direct) donne un tampon sans bouton, avec la note « Plus sur la carte » ; deux lieux de même nom dans un pays : le premier gagne. Le tampon se redresse au survol et au focus clavier. **Sans compte**, rien de privé n'est demandé : l'application ne garde aucun historique d'écoute sans compte, donc le seul tampon possible est le moment en attente (ELS-26, `sessionStorage`, « En attente »), puis « Crée ton passeport pour les garder », vers la vue Connexion (`/inscription`). Pour ce tampon, le moment en attente note aussi, au toucher, le pays et l'heure sur place (`countryCode`, `localTime`, calculée par `localDateTimeAt` avec le fuseau de la station) : son dessin est stable dès le premier affichage, et il montre la date et l'heure en petit. Ces deux champs ne partent jamais à l'API, qui date elle-même le moment gardé.
- **Les tampons de la semaine sous la vue Écoute** (ELS-116, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md)) : sous la carte claire de `ListenView`, sur le fond encre, les mêmes tampons que la vue Passeport. **Une seule source** : le titre, la grille, le clic et le visiteur ont été sortis de `PassportView` dans `components/WeekStamps.jsx` (`MemberWeekStamps`, `VisitorWeekStamps`), alimentés par `passport/use-week-stamps.js` (`useStampPlaces` : la liste des lieux et le choix sur la carte ; `usePendingMoment` : le moment en attente, relu à chaque changement de « Garder ce moment ») ; les deux vues s'en servent. **Une seule clé de ville** : `cityKey` (« SN:Dakar », `passport/week-stamps.js`) sert aussi à la carte pour ses villes tamponnées ; l'ancienne `stampKey` (« KR|Séoul ») est retirée (le séparateur « : » est gardé : il fixe le dessin des tampons). **Une seule lecture des moments** : la logique de relecture d'ELS-98 sort de `map/use-stamped-places.js` vers `passport/use-member-moments.js` ; `MemberMomentsProvider` l'appelle une fois, posé dans `AtlasShell` juste sous `KeepMomentProvider` (dont il lit l'état ; `player/` ne dépend ainsi pas de `passport/`), autour de la carte et de la colonne, avec une valeur mémorisée (`useMemo`). La carte, la grille de la vue Écoute et la vue Passeport la lisent (`useMemberMoments` ; `useMemberMomentsData` pour la vue Passeport, qui garde ses états de chargement, d'erreur, de nouvel essai et de session expirée, et relit la liste une fois à son ouverture si elle est déjà là) : un tampon, comme l'ouverture de `/passeport`, déclenche une seule lecture de `GET /api/moments`. Le tiroir du téléphone (ELS-110) posera ce fournisseur au même niveau. **Moment tout juste tamponné** : `withJustKept` (fonction pure) place aussitôt sa ville en tête de la grille, avec l'heure sur place notée au toucher, sans attendre la relecture. Le membre voit « Cette semaine, N villes », le lien « Tout le passeport » (vers `/passeport`) et la grille ; pendant la première lecture « Chargement… », et en cas d'échec le message et « Réessayer ». Le visiteur voit le moment en attente s'il existe (dès le toucher de « Tamponner ce moment »), puis « Crée ton passeport pour les garder » (`/inscription`) ; sans moment en attente, seulement l'invitation (plus de lien « Tout le passeport » : il n'a pas de passeport). Un clic sur un tampon choisit la ville sur la carte (`/lieux` + `state.placeId`), sans `play()` et sans couper la radio en cours ; la colonne défile, et le mini-lecteur n'est pas montré dans la vue Écoute. Aucune route, table ni librairie nouvelle ; le téléphone ne change pas.
- **La vue Mes moments de la maquette Atlas** (ELS-104, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) §8) : sur ordinateur, `/moments` ouvre `MomentsView` (rendue par `MomentsPage` quand `useDesktop` répond oui ; le téléphone garde son écran jusqu'à ELS-113), sur le fond encre de la colonne (classe `passport-column__view--moments`) : « Retour au passeport », « Mes moments » (Big Shoulders Display 800, 40 px), « N tampons, du plus récent au plus ancien. Toi seul les vois. », puis une ligne par moment : un **tampon rond** portant le code du pays, dont la couleur, le trait et l'angle viennent de `stampStyle(cityKey(pays, ville))` (une ville a le même dessin partout), la radio, « ville, date et heure sur place » (`formatMomentShortTime`, la fonction de la vue Passeport), le titre tel quel ou « Titre non transmis » en italique, et une corbeille (bouton de 44 px, « Supprimer le moment de <radio> »). Seule la liste défile ; le mini-lecteur, frère de la vue dans la colonne, ne la recouvre jamais. **Une seule lecture** : la vue lit la liste partagée par `MemberMomentsProvider` (ELS-116) ; `hideMoment` et `showMoment` y retirent et remettent un moment, si bien que la carte (villes en pointillé), les tampons de la vue Écoute et la vue Passeport suivent sans relire l'API. **Clic sur une ligne** (un vrai `<button>`, « Réécouter <radio>, <ville>, <heure>, titre… ») : la ville est retrouvée par `findCityPlace` (pays + nom, sortie de `WeekStamps` : un moment ne garde pas l'identifiant de son lieu), choisie sur la carte, et la radio du moment (`stationId`) joue **pendant le clic** par `replayStation` (`map/use-choose-or-play.js`), qui ne lit que le cache ; si elle joue déjà, rien n'est relancé ; si le tableau de la ville n'est pas encore lu (il l'est au survol et au focus de la ligne), la ville est choisie sans son et la ligne dit « Choisis-le encore pour écouter. » ; si c'est la liste des lieux qui n'est pas encore lue, le moment est retenu et le tableau de sa ville est lu dès qu'elle arrive, pour que le clic suivant joue vraiment ; ville absente de la carte ou radio plus en direct : un message dans la ligne, jamais une autre radio à sa place. La colonne reste sur Mes moments. Pour cela, l'état du choix sur la carte (ville, thème, indices, cache `use-place-boards`, `useChooseOrPlay`) est sorti de `PlacesDesktop` dans `map/use-map-choice.js`, appelé **une seule fois** par `MapChoiceProvider`, posé dans `AtlasShell` autour de la carte et de la colonne ; après relecture, il est découpé en petits hooks par responsabilité (`use-theme-filter.js`, seul à lire le thème demandé par `/themes/:slug`, `use-city-boards.js`, `use-map-hint.js`, `use-requested-place.js` pour `/lieux/:id`), tous appelés par lui. Un thème choisi dont la liste n'est pas encore lue ne ramène pas le filtre à « Tout » au clic : la liste, à son arrivée, dit si la ville du moment en fait partie ; si sa lecture échoue, on cesse d'attendre, et le filtre reste. Les lignes sont mémorisées (`memo`, fonctions stables de `hooks/use-latest-callback.js`, le même crochet que la carte) : elles ne se redessinent pas à chaque changement du lecteur (son qui part, titre lu). **Corbeille** : la ligne disparaît, « Moment supprimé » et « Annuler » s'affichent 5 s dans une région `aria-live="polite"`, et `DELETE /api/moments/:id` (route existante) ne part qu'ensuite (`passport/use-moment-deletion.js`) : aucune route de restauration. Une suppression en attente part aussitôt si un autre moment est supprimé ou si la vue se ferme, et à la fermeture de l'onglet (`pagehide`) avec `fetch(..., { keepalive: true })` par `apiRequest` (mêmes en-têtes, même cookie). Si le `DELETE` échoue, la ligne revient avec un message. Les cinq vues ayant leur rendu Atlas, la liste `hasAtlasPage` de `passport-views.js` est retirée : seule la page introuvable reçoit encore de la colonne une page claire et « Retour à l'écoute ».
- **La vue Connexion de la maquette Atlas** (ELS-106, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md)) : sur ordinateur, il n'y a plus de page de connexion séparée. `/connexion` et `/inscription` affichent dans la colonne `SignInView` : « Fais tamponner ton passeport » (Big Shoulders Display 800), le texte d'invitation, puis **deux onglets, « Se connecter » et « Créer mon passeport »**, et le formulaire de l'onglet ouvert, posés sur le fond encre (classe `passport-column__view--login`). La vue Connexion fait partie des vues qui ont leur rendu Atlas (la liste `hasAtlasPage` a été retirée par ELS-104, `passport/passport-views.js`, comme Écoute et Compte) : la colonne ne lui ajoute ni page claire ni « Retour à l'écoute », et `SignInView` pose elle-même son lien « Retour à l'écoute », bleu ciel sur l'encre. `/compte` sans compte y mène aussi. Le contenu suit la maquette du téléphone (e-mail et mot de passe) : la connexion par lien e-mail de la maquette d'ordinateur est ELS-108, en attente. **Les onglets sont deux liens** (`aria-current="page"` sur l'onglet ouvert), et non le motif ARIA `tablist` : chaque onglet a son adresse, changer d'onglet est une navigation, que le clavier et le bouton retour du navigateur suivent déjà ; le focus revient sur l'onglet ouvert après le changement. **Retour à la vue de départ** : le bouton rond de l'en-tête, `/compte`, l'invitation des vues privées (`SignInRequired`, pour Mes moments), celle de la vue Passeport (« Crée ton passeport pour les garder », `PassportView`, ELS-103) et celle de « Tamponner ce moment » (`KeepMomentPanel`) passent la vue de départ dans l'état de navigation (`state.from`, invisible dans l'adresse), que les onglets transmettent ; après le succès, `passport/return-to.js` (`returnPathAfterSignIn`, fonction pure) y ramène, ou à la vue Écoute par défaut, jamais vers la connexion elle-même, même écrite autrement (`/Connexion`, `/connexion/`), ni vers une adresse qui contient un espace ou un caractère de contrôle, ni hors d'Elsewhere (`//site`, `https://…` refusés). Sur ordinateur, ces deux invitations tutoient et reprennent les mots de la vue (« Se connecter », « Crée ton passeport ») ; le téléphone garde les siens jusqu'au tiroir (ELS-113). **Écart temporaire à l'ADR-0026** (une vue écrite une seule fois) : `/connexion` et `/inscription` ont encore deux rendus, l'écran du téléphone (`PhoneLoginPage`, `PhoneRegisterPage`) et `SignInView` ; les formulaires sont déjà partagés, et ELS-113 supprimera l'écran du téléphone. **La logique ne change pas** : elle est sortie des écrans dans `components/LoginForm.jsx` et `components/RegisterForm.jsx`, partagés avec les écrans du téléphone (inchangés) : mêmes routes, même validation, mêmes messages par champ (400, 401, 409, 429), même consentement obligatoire (case marquée `aria-required`, le formulaire gardant `noValidate`), même moment en attente envoyé par `KeepMomentProvider` dès la connexion. **Le consentement** (ELS-18) : dans la colonne, la case porte l'étiquette courte du ticket, « J’accepte qu’Elsewhere conserve mes moments. », et un bouton « Ce qu’on garde » (`aria-expanded`, `aria-controls`) déplie juste dessous le texte complet de l'accord, `CONSENT_TEXT`, seule source du texte, inchangé. **Le texte complet reste à un clic, et il est lu par les lecteurs d'écran même replié** : la case lui est toujours reliée par `aria-describedby`. Le téléphone garde le texte complet comme étiquette. Les champs gardent `autocomplete` (`email`, `current-password`, `new-password`) pour le gestionnaire de mots de passe. La radio continue pendant toute la connexion (même élément audio, aucun nouveau `play()`), avec le mini-lecteur en bas de la colonne.
- **Le passeport fermé** (ELS-101, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) §9, maquette `docs/design/atlas/accueil.html`) : l'entrée de l'ordinateur. À l'ouverture par `/` (règle d'ELS-80 inchangée, décidée une fois par `Layout`, qui garde l'état « couverture ouverte »), l'adresse reste `/` jusqu'au premier son (un rechargement remontre la couverture), puis `/lieux` la remplace dans l'historique ; la carte est là et la colonne montre `ClosedPassport` à la place de l'en-tête, de la vue et du mini-lecteur (`PassportColumn` reçoit `cover`) : emblème décoratif, « ELSEWHERE » (seul `<h1>`), la phrase, le bouton « Écouter <Ville>, <HH h MM> » et « ou touche une ville sur la carte ». La ville suggérée vient de `map/suggest-city.js` (module pur : villes où il est entre 18 h 00 et 22 h 59, mélangées, au plus 5 tableaux lus un par un par le cache commun, la première avec une radio `givesTitles === true` ; sinon une ville avec une radio au hasard, une lecture de plus), lancé une fois par `map/use-suggested-city.js`. Elle est sélectionnée sur la carte sans son (`choosePlace` de `MapChoiceProvider`). Le bouton n'existe que si son tableau est dans le cache (`peekCity`) ; son clic appelle `replayMoment`, qui joue pendant le geste. `AtlasShell` ferme la couverture dès qu'une radio part (bouton, carte ou recherche) et met le focus sur le premier contrôle de la vue Écoute (le bouton lecture/pause, visible, et non le titre masqué). L'heure du bouton avance chaque minute. Aucune route ni table ne change.
- **Le tiroir du passeport sur téléphone** (ELS-110, [ADR-0030](adr/0030-tiroir-du-passeport-sur-telephone.md), maquettes `docs/design/atlas/telephone-*.html`) : sous 64rem, `Layout` affiche `PhoneShell` à la place de la barre d'onglets, du contenu et du mini-lecteur : **la page de l'adresse** (liste des lieux, tableau d'un lieu, thèmes, inchangés) et, par-dessus, **le tiroir du passeport** (`PassportDrawer`), collé en bas, à trois hauteurs : **replié** (104 px + `env(safe-area-inset-bottom)` : poignée, mini-lecteur avec pause, « ville, heure », radio et bouton tampon ; sans radio, « Choisis un lieu pour l’écouter. »), **mi-hauteur** (62 `dvh` : la vue Écoute) et **plein écran** (le haut à 64 px : Passeport, Mes moments, Compte, Connexion, avec une flèche retour et le mini-lecteur en bas). Les vues sont **les mêmes composants** que dans la colonne ; ce que les deux conteneurs partagent est écrit une fois : `passport/use-passport-view.js` (vue de l'adresse, annonce `aria-live`, focus après un changement de vue), `PassportAccountButton`, `PassportMiniPlayer` (qui accepte un bouton « ouvrir l'écoute » et le bouton tampon) et `PassportProviders` (`KeepMomentProvider`, `MemberMomentsProvider`, `MapChoiceProvider`, autour de la coquille de chaque taille). **La hauteur vient de l'adresse** (`passport/drawer-heights.js`, fonction pure) : `/passeport`, `/moments`, `/compte`, `/connexion`, `/inscription` → plein écran ; `/lieux`, `/lieux/:id`, `/themes…` → replié, ou mi-hauteur quand l'état de navigation le demande (`state.drawer`) ; `/lecteur` → `/lieux` à mi-hauteur. Changer de hauteur est une navigation : le **bouton retour du téléphone** ramène à la hauteur d'avant ; la flèche retour fait de même, ou mène à `/lieux` si la page a été ouverte directement (`history.state.idx`). Chaque geste a un **bouton** : la poignée est un `<button>` (`aria-expanded`, « Ouvrir l’écoute », « Replier le passeport », « Réduire le passeport »), toucher le mini-lecteur ouvre l'Écoute, le titre « Passeport » ouvre tout le passeport. Le **glissement** de la poignée est écrit avec les Pointer Events (`passport/use-drawer-drag.js` ; seuil : 48 px, ou 12 px à 0,4 px/ms), sans librairie. En plein écran, la page derrière devient **inerte** (`inert`, et elle perd son rôle de zone principale au profit de la vue du tiroir), le focus va à la vue, et la page revient telle quelle en redescendant (la coquille garde l'écran de la dernière adresse non plein écran, `useOutlet`). Moins d'animations si le téléphone le demande (`prefers-reduced-motion` : classe `drawer--still`). **Le son** : le tiroir ne possède aucun son ; `PlayerProvider` reste au-dessus, dans `Layout` : changer de hauteur ou de vue ne recrée jamais l'élément audio, `play()` part toujours dans le geste. La coquille lit la liste des lieux une fois et la passe à la liste de derrière par le contexte de l'emplacement d'écran (`useOutletContext`). **Retirés du téléphone** : `TabBar`, `MiniPlayer`, `PlayerPage`, `PassportPage`, `MomentsPage`, `LoginPage`, `RegisterPage`, la branche téléphone d'`AccountPage` (après la déconnexion, `/lieux` sur les deux tailles), `EmptyMoments`, `StationPlace`, les variantes vouvoyées des formulaires, de `SignInRequired` et de « Garder ce moment », et leurs styles (onglets, mini-lecteur, écran Lecteur pixel art). Les thèmes restent atteignables : « Écouter par thème » sur la liste des lieux, « ← Lieux » sur la liste des thèmes (en attendant ELS-112). `web/index.html` déclare `viewport-fit=cover`, pour que la zone sûre de l'iPhone soit connue.
- **La mise en page responsive** (ELS-79, remplacée sur ordinateur par la coquille Atlas d'ELS-97 ci-dessus ; ce qui suit décrit l'état avant ELS-97, [ADR-0016](adr/0016-version-ordinateur-navigation-unique-et-barre-de-lecture.md)) : mobile d'abord, avec un seul point de rupture, `@media (min-width: 64rem)` (1024 px, en rem pour suivre le zoom : à 200 %, un écran de 1280 px reçoit la version téléphone). Au-delà, **les mêmes composants changent de forme par le CSS seulement** : `TabBar` devient le menu latéral, avec le logo et le nom en tête (une seule navigation dans la page) ; `MiniPlayer` devient la barre de lecture fixe en bas, sur toute la largeur, avec en plus le lieu de la station et « Radio suivante » (cachés sur téléphone) ; elle se cache sur l'écran Lecteur, comme le mini-lecteur. Le contenu est limité à 76 rem, les textes à 40 rem, et les écrans prennent leur forme d'ordinateur grâce à des enveloppes sans effet sur téléphone : `places-layout` (remplacée sur ordinateur par la page de la carte d'ELS-80, ci-dessous), grilles de cartes du passeport et des moments, colonne de 30 rem des formulaires (`page-narrow`). Les deux colonnes du tableau du direct, de la page d'un thème (`split`) et du Lecteur (`player-layout`) ont été retirées par ELS-88 : ces écrans ne s'affichent plus sur ordinateur depuis ELS-86 et ELS-87 ; leurs enveloppes restent dans le JSX, sans style. `Layout` place le menu avant le contenu, précédé d'un lien d'évitement « Aller au contenu » (RGAA 12.7) ; le téléphone est resté identique au pixel près. La consigne de l'écran d'entrée suit le pointeur (`hooks/use-fine-pointer.js`, `matchMedia`) : « Cliquez sur l'antenne » à la souris, « Touchez l'antenne » au doigt.
- **La carte Atlas cliquable de l'ordinateur** (ELS-98, refonte Atlas, [ADR-0027](adr/0027-carte-atlas-cliquable-projection-regroupement-et-son-dans-le-clic.md) ; remplace la carte en pixels et les points d'ELS-80, ELS-70 et ELS-83 décrits plus bas) : `PlacesMap` remplit toute la hauteur libre de sa zone (`container-type: size`), centrée, à ses proportions (360 sur 138), jamais rognée. **Fond** : papier, terres en pointillé ; `web/src/assets/atlas/land-dots.svg`, sans couleur, écrit par `build-pixel-art.js` (un point par case de 1,5 degré, `LAND_DOTS_GRID`), sert de masque CSS (`mask`, `-webkit-mask`) sur la couleur du jeton `--pointille-carte`. **Une seule projection** : `map/world-map-grid.js` (équirectangulaire, 81° N à 57° S ; la maquette dit 80 à 58, on garde les bornes testées). **Villes** : un vrai `<button>` par ville, nommé « Séoul, Corée du Sud, 24 radios » (`map/map-text.js`), cercle bordé d'encre ; la ville choisie est un disque magenta, avec son étiquette « Séoul », « 17 h 24, 24 radios » (heure du fuseau de la ville) ; info-bulle au survol et au focus, fermée par Échap ; légende en bas à gauche. **Le son dans le clic** : `GET /api/places` ne donne pas les radios ; `map/use-place-boards.js` lit `GET /api/places/:id/stations` dès le focus d'une ville, ou quand la souris s'y arrête 120 ms (une fois par ville et par thème, gardé 5 minutes ; la recherche au-dessus de la carte, ELS-99, lit le même cache). Au clic ou à Entrée, si les radios sont là, la première joue dans le clic même, puis la colonne passe à la vue Écoute ; sinon la ville est choisie sans son, la colonne garde sa vue, l'étiquette dit « Choisis-la encore pour écouter. » (annoncé par une zone `role="status"` ; le même texte pour la souris, le clavier et la recherche, ELS-99), et le geste suivant joue : jamais de `play()` après une attente. Une ville sans radio en direct le dit (« Aucune radio en direct ici pour l'instant. »). Une ville qui joue déjà n'est pas relancée. **Clavier** : un seul arrêt de Tab dans la carte (tabindex itinérant), puis les flèches (`map/map-keyboard.js`, fonction pure : gauche et droite d'ouest en est, haut et bas vers la plus proche dans un cône de 45°), Début, Fin et une lettre, jamais avec Ctrl, Cmd ou Alt (raccourcis du navigateur) ; une aide `aria-describedby` le dit. **Regroupement** : `map/map-markers.js` (`clusterPlaces`, fonction pure) projette les villes en pixels à la taille mesurée par `ResizeObserver` (`hooks/use-element-size.js`) et réunit les deux groupes dont les centres sont les plus proches tant qu'ils sont à moins de 12 px : deux points sont toujours à 12 px au moins, sans chaîne géante. Le point groupé (« 4 villes : Bruxelles, … », pastille avec le nombre) ouvre une liste de vrais boutons, focus sur la première ville, Échap ferme et rend le focus, clic dehors ferme. **Villes tamponnées** (connecté seulement) : `map/use-stamped-places.js` lit `GET /api/moments` (route existante) et les marque par (code pays, nom du lieu), un moment n'ayant pas d'identifiant de lieu ; quand « Tamponner ce moment » passe à `kept`, il marque aussitôt la ville de `keptPlaceId` (ELS-100) puis relit les moments. Aucune route, table ni librairie nouvelle ; le téléphone ne change pas.
- **La page des lieux sur ordinateur** (ELS-80, [ADR-0017](adr/0017-carte-des-lieux-sur-ordinateur-et-entree-a-chaque-visite.md)) (sa carte en pixels et ses points sont remplacés par la carte Atlas d'ELS-98, ci-dessus ; ses menus, « Écouter » et « Surprends-moi », par la recherche et les thèmes d'ELS-99, ci-dessous) : `PlacesPage` demande au crochet `useDesktop` (la même requête `(min-width: 64rem)` que le CSS, par `hooks/use-media-query.js`) s'il est sur ordinateur, et affiche alors `PlacesDesktop` ; le téléphone garde exactement sa page (comparé pixel par pixel). La carte du monde prend toute la largeur ; avec environ 200 lieux (ELS-70, [ADR-0019](adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md)), `PlacesMap` y pose **un point-bouton par case de la grille** qui a des lieux (« Choisir Lagos, Nigeria », ou « … (et 1 autre lieu ici) »), au centre de la case, d'une case de large : deux points ne se chevauchent jamais (`map/map-markers.js`, `placeDots`, sur la grille partagée avec le script des dessins, `map/world-map-grid.js`). Le point du lieu choisi et celui du point survolé se remplissent et émettent des ondes animées, sans mât d'antenne depuis ELS-83 (elles laissent passer la souris vers les points voisins) ; la bulle (nom, heure locale de chaque lieu du point) s'ouvre au survol et se ferme avec Échap. Les points sont hors de l'ordre de tabulation : le menu « Lieu » est le chemin clavier (exception « équivalent » de WCAG 2.5.8). Sous la carte, « Lieux en direct » : deux `<select>`, « Lieu » (« Nigeria — Abuja », dans l'ordre de l'API : par pays en français) et « Radio » (les radios du lieu, lues sur `GET /api/places/:id/stations`, avec le titre seulement s'il est récent), « Écouter » (le seul, avec « Surprends-moi », à lancer le son : changer d'option ne le lance jamais), « Surprends-moi » (un tirage lu d'avance sur `GET /api/places/random` et renouvelé après chaque clic, pour que le son parte pendant le clic) et « Voir tout le direct de Lagos ». Un point choisit son premier lieu dans le menu et donne le focus au menu « Radio ».
- **La page Lieux, écran unique de l'ordinateur** (ELS-86, [ADR-0021](adr/0021-page-lieux-ecran-unique-sur-ordinateur.md), exception au gel ; le bandeau est remplacé par la vue Écoute de la colonne passeport depuis ELS-97) : sur ordinateur, `MiniPlayer` affiche `PlayerBar`, le **bandeau de lecture**, qui porte tout ce que montre l'écran Lecteur, avec les mêmes composants (drapeau, `StationPlace`, `NowPlayingTitle`, lecture et pause, « Radio suivante », l'état annoncé, `KeepMomentPanel` et `PlayerProblems`) ; ce qui ne tient pas dans ses 88 px (problèmes du flux, invitation à créer un compte, erreur) s'ouvre en bulle au-dessus de lui, avec « Fermer » pour la suite de « Garder ce moment ». Il n'y a plus de lien vers `/lecteur` ni vers `/lieux/:id` : `PlaceBoardRoute` et `PlayerRoute` (`pages/desktop-redirects.jsx`) ramènent ces adresses à `/lieux` (le lieu voyage dans l'état de navigation), et suivent la largeur. Le menu « Thème » restreignait les menus « Lieu » et « Radio » et le tirage de « Surprends-moi » par le paramètre `?theme=` de l'API ; depuis ELS-99, ce sont les puces de thèmes, et la carte ne garde que les villes du thème (ci-dessous). Le téléphone ne change pas.
- **Plus de page Thèmes sur ordinateur** (ELS-87, complément d'ELS-86, [ADR-0021](adr/0021-page-lieux-ecran-unique-sur-ordinateur.md) section 5) : `TabBar` retire l'onglet Thèmes quand `useDesktop` répond oui ; `ThemesRoute` et `ThemeRoute` (`pages/desktop-redirects.jsx`) ramènent `/themes` et `/themes/:slug` à `/lieux`, le slug voyageant dans l'état de navigation et n'étant appliqué au filtre que s'il est dans la liste des thèmes. Un moment gardé avec un thème choisi enregistre ce thème : la liste d'entrée d'un lieu porte le thème du filtre au lancement (`placeEntry(place, stations, themeSlug)`), que `useKeepMoment` envoie dans `themeSlug`, le même chemin que depuis la page d'un thème. Le téléphone ne change pas.
- **La recherche d'un lieu sur téléphone** (ELS-92, story A1 d'Aminata, exception au gel) : en haut de la liste des lieux, un champ « Chercher un lieu » (étiquette visible, `type="search"`, dans un repère `role="search"`) filtre la liste **dans le navigateur**, à chaque lettre, sur la liste déjà reçue de `GET /api/places` : aucune nouvelle route, aucune nouvelle demande à l'API. La comparaison est une fonction pure, `places/match-place.js` : chaque mot tapé doit se trouver dans le nom du lieu ou dans celui du pays en français, sans tenir compte des accents (`normalize('NFD')` puis retrait des diacritiques), des majuscules, des espaces en trop ni du type d'apostrophe (« Côte d’Ivoire »). L'ordre de l'API est gardé. Le nombre de résultats est annoncé par une zone `role="status"` / `aria-live="polite"` présente dès l'affichage (RGAA 7.5) ; une croix « Effacer la recherche » vide le champ, et quand rien ne correspond, le message « Aucun lieu ne correspond à « … » » s'accompagne d'un bouton « Voir tous les lieux » ; les deux rendent le focus au champ. Sur ordinateur, la recherche au-dessus de la carte (ELS-99, ci-dessous) reprend la même comparaison, étendue aux radios.
- **La recherche et les thèmes au-dessus de la carte de l'ordinateur** (ELS-99, refonte Atlas, [ADR-0026](adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md) §7) : une ligne au-dessus de la carte, dans `PlacesDesktop`, remplace les trois menus, « Écouter » et « Surprends-moi » : « Elsewhere », puis **`PlaceSearch`** (« Aller à une ville ou une radio »), puis **`ThemeChips`** (« Tout » et les onze thèmes, des `<button aria-pressed>` de 44 px ; depuis ELS-107, elles passent sous le champ, à la ligne, quand elles ne tiennent pas à côté, au lieu de défiler). La recherche suit le **motif combobox d'ARIA 1.2** (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant` sur une liste `role="listbox"` d'options ; flèches, Entrée, Échap ; nombre de suggestions annoncé une fois la frappe arrêtée) et **réutilise `places/match-place.js`** (ELS-92), étendu aux radios (`filterStations`, `buildSuggestions`) : dès 2 lettres, au plus 5 villes (nom ou pays) puis au plus 5 radios. **Aucune nouvelle route** : les radios viennent des tableaux du direct déjà lus, dans le cache de la carte (`map/use-place-boards.js`) — villes survolées ou choisies, et les 3 premières villes trouvées, lues d'avance 150 ms après la dernière lettre. Une radio se trouve donc par son nom seulement si sa ville a déjà été lue (limite écrite dans le PRD, écart n° 16). Choisir une ville prend le chemin du clic sur la carte (`chooseFromMap`) ; choisir une radio la lance pendant le clic ou l'Entrée, depuis le cache, **sans appel réseau avant `play()`**. Un thème ne garde **sur la carte et dans la recherche** que les villes qui en ont une radio (`GET /api/places?theme=`, regroupement recalculé), reste actif quand on change de ville, et part avec la radio lancée (thème d'un moment gardé, ELS-87) ; un thème sans radio le dit au milieu de la carte (« Aucune radio de ce thème en ce moment. », `message` de `PlacesMap`). `/lieux/:id` et `/themes/:slug` marchent toujours (`desktop-redirects.jsx`). Retirés : les menus, « Écouter », « Surprends-moi », le dé (`dice.svg`, `PixelDice`) et leur CSS.
- **Le consentement** est vérifié deux fois : l'écran bloque l'envoi tant que la case n'est pas cochée, et l'API exige `consent: true` et enregistre la date, prise sur le serveur. Son texte dit seulement ce qui est gardé (l'e-mail, la date de l'accord, puis les moments et les listes) ; il parlera de l'export et de la suppression quand ELS-40 les aura codés.

```text
web/src/
├── main.jsx                  point d'entrée : routeur, état de connexion, App
├── App.jsx                   la carte des écrans (adresse → écran)
├── atlas-tokens.css          jetons de design de la refonte Atlas : 13 couleurs (dont le magenta foncé du tampon, ELS-100), 2 polices auto-hébergées (ELS-96)
├── atlas-tokens.test.js      noms, valeurs, polices chargées une fois, contrastes, focus commun (ELS-96)
├── index.css                 styles communs : variables (couleurs, rayons, ombres, lueurs) du prototype pixel art (ELS-78) ; bloc « Version ordinateur » au-delà de 64rem (ELS-79)
├── assets/atlas/             land-dots.svg : terres en pointillé de la carte Atlas, sans couleur, masque CSS (fait par web/scripts/build-pixel-art.js, ELS-98)
├── assets/fonts/             Big Shoulders Display et Libre Franklin en woff2 (latin, latin-ext) et leurs licences OFL (ELS-96)
├── assets/pixel/             illustrations versionnées (ELS-78) : world-map.svg, antenna.svg et wave-logo.svg (map-antenna.svg retiré par ELS-83, dice.svg par ELS-99), flags/co|gh|ng|pt|sn|tr.svg (faits par web/scripts/build-pixel-art.js, recopiés dans web/public/flags/ par build-pixel-flags.js, ELS-85) et antenna-island.webp (recadrée du prototype)
├── api/
│   ├── api-client.js         le seul appel à fetch : /api, JSON, cookie, ApiError ; keepalive pour une demande qui survit à la fermeture de l'onglet (ELS-104)
│   ├── api-client.test.js
│   ├── auth-api.js           inscription, connexion, déconnexion, qui est connecté
│   ├── auth-api.test.js
│   ├── places-api.js         lieux et tableau du direct (ELS-23)
│   ├── places-api.test.js
│   ├── themes-api.js         liste des thèmes et stations d'un thème (ELS-24)
│   ├── passport-api.js       passeport et moments d'un pays (ELS-20)
│   ├── stations-api.js       titre en cours d'une station, route du contrat d'ELS-71 (ELS-25)
│   ├── stations-api.test.js
│   ├── moments-api.js        garder un moment (ELS-26), tous les moments, supprimer un moment (ELS-20), avec keepalive à la fermeture de l'onglet (ELS-104)
│   └── moments-api.test.js
├── auth/
│   ├── auth-context.js       le contexte et le crochet useAuth()
│   ├── AuthProvider.jsx      demande /api/auth/me au chargement, garde le membre ; distingue 401 et panne (loadError, retryLoad, ELS-69)
│   ├── AuthProvider.test.jsx une réponse tardive de /me n'efface pas un membre qui vient d'entrer
│   └── session-load-error.test.jsx   serveur injoignable au chargement : message selon le statut, « Réessayer », pas de renvoi vers la connexion (écran ni onglet) ; 401 = visiteur (ELS-69)
├── components/
│   ├── Layout.jsx            mise en page commune sous un seul PlayerProvider : sur téléphone, PhoneShell (ELS-110) ; avant, lien d'évitement, barre d'onglets, écran, mini-lecteur ; sur ordinateur, lien d'évitement et AtlasShell (ELS-97)
│   ├── Layout.test.jsx       téléphone : bouton rond selon qui est connecté, page introuvable, plus d'onglets, la page puis le tiroir, lien d'évitement (ELS-79, ELS-110)
│   ├── PhoneShell.jsx        coquille du téléphone : la page de l'adresse (figée et inerte sous le plein écran) et le tiroir, sous PassportProviders ; lit la liste des lieux une fois (ELS-110)
│   ├── PassportDrawer.jsx    tiroir du passeport : poignée (bouton et glissement), trois hauteurs, en-tête, vue Écoute ou vue de l'adresse, mini-lecteur et bouton tampon, focus (ELS-110)
│   ├── PassportDrawer.test.jsx   adresses → hauteurs, poignée, bouton retour, flèche retour, inert, focus, glissement, mouvement réduit, mini-lecteur, tampon, son jamais coupé (ELS-110)
│   ├── PhonePlayer.test.jsx  le lecteur sur téléphone, par la vue Écoute du tiroir : radio suivante, panne, son bloqué, pause qui garde la source, Media Session (ancien PlayerPage.test, ELS-110)
│   ├── PassportProviders.jsx « Garder ce moment », moments du membre et choix sur la carte, posés une fois autour de chaque coquille (ELS-110)
│   ├── PassportAccountButton.jsx  bouton rond de l'en-tête du passeport, partagé par la colonne et le tiroir (ELS-105, sorti par ELS-110)
│   ├── AtlasShell.jsx        coquille de l'ordinateur : la carte (PlacesDesktop, montée une fois) à gauche, la colonne passeport à droite (ELS-97), sous un seul KeepMomentProvider (ELS-98), un seul MemberMomentsProvider (ELS-116) et un seul MapChoiceProvider (ELS-104)
│   ├── AtlasShell.test.jsx   adresses → vues, en-tête, un seul <h1>, adresse inconnue, son qui continue en changeant de vue et de largeur, retour du navigateur, un seul bouton lecture (ELS-97)
│   ├── PassportColumn.jsx    colonne passeport : en-tête (titre, bouton rond, anneau rose sur le Compte, ELS-105), vue de l'adresse (Outlet), mini-lecteur hors Écoute (ELS-97 ; KeepMomentProvider monté dans AtlasShell depuis ELS-98)
│   ├── ClosedPassport.jsx    passeport fermé, l'entrée de l'ordinateur : emblème, ELSEWHERE, « Écouter <Ville>, <heure> » joue pendant le clic, « ou touche une ville sur la carte » (ELS-101)
│   ├── ClosedPassport.test.jsx   couverture à « / », ville suggérée sélectionnée, un seul clic, carte, erreur de l'API, adresses directes sans couverture (ELS-101)
│   ├── PassportMiniPlayer.jsx  mini-lecteur du passeport : lecture/pause, « ville, heure locale », radio (ELS-97, ELS-100) ; dans le tiroir, la ligne ouvre l'Écoute et peut porter le bouton tampon (ELS-110)
│   ├── PlayToggle.jsx        bouton lecture/pause de la radio en cours, partagé par la vue Écoute et les deux mini-lecteurs (ELS-100)
│   ├── ListenView.jsx        vue Écoute de la colonne : carte claire de la maquette Atlas, « Ailleurs », « Tamponner ce moment » (ELS-97, ELS-100) ; dessous, les tampons de la semaine (ELS-116)
│   ├── MomentsView.jsx       vue Mes moments de la colonne : tampons ronds, une ligne relance sa radio dans le clic, corbeille et « Annuler » 5 s (ELS-104)
│   ├── MomentsView.test.jsx  liste, une seule lecture, vide, visiteur, relance (cache, second clic, déjà en cours, hors carte, plus en direct, thème), suppression (5 s, Annuler, autre suppression, fermeture, pagehide keepalive, échec, focus, carte) (ELS-104)
│   ├── PassportView.jsx      vue Passeport de la colonne : tampons des 7 derniers jours, tout le passeport, compteurs ; visiteur : moment en attente (ELS-103)
│   ├── WeekStamps.jsx        tampons de la semaine, partagés par la vue Passeport et la vue Écoute : titre, grille, clic → ville sur la carte, visiteur (ELS-103, sortis par ELS-116)
│   ├── PassportView.test.jsx tampons de la semaine, dessin stable, tout le passeport, compteurs, clic → ville choisie sans son, erreur, visiteur, téléphone inchangé (ELS-103)
│   ├── Stamp.jsx             un tampon : ville, date courte, drapeau, dessin tiré de sa clé ; bouton s'il a une action (ELS-103 ; son dessin, stampStyle, sert aussi aux tampons ronds de Mes moments, ELS-104)
│   ├── Stamp.test.jsx
│   ├── AccountView.jsx       vue Compte de la colonne : page d'identité du passeport, nombre de tampons lu dans /api/moments (ELS-105)
│   ├── ListenView.test.jsx   vue Écoute complète, « Tamponner ce moment » membre et visiteur, « Moment tamponné », keptPlaceId, « Ailleurs » (tirage d'avance, rien en direct, erreur), heure qui avance, panne, son bloqué, renvois (ELS-86, ELS-97, ELS-100) ; tampons de la semaine : mêmes que la vue Passeport, clic sans son, moment tamponné aussitôt, erreur, visiteur (ELS-116)
│   ├── StationRow.jsx        ligne de station : nom, titre ou « Titre non transmis par la radio », lieu s'il est fourni, bouton de lecture
│   ├── StationRow.test.jsx
│   ├── PlayStationButton.jsx bouton « Écouter … » : lance la station avec la liste d'entrée (ELS-25)
│   ├── PlayerProblems.jsx    flux en panne et son bloqué, montrés par la vue Écoute (ELS-86, ELS-97)
│   ├── NowPlayingTitle.jsx   titre en cours et son âge, ou « Titre non transmis par la radio »
│   ├── KeepMomentPanel.jsx   « Tamponner ce moment », confirmation, passeport proposé (ELS-26, ELS-100)
│   ├── KeepMomentPanel.test.jsx  dont le parcours sans compte → inscription → moment gardé
│   ├── PendingMomentNote.jsx rappel du moment en attente dans la vue Connexion (tutoyé, ELS-106)
│   ├── SignInView.jsx        vue Connexion de la colonne : « Fais tamponner ton passeport », onglets en liens, retour à la vue de départ (ELS-106)
│   ├── SignInView.test.jsx   onglets et adresses, consentement et « Ce qu’on garde », erreurs par champ, retour à la vue de départ, radio qui continue, moment rattaché (ELS-106)
│   ├── LoginForm.jsx         formulaire de connexion de la vue Connexion (ELS-106 ; une seule version, tutoyée, depuis ELS-110)
│   ├── RegisterForm.jsx      formulaire d'inscription et consentement (CONSENT_TEXT, « Ce qu’on garde ») de la vue Connexion (ELS-18, ELS-106, ELS-110)
│   ├── LoadError.jsx         erreur de chargement et bouton « Réessayer »
│   ├── LoadingStatus.jsx     « Chargement… » de la liste des lieux du téléphone, puis le réveil du serveur après 3 s (ELS-119)
│   ├── BackLink.jsx          « ← Retour »
│   ├── TextField.jsx         champ accessible : étiquette, aide, erreur
│   ├── FormAlert.jsx         erreur en tête de formulaire (role="alert")
│   ├── Icon.jsx              icônes SVG décoratives (corbeille de Mes moments, ELS-104)
│   ├── PixelArt.jsx          illustrations en pixel art, décoratives : carte du monde, antenne, logo, drapeau d'un pays (/flags/<code>.svg, ELS-85) ou antenne de repli (ELS-78)
│   ├── PixelArt.test.jsx     un code connu donne /flags/<code>.svg, chargé à la demande ; un code inconnu, mal formé ou absent donne l'antenne
│   ├── flag-codes.js         FICHIER PRODUIT : les 249 codes pays qui ont un drapeau (web/scripts/build-pixel-flags.js, ELS-85)
│   ├── flag-codes.test.js    chaque pays des lieux a son drapeau ; chaque code a son fichier, et la licence est à côté
│   ├── PlacesMap.jsx         carte Atlas de l'ordinateur (ELS-98) : fond en pointillé, une ville par bouton, étiquette de la ville choisie, info-bulle avec drapeau (ELS-85), tabindex itinérant et flèches, points groupés et leur liste, villes tamponnées, légende, message d'une carte sans ville (thème vide, ELS-99)
│   ├── PlaceSearch.jsx       recherche au-dessus de la carte de l'ordinateur (ELS-99) : combobox ARIA ville ou radio, suggestions de match-place.js, radios du cache de la carte lues d'avance pendant la frappe, choix pendant le geste
│   ├── ThemeChips.jsx        puces de thèmes au-dessus de la carte (ELS-99) : « Tout » et les thèmes, boutons à bascule (aria-pressed)
│   ├── MembersOnly.jsx       garde des écrans privés : rien sans compte ni après un 401 (ELS-20)
│   ├── SessionLoadError.jsx  « Serveur injoignable » et « Réessayer » quand /me n'a pas répondu, sur LoadError (ELS-69)
│   ├── SignInRequired.jsx    message « connecte-toi », liens connexion et inscription avec la vue de départ (ELS-20 ; tutoyé, ELS-106 ; une seule version depuis ELS-110)
│   └── MomentRow.jsx         ligne de moment d'un pays du passeport, suppression confirmée (ELS-20)
├── forms/
│   ├── form-errors.js        place une erreur de l'API sous son champ ou en tête ; focus sur le premier fautif ; phrases tutoyées de la vue Connexion (FAMILIAR_FORM, ELS-106)
│   ├── form-errors.test.js   chaque phrase de FAMILIAR_FORM réellement produite, et tutoyée (ELS-106)
│   └── use-form-errors.js    état des erreurs d'un formulaire : vider, afficher, retirer celle d'un champ modifié
├── pages/
│   ├── EntryPage.jsx         écran d'entrée du prototype (téléphone) et EntryRoute, l'élément de « / » (ELS-78) ; « Cliquez sur l'antenne » à la souris (ELS-79) ; sur ordinateur, renvoi vers /lieux avec le passeport fermé (ELS-101)
│   ├── EntryPage.test.jsx    une fois par séance sur téléphone, seulement par « / », bouton au clavier, aucun son ; sur ordinateur, plus d'antenne (ELS-101)
│   ├── entry-session.js      règle d'affichage de l'écran d'entrée (sessionStorage ; ordinateur à chaque fois, ELS-80)
│   ├── PlacesPage.jsx        lieux en direct, heure locale (ELS-23) ; sur téléphone, recherche d'un lieu (ELS-92), « Écouter par thème » et liste lue par PhoneShell (ELS-110) ; sur ordinateur, la vue Écoute (ELS-97)
│   ├── PlacesPage.test.jsx
│   ├── PlacesDesktop.jsx     carte des lieux sur ordinateur, à gauche de la coquille (ELS-97) : carte (clic sur une ville = écoute, ELS-98), et au-dessus, la recherche et les puces de thèmes qui filtrent la carte (ELS-99) ; affiche l'état du choix lu dans MapChoiceProvider (ELS-104)
│   ├── desktop-redirects.jsx sur ordinateur, /lieux/:id, /lecteur (ELS-86), /themes et /themes/:slug (ELS-87) ramènent à /lieux ; sur téléphone, leur écran, sauf /lecteur → /lieux à mi-hauteur (ELS-110)
│   ├── desktop-themes.test.jsx  ordinateur sans onglet Thèmes, renvois de /themes et /themes/:slug, thème du filtre gardé avec le moment (ELS-87)
│   ├── PlacesDesktop.test.jsx  villes, bulle, clic et clavier de la carte, 200 lieux, son seulement dans un geste ; recherche (combobox, flèches, Entrée, Échap, radios lues d'avance, annonce) et puces de thèmes (filtre de la carte, thème vide, thème gardé d'une ville à l'autre) (ELS-99) ; téléphone inchangé
│   ├── PlaceBoardPage.jsx    tableau du direct d'un lieu (ELS-23)
│   ├── PlaceBoardPage.test.jsx
│   ├── connexion-telephone.test.jsx   la vue Connexion dans le tiroir : envoi, 401, 429, 400, membre déjà connecté (ex-LoginPage.test, ELS-110)
│   ├── inscription-telephone.test.jsx la vue Connexion, onglet « Créer mon passeport », dans le tiroir : consentement, erreurs par champ (ex-RegisterPage.test, ELS-110)
│   ├── AccountPage.jsx       /compte : qui peut le voir, la déconnexion, puis AccountView (ELS-105) ; après la déconnexion, /lieux sur les deux tailles (ELS-110)
│   ├── ThemesPage.jsx        liste des thèmes et nombre de radios (ELS-24) ; « ← Lieux » depuis qu'il n'y a plus d'onglets (ELS-110)
│   ├── ThemesPage.test.jsx
│   ├── ThemePage.jsx         radios d'un thème ; thème vide, voisin, inconnu (ELS-24)
│   ├── ThemePage.test.jsx    dont le thème vide et son voisin, preuve du ticket
│   ├── theme-text.js         textes des thèmes : « 3 radios », « d'afrobeats », « à Accra et à Lagos »
│   ├── theme-text.test.js
│   ├── PassportCountryPage.jsx   moments d'un pays, suppression confirmée (ELS-20), dans sa page claire sur ordinateur (ELS-103)
│   ├── PassportCountryPage.test.jsx
│   ├── passport-text.js      textes du passeport : « 3 moments », « Cette semaine, 6 villes », « 42 pays traversés », « 12 moments gardés » (ELS-103)
│   ├── passport-text.test.js
│   ├── place-text.js         nom d'un lieu « Accra, Ghana », commun à la ligne de station, au lecteur et à Media Session
│   ├── place-text.test.js
│   └── NotFoundPage.jsx
├── player/                   le lecteur (ELS-25, ELS-65, ELS-26, ADR-0011)
│   ├── player-context.js     le contexte et le crochet usePlayer()
│   ├── PlayerProvider.jsx    état du lecteur, seul élément <audio>, panne, Media Session
│   ├── entry-list.js         liste d'entrée d'un lieu ou d'un thème, radio suivante
│   ├── use-now-playing.js    titre en cours : pendant la lecture, toutes les 30 s
│   ├── media-session.js      la radio sur l'écran verrouillé, ses boutons
│   ├── title-age.js          « Titre relevé il y a 2 minutes »
│   ├── pending-moment.js     moment en attente dans sessionStorage ; avec le pays et l'heure sur place au toucher, pour le tampon du visiteur (ELS-103)
│   ├── KeepMomentProvider.jsx  appelle useKeepMoment une seule fois et le partage aux vues du passeport, à la carte et au bouton tampon du tiroir (ELS-97, ELS-98, ELS-110)
│   ├── keep-moment-context.js  le contexte de « Garder ce moment » et useSharedKeepMoment() (ELS-97)
│   ├── keep-moment-wording.js  les mots de l'action : « Tamponner ce moment » (vue Écoute, ELS-100 ; « Garder ce moment » du téléphone retiré par ELS-110), et de l'invitation à créer son passeport, tutoyée (ELS-106)
│   ├── use-random-draw.js    tirage au hasard lu d'avance, pour « Ailleurs » : play() dans le clic (ELS-100)
│   ├── use-keep-moment.js    garder un moment, ou l'envoyer après l'inscription ; thème du filtre de la page Lieux (ELS-87)
│   └── *.test.js             tests à côté de player-context, entry-list, use-now-playing, media-session, title-age et pending-moment ; PlayerProvider et use-keep-moment sont testés par les écrans (PlayerPage.test.jsx, KeepMomentPanel.test.jsx)
├── hooks/
│   ├── use-api-data.js       crochet : chargement, erreur avec nouvel essai, données ; réponse en retard ignorée
│   ├── use-api-data.test.js
│   ├── use-loading-message.js   « Chargement… », puis « Le serveur se réveille… » après 3 s ; texte et délai écrits une fois pour le téléphone et la carte de l'ordinateur (ELS-119)
│   ├── use-loading-message.test.js   fausses horloges (vi.useFakeTimers)
│   ├── use-live-titles.js    titres demandés une fois à l'ouverture d'un écran, stations « oui » sans titre, 4 à la fois, 60 au plus (ELS-90)
│   ├── use-live-titles.test.js
│   ├── use-member-data.js    useApiData des écrans privés : un 401 part à MembersOnly (ELS-20)
│   ├── use-session-expired.js   signal « session expirée » fourni par MembersOnly (ELS-20)
│   ├── use-removable-moments.js moments retirés de la liste après suppression (ELS-20)
│   ├── use-media-query.js    une requête CSS posée au navigateur (matchMedia), suivie dans le temps (ELS-80)
│   ├── use-desktop.js        version ordinateur ? (64rem, comme le CSS) : page des lieux, écran d'entrée (ELS-80)
│   ├── use-fine-pointer.js   souris ou doigt ? (matchMedia) : la consigne de l'écran d'entrée (ELS-79)
│   ├── use-element-size.js   taille d'un élément suivie par ResizeObserver : regroupement des villes de la carte (ELS-98)
│   ├── use-latest-callback.js   une fonction stable qui appelle la dernière version (useLayoutEffect) : points de la carte et lignes de Mes moments en memo (ELS-104, après relecture)
│   └── use-latest-callback.test.js
├── map/                      la carte des lieux (ELS-80, ADR-0017 ; carte Atlas, ELS-98, ADR-0027)
│   ├── world-map-grid.js     grilles (pixels 3°, pointillé 1,5°) et projection de la carte, partagées avec web/scripts/build-pixel-art.js
│   ├── world-map-grid.test.js  chaque lieu de départ dans son pays, sur une case de terre des deux fonds
│   ├── map-markers.js        clusterPlaces : villes projetées en pixels, regroupées par les centres à moins de 12 px (ELS-98)
│   ├── map-markers.test.js
│   ├── map-keyboard.js       nextPointIndex : flèches, Début, Fin, lettres dans la carte (ELS-98)
│   ├── map-keyboard.test.js
│   ├── map-text.js           nom accessible d'une ville et d'un groupe, étiquette « 17 h 24, 24 radios » (ELS-98) ; indices d'une ligne de Mes moments (ELS-104)
│   ├── map-text.test.js
│   ├── use-place-boards.js   radios d'une ville lues d'avance (survol, focus), gardées 5 minutes, pour jouer dans le clic (ELS-98)
│   ├── use-choose-or-play.js choisir une ville ou lancer une radio dans le geste, depuis la carte, la recherche (ELS-98, ELS-99) et Mes moments (replayStation, ELS-104)
│   ├── use-map-choice.js     l'état du choix sur la carte (ville, thème, indices, cache, useChooseOrPlay), sorti de PlacesDesktop ; replayMoment pour Mes moments (ELS-104) ; assemble les trois hooks suivants
│   ├── use-theme-filter.js   le filtre par thème : thème choisi, listes des thèmes et de leurs lieux, thème demandé par /themes/:slug (ELS-104, après relecture)
│   ├── use-city-boards.js    le cache use-place-boards lié au thème du filtre, et sans thème pour la radio d'un moment (ELS-104, après relecture)
│   ├── use-map-hint.js       l'indice de la carte pour la ville choisie (ELS-104, après relecture)
│   ├── use-requested-place.js   la ville demandée par une adresse /lieux/:id, lue une fois par navigation (ELS-104, après relecture)
│   ├── suggest-city.js       la ville suggérée par le passeport fermé : soir (18 h–22 h 59), radio à titres, 5 lectures au plus, sinon une ville au hasard (ELS-101)
│   ├── suggest-city.test.js  heures du soir, mélange, radio préférée, lectures une par une et limite de 5, ville de secours
│   ├── use-suggested-city.js lance une fois la recherche de la ville suggérée, par le cache commun (ELS-101)
│   ├── MapChoiceProvider.jsx l'appelle une seule fois, posé par PassportProviders autour de chaque coquille (ELS-104, ELS-110)
│   ├── use-place-boards.test.js
│   ├── use-stamped-places.js villes tamponnées du membre, clés cityKey, lues dans les moments partagés (useMemberMoments) ; ville de keptPlaceId aussitôt (ELS-98, ELS-116)
│   └── use-stamped-places.test.jsx
├── passport/
│   ├── passport-views.js     quelle vue du passeport (Écoute, Passeport, Mes moments, Compte, Connexion) pour quelle adresse : fonction pure, pour la colonne et le tiroir (ELS-97, ELS-110) ; hasAtlasPage retirée par ELS-104 (toutes les vues ont leur rendu Atlas)
│   ├── drawer-heights.js     la règle du tiroir du téléphone : quelle hauteur pour quelle vue et quel état de navigation, et où mène un glissement (fonction pure, ELS-110)
│   ├── drawer-heights.test.js
│   ├── use-drawer-drag.js    le glissement de la poignée du tiroir, avec les Pointer Events (ELS-110)
│   ├── use-passport-view.js  ce que partagent la colonne et le tiroir : vue de l'adresse, annonce de la vue, focus après un changement de vue (ELS-107, sortis par ELS-110)
│   ├── passport-views.test.js
│   ├── use-member-moments.js moments du membre (GET /api/moments) relus après chaque tampon, lus une fois et partagés par contexte (ELS-98, sortis par ELS-116) ; hideMoment et showMoment (ELS-104)
│   ├── use-moment-deletion.js  suppression d'un moment retardée de 5 s, « Annuler », envoi aussitôt à la fermeture de la vue, keepalive à pagehide (ELS-104)
│   ├── MemberMomentsProvider.jsx  appelle cette lecture une seule fois, posé par PassportProviders sous KeepMomentProvider (ELS-110), pour la carte, la vue Écoute, la vue Passeport (ELS-116) et la vue Mes moments (ELS-104)
│   ├── use-week-stamps.js    useStampPlaces (lieux, choix sur la carte) et usePendingMoment (moment en attente du visiteur), pour WeekStamps (ELS-116)
│   ├── stamp-style.js        dessin d'un tampon (forme, trait, couleur, angle) tiré d'un hachage stable de sa clé (ELS-103)
│   ├── stamp-style.test.js
│   ├── week-stamps.js        « Cette semaine » : les villes des moments des 7 derniers jours, un tampon chacune (ELS-103) ; cityKey, la seule clé de ville, et withJustKept, le moment tout juste tamponné en tête (ELS-116)
│   └── week-stamps.test.js
│   ├── week-stamps.js        « Cette semaine » : les villes des moments des 7 derniers jours, un tampon chacune (ELS-103)
│   ├── week-stamps.test.js
│   ├── return-to.js          où revenir après la connexion : la vue de départ, l'Écoute par défaut, jamais hors d'Elsewhere (ELS-106)
│   └── return-to.test.js
├── places/
│   ├── match-place.js        recherche d'un lieu : nom du lieu ou du pays, sans accents, majuscules ni espaces en trop (ELS-92) ; étendue aux radios et aux suggestions de l'ordinateur (ELS-99)
│   └── match-place.test.js
├── text/
│   ├── elision.js            « de Lagos », « d’Abuja » devant un nom de lieu (ELS-70)
│   └── elision.test.js
├── time/
│   ├── local-time.js         heure d'un fuseau IANA, « 21 h 58 », et date et heure sur place sans fuseau pour le moment en attente (localDateTimeAt, ELS-103)
│   ├── local-time.test.js
│   ├── place-summary.js      « 21 h 58 · 7 radios en direct », commun aux deux écrans
│   ├── place-summary.test.js
│   ├── use-current-minute.js crochet : l'instant présent, renouvelé chaque minute
│   ├── use-current-minute.test.js
│   ├── moment-time.js        heure et jour sur place d'un moment, « 28 novembre 2026 à 21 h 30 », sans fuseau (ELS-20) ; en court pour un tampon, « 30 nov., 22 h 05 » (ELS-103)
│   ├── moment-time.test.js
│   ├── long-date.js          la seule date longue, « 28 novembre 2026 » (compte, moments)
│   └── long-date.test.js
├── test-setup.js             préparation de Vitest (jsdom, nettoyage)
└── test-utils.jsx            outils des tests : fausse API (réponses lentes comprises), application en mémoire, matchMedia simulé (stubMedia, ELS-80)
```

Hors de `web/src/`, les dessins et leurs scripts (ELS-78, ELS-85) :

```text
web/
├── public/flags/             249 drapeaux en pixels <code>.svg et LICENSE (flag-icons, MIT), servis tels quels à /flags/ (ELS-85, ADR-0020)
└── scripts/
    ├── build-pixel-art.js        carte du monde, terres en pointillé de la carte Atlas (ELS-98), antennes, logo, dé et six drapeaux dessinés à la main (ELS-78), lancé à la main
    ├── build-pixel-flags.js      drapeaux de tous les pays tirés de flag-icons, liste des codes, licence (ELS-85), lancé à la main
    └── build-pixel-flags.test.js sur un petit extrait : 18 × 12, une couleur par pixel, petit emblème gardé, coins transparents, six dessins jamais remplacés, régions écartées
```

## Les couches de l'API

Chaque requête traverse quatre couches. Chacune n'a qu'un seul rôle et n'appelle que la couche juste en dessous.

| Couche | Dossier | Son rôle | Ce qu'elle ne fait jamais |
| --- | --- | --- | --- |
| Routes | `api/src/routes/` | Associer une adresse et un verbe HTTP à un contrôleur. Brancher les middlewares : vérifier que la personne est connectée (401) et que les données reçues ont le bon format (400). | Décider d'une règle métier |
| Contrôleurs | `api/src/controllers/` | Lire la requête HTTP, appeler le service, traduire son résultat en réponse et en code HTTP | Décider d'une règle métier, écrire du SQL |
| Services | `api/src/services/` | Porter la logique métier : les règles d'Elsewhere, comme « jamais de faux titre », et **les droits** (un moment n'est visible que par son propriétaire, une action d'admin exige le rôle admin) | Connaître HTTP (`req`, `res`), écrire du SQL |
| Accès aux données | `api/src/repositories/` | Lire et écrire dans la base, avec des requêtes SQL paramétrées | Décider d'une règle métier |

Deux contrôles d'accès se complètent, chacun dans une seule couche :

- **l'authentification** répond à « qui es-tu ? ». Elle est vérifiée à l'entrée, par un middleware branché sur la route ;
- **l'autorisation** répond à « as-tu le droit de toucher à ça ? ». Elle est vérifiée dans le service, parce qu'elle dépend des données (à qui appartient ce moment ?). Le rôle admin en fait partie : le middleware dit seulement qui est connecté, le service décide si ce compte a le droit d'agir.

**Pourquoi ce découpage.** Une règle métier qui change ne touche que le service. Un changement de base ne touche que l'accès aux données. Un service, qui ne connaît pas HTTP, peut se tester sans lancer de serveur.

**Style des nouveaux services** (depuis ELS-19, `moments-service.js`) : chaque fonction reçoit en dernier argument un objet facultatif `{ repositories, now }`, que l'application n'envoie jamais (elle utilise alors les vrais repositories et l'heure réelle) et qu'un test remplit avec des repositories simulés et une heure fixe, pour vérifier les règles métier sans base ; `auth-service.js`, plus ancien, ne suit pas encore ce style. **Exception : `now-playing-service.js`** (ELS-71) est une fabrique, `createNowPlayingService({ readStreamTitle, repositories, clock })`, parce que le service garde un état en mémoire (dernier relevé de chaque station, lectures en cours, places de lecture) ; `createApp` le fabrique une fois et lui fournit le client ICY. Il reçoit `clock`, une fonction qui donne l'heure, à la place de `now` : une lecture dure jusqu'à 5 secondes, l'heure doit être reprise après.

### Arborescence

```text
api/src/
├── server.js                 crée le pool de la base, l'ouvre dès le démarrage sans attendre (warmUpDatabase, ELS-119) et démarre l'API sur un port
├── app.js                    createApp({ db, env, memoCache }) : crée l'application, range le pool et la mémoire courte des lieux et des thèmes (ELS-119), règle les relais crus (trust proxy, TRUST_PROXY_HOPS, ELS-93), pose les en-têtes de sécurité (helmet, ELS-28), branche les routes sous /api
├── routes/
│   ├── index.js              rassemble les routes de chaque ressource
│   ├── health-routes.js
│   ├── auth-routes.js        /api/auth : inscription, connexion, déconnexion, me
│   ├── auth-routes.test.js   les comptes de bout en bout, dont les tests de sécurité
│   ├── places-routes.js      /api/places : lieux, tirage « Surprends-moi » (ELS-70) et tableau du direct, publics (ELS-23) ; ?theme= facultatif (ELS-86)
│   ├── places-routes.test.js titre récent ou null, station masquée absente, 404, 400 ; tirage, 404 sans radio, 400, no-store
│   ├── moments-routes.js     /api/moments : garder, lister, supprimer (session exigée)
│   ├── moments-routes.test.js   les moments de bout en bout : 401, 400, 404, un membre B face aux moments de A
│   ├── themes-routes.js      /api/themes : liste et stations d'un thème, publiques (ELS-24)
│   ├── themes-routes.test.js thème vide et voisin, chaîne de voisins, 404, 400
│   ├── passport-routes.js    /api/passport : pays et moments d'un pays (session exigée, ELS-20)
│   ├── passport-routes.test.js   401, 400, 404, ordre des pays, un membre B face au passeport de A
│   ├── stations-routes.js    /api/stations/:id/now-playing : titre en cours, publique (ELS-71), limitée par visiteur (ELS-90)
│   ├── stations-routes.test.js  flux simulé : titre écrit, cache de 25 s, faux titre effacé, 404, 400 ; 429 au-delà de 300 demandes par minute et par IP
│   └── docs-routes.js        /api/openapi.json et la page /api/docs/ (Swagger UI), publiques (ELS-29)
├── middlewares/
│   ├── validate.js           vérifie params, query et body avec un schéma Zod (400)
│   ├── validate.test.js
│   ├── require-auth.js       session valide exigée, sinon 401 ; range le membre dans req.user
│   ├── login-rate-limit.js   au-delà de 10 échecs de connexion par e-mail en 15 min : 429
│   ├── now-playing-rate-limit.js   au-delà de 300 demandes du titre en cours par minute et par IP : 429 (ELS-90)
│   ├── log-proxy-hops.js     diagnostic coupé par défaut (LOG_PROXY_HOPS) : pour les demandes marquées ?relais=<étiquette>, note l'étiquette et le nombre d'adresses de X-Forwarded-For, jamais les adresses, 20 lignes au plus (ELS-93)
│   ├── log-proxy-hops.test.js
│   ├── not-found.js          route inconnue sous /api (404)
│   ├── error-handler.js      gestion d'erreurs centrale, branchée en dernier
│   └── error-handler.test.js
├── errors/
│   └── http-error.js         erreur prévue, qui porte son code HTTP
├── lib/
│   ├── normalize-text.js     comparer deux textes sans accents ni majuscules ; module neutre, partagé par services/, config/ et scripts/ (ELS-70)
│   └── normalize-text.test.js
├── config/
│   ├── cache-control.js      PUBLIC_LIST_CACHE_CONTROL (public, max-age=60), lu par les contrôleurs des lieux et des thèmes (ELS-119)
│   ├── zod.js                Zod réglé en français ; tout schéma importe z d'ici ; pathId, l'identifiant d'une adresse (lieux, stations)
│   ├── user-agent.js         nom envoyé aux services extérieurs (Radio Browser, serveurs de flux)
│   ├── session.js            durée de la session, nom et options du cookie
│   ├── proxy.js              lit et vérifie TRUST_PROXY_HOPS (0 à 10, 0 par défaut, 6 en ligne) et LOG_PROXY_HOPS ; une valeur invalide arrête le démarrage (ELS-93, ELS-102, ADR-0025)
│   ├── proxy.test.js
│   ├── openapi-document.js   lit api/openapi.yaml, la documentation de l'API (ELS-29)
│   ├── session.test.js       le cookie reste Secure, HttpOnly et SameSite=Lax quel que soit NODE_ENV (ELS-28)
│   ├── starting-places.js    les 6 lieux choisis, leur fuseau, leurs alias (ELS-22) et leur position (ELS-80), réunis aux capitales sans doublon (ELS-70)
│   ├── starting-places.test.js
│   ├── capitals.js           FICHIER PRODUIT : la capitale de chaque pays, 194 lieux (scripts/build-capitals.js, ELS-70)
│   ├── themes.js             les 11 thèmes : nom, étiquettes Radio Browser, voisin (ELS-24), figés en profondeur
│   └── themes.test.js        la liste, chaque thème et ses étiquettes ne peuvent pas être modifiés (ELS-72)
├── controllers/
│   ├── health-controller.js
│   ├── auth-controller.js    pose et efface le cookie de session
│   ├── places-controller.js  lieux (mémoire de l'application passée au service, Cache-Control public, max-age=60, ELS-119), tirage « Surprends-moi » (no-store) et tableau du direct ; filtre ?theme= transmis au service (ELS-86)
│   ├── moments-controller.js lit req.user, répond 201, 200 ou 204
│   ├── themes-controller.js  liste des thèmes (mémoire passée au service, cache d'une minute, ELS-119) et stations d'un thème (ELS-24)
│   ├── passport-controller.js   lit req.user, répond 200 (ELS-20)
│   ├── stations-controller.js   titre en cours d'une station (ELS-71)
│   └── docs-controller.js    renvoie le document OpenAPI en JSON (ELS-29)
├── services/
│   ├── health-service.js
│   ├── health-service.test.js   test du service seul, sans serveur
│   ├── auth-service.js       règles des comptes, jeton de session et son empreinte
│   ├── password-hashing.js   hachage Argon2id des mots de passe, 4 calculs à la fois au plus
│   ├── password-hashing.test.js
│   ├── limit-concurrency.js  au plus N tâches asynchrones en même temps : file d'attente, ou refus immédiat (ELS-71) ; plafond commun des lectures de flux (ELS-89)
│   ├── limit-concurrency.test.js
│   ├── memo-cache.js         mémoire courte du serveur : réponse gardée 5 min (MEMO_TTL_MS), erreur jamais gardée, une seule lecture pour des demandes simultanées (ELS-119, ADR-0029)
│   ├── memo-cache.test.js    horloge simulée : expiration, erreur, demandes simultanées, clé par thème
│   ├── station-selection.js  règles du tri des stations : lieu, hors ligne, HTTPS, doublons
│   ├── station-selection.test.js   sur des stations simulées, sans base ni réseau
│   ├── fresh-title.js        règle « jamais de faux titre » : titre de moins de 5 min, sinon null
│   ├── fresh-title.test.js
│   ├── places-service.js     lieux triés par pays en français, tableau du direct filtré par freshTitle (ELS-23), tirage d'un lieu puis d'une radio (ELS-70), filtre par thème et 404 thème inconnu (ELS-86) ; liste des lieux gardée 5 min sous « places:<thème> » dans la mémoire fournie (ELS-119)
│   ├── places-service.test.js   repositories simulés : titre récent, vieux titre, lieu inconnu, tri, tirage
│   ├── stations-import-service.js   annuaire (3 pays à la fois, ELS-70) → tri → base, en une transaction
│   ├── stations-import-service.test.js   annuaire simulé : en erreur, trop lent, 2e importation
│   ├── titles-check-service.js   après l'import : chaque station à tester lue une fois, 10 à la fois, oui ou non ; bilan (ELS-89)
│   ├── titles-check-service.test.js   lecteur ICY simulé : oui, textes refusés, injoignable, 30 jours, limite de 10
│   ├── moments-service.js    garder, lister, supprimer un moment ; copies, titre frais égal au titre vu, instant ; 404
│   ├── moments-service.test.js   sur des repositories simulés, sans base
│   ├── theme-rules.js        étiquettes → thèmes, voisin d'un thème vide (module pur)
│   ├── theme-rules.test.js
│   ├── themes-service.js     liste (gardée 5 min sous « themes » dans la mémoire fournie, ELS-119), stations actives, titres frais, voisin (ELS-24)
│   ├── themes-service.test.js   base simulée : le compte par thème n'est lu que pour un thème vide
│   ├── passport-service.js   passeport du membre, moments d'un pays ; 404 si aucun (ELS-20)
│   ├── passport-service.test.js   sur des repositories simulés, sans base
│   ├── title-classifier.js   « jamais de faux titre » à l'écriture : texte ICY → « Artiste – Titre » ou null (module pur, ELS-71)
│   ├── title-classifier.test.js   chaque texte réel relevé par ELS-5
│   ├── now-playing-service.js   titre en cours : cache de 25 s, lecture partagée, 10 lectures au plus, écriture (ELS-71)
│   └── now-playing-service.test.js   base, flux et horloge simulés
├── clients/
│   ├── radio-browser-client.js   l'annuaire Radio Browser : serveurs par DNS, délai, User-Agent, liste complète d'un pays et pause demandée (ELS-70)
│   ├── radio-browser-client.test.js   faux fetch et faux DNS : aucun appel réseau
│   ├── icy-client.js         StreamTitle du premier bloc ICY d'un flux : HTTPS, 5 s, 64 Ko au plus, jamais d'erreur (ELS-71)
│   └── icy-client.test.js    faux https.get : redirections, HLS, OGG, flux muet ou coupé, encodages
├── commands/
│   ├── import-stations.js    npm run stations:import : lance l'importation puis le test des titres, affiche les rapports ; --sans-test-des-titres, --titres-seulement (ELS-89)
│   └── import-stations.test.js
├── repositories/
│   ├── users-repository.js   comptes : créer, chercher par e-mail (SQL paramétré)
│   ├── users-repository.test.js   dont la preuve contre l'injection SQL
│   ├── sessions-repository.js   sessions : créer, retrouver le membre, supprimer
│   ├── sessions-repository.test.js
│   ├── places-repository.js  lieux : créer ou mettre à jour (ON CONFLICT), lister ceux qui ont des stations actives (d'un thème, ELS-86), lire un lieu
│   ├── places-repository.test.js
│   ├── stations-repository.js   stations : insérer ou mettre à jour sans doublon (ON CONFLICT), lire les actives d'un lieu (d'un thème, ELS-86), lire une station et son lieu, lire et écrire le titre en cours (ELS-71)
│   ├── stations-repository.test.js
│   ├── themes-repository.js     thèmes : compte et stations actives avec le fuseau de leur lieu, liens station ↔ thème (ELS-24), lire un thème par son slug (ELS-19, ELS-26)
│   ├── themes-repository.test.js
│   ├── moments-repository.js moments : créer (heure locale par AT TIME ZONE), lister, supprimer, toujours filtrés par membre
│   ├── moments-repository.test.js   dont l'heure d'été, l'accès d'un autre membre et la clé étrangère nommée
│   ├── passport-repository.js   passeport : pays groupés (GROUP BY), moments d'un pays, toujours filtrés par membre (ELS-20)
│   └── passport-repository.test.js   ordre, nom le plus récent, passeport vide, un membre B face à A
├── db/
│   ├── pool.js               connexion à PostgreSQL (réserve de connexions, TLS vérifié)
│   ├── pool.test.js
│   ├── warm-up.js            SELECT 1 au démarrage, sans bloquer ; base absente : un avertissement, pas d'arrêt (ELS-119)
│   ├── warm-up.test.js
│   ├── migrate.js            applique les migrations dans l'ordre (npm run db:migrate)
│   ├── transaction.js        withTransaction : plusieurs écritures en tout ou rien
│   ├── transaction.test.js
│   ├── migrations/
│   │   ├── 001_initial_schema.sql   les 9 tables, contraintes, index, déclencheur, RLS
│   │   ├── 002_sessions.sql      la table des sessions de connexion (ELS-17)
│   │   ├── 003_themes.sql        les thèmes fermés d'Elsewhere (ELS-24)
│   │   ├── 004_place_positions.sql   latitude et longitude facultatives des lieux, remplies pour les six lieux de départ (ELS-80)
│   │   └── 005_station_titles_check.sql   gives_titles et titles_checked_at des stations : oui, non, pas encore testé (ELS-89)
│   ├── postgres-error-codes.js   noms des codes d'erreur de PostgreSQL (23505…)
│   ├── schema.test.js        les 10 tables et les contraintes du modèle ; migration 004 rejouée sur une base qui a déjà les lieux (ELS-80) ; migration 005 rejouée sur une base qui a déjà des stations (ELS-89)
│   ├── start-database-for-tests.js  schéma jetable pour chaque test, une seule connexion (ADR-0024)
│   └── start-database-for-tests.test.js   connexions bornées, schéma jetable garanti sur chaque connexion, pool toujours fermé, message clair sur EMAXCONNSESSION (ELS-94) ; la CI teste sur sa base postgres:17, avec contrôle de santé, vers localhost, sans secret Supabase (lecture de ci.yml, ELS-117)
├── app.test.js               l'application assemblée : santé, 404, 400, 413, 415, en-têtes de sécurité
├── openapi.test.js           la documentation face aux routes réelles, à requireAuth, au schéma OpenAPI et à Zod (ELS-29)
└── start-app-for-tests.js    outils des tests (port libre, envoi de JSON et de cookies)

api/scripts/
├── build-capitals.js         lancé à la main : Natural Earth + zone.tab → src/config/capitals.js, avec une table de corrections écrites (Astana) (ELS-70, ADR-0019)
├── build-capitals.test.js    sur un extrait des sources : règle de capitale, pays écartés et comptés (Palestine, Nauru), corrections, noms, fuseau, alias
└── fixtures/                 l'extrait : 16 lieux de Natural Earth, 12 lignes de zone.tab
```

Chaque ressource (santé, stations, moments…) a un fichier dans chaque couche, nommé `<ressource>-<couche>.js`, en kebab-case comme le veut `CONTRIBUTING.md`.

Deux dossiers ne sont pas des couches de requête HTTP :

- `clients/` appartient à la couche d'accès aux données, mais pour une source extérieure : un client sait parler à un service du dehors (Radio Browser, les serveurs de flux pour le titre ICY) et ne décide d'aucune règle métier ;
- `commands/` contient les commandes lancées à la main avec `npm run`. Comme un contrôleur, une commande ne fait que brancher les vraies dépendances (pool, client) sur un service et mettre son résultat en forme.

### Accès aux données et base

La couche d'accès aux données est la seule à écrire du SQL. Chaque fonction reçoit en premier le pool de connexions (`db`). `server.js` crée le pool et le passe à `createApp({ db })`, qui le range dans `app.locals` ; un contrôleur le lit dans `req.app.locals.db` et le passe au service, qui le passe à l'accès aux données. Un test fabrique son application avec le pool de sa base jetable.

```js
export async function findUserByEmail(db, email) {
  const { rows } = await db.query(
    'SELECT ... FROM users WHERE lower(email) = lower($1)',
    [email],
  );
  return rows[0] ?? null;
}
```

- **Toujours des requêtes paramétrées** : le texte SQL contient des repères `$1`, `$2`, et les valeurs voyagent à part. PostgreSQL ne les lit jamais comme du SQL. Un test le prouve : chercher l'e-mail `' OR 1=1 --` ne renvoie personne.
- **Le modèle de données** (MCD, MLD, dictionnaire, choix des suppressions en cascade) est décrit dans [`docs/donnees.md`](donnees.md).
- **Les migrations** sont des fichiers SQL numérotés, appliqués une seule fois par `npm run db:migrate` ([ADR-0001](adr/0001-migrations-en-sql-pur.md)). Les tests les rejouent dans un schéma jetable sur Supabase ([ADR-0002](adr/0002-tests-de-base-dans-un-schema-jetable.md)).
- **La connexion est chiffrée et vérifiée** avec le certificat de Supabase (`DATABASE_CA_CERT`) ; sans lui, l'API refuse de se connecter à une base distante.

### Validation des entrées et erreurs

Chaque route qui reçoit des données branche le middleware `validate` avant son contrôleur, avec un schéma [Zod](https://zod.dev) par endroit de la requête. `z` est toujours importé de `config/zod.js`, qui règle les messages en français :

```js
import { z } from '../config/zod.js';

router.post(
  '/:id/reports',
  validate({
    params: z.object({ id: z.coerce.number().int().positive() }),
    body: z.object({ reason: z.string().min(3) }),
  }),
  createReport,
);
```

- **Le contrôleur ne lit que `req.validated`**, qui ne contient que des données vérifiées et converties (`"42"` devient `42`). Un champ inattendu envoyé par le client est retiré.
- **Toutes les erreurs sont listées ensemble**, avec l'endroit (`params`, `query`, `body`), le champ et un message en français : le client corrige tout en une fois. `field` vaut `null` quand c'est l'ensemble qui est faux (un tableau envoyé à la place d'un objet).

Toutes les erreurs sous `/api` repartent au même format, quelle que soit la couche qui les a lancées :

```json
{ "error": { "message": "Requête invalide", "details": [
  { "location": "body", "field": "reason", "message": "Trop petit : …" }
] } }
```

```mermaid
flowchart LR
    Q["Requête"] --> J["express.json<br/>(corps ≤ 100 ko)"] --> V["validate"] --> C["Contrôleur"] --> S["Service"]
    J -- "JSON mal formé" --> E
    V -- "données invalides" --> E
    S -- "HttpError (404…)" --> E
    S -- "erreur imprévue" --> E
    U["Aucune route"] --> E
    E["Gestion d'erreurs centrale"]:::code --> R["{ error: { message, details } }"]

    classDef code fill:#d3f9d8,stroke:#2b8a3e,color:#000
```

| Cas | Code | Message envoyé au client |
| --- | --- | --- |
| Données invalides (`validate`) | 400 | Requête invalide, avec les champs fautifs |
| Corps JSON mal formé | 400 | JSON mal formé |
| Corps trop gros ou mal encodé | 413, 415 | Requête refusée |
| Pas de session valide (`requireAuth`) | 401 | Connexion requise |
| Trop d'échecs de connexion (`login-rate-limit`) | 429 | Trop de tentatives de connexion… |
| Trop de demandes du titre en cours (`now-playing-rate-limit`, ELS-90) | 429 | Trop de demandes de titres… |
| Erreur prévue d'un service (`HttpError`) : identifiants faux, e-mail déjà inscrit, station ou moment introuvable… | son code (401, 404, 409…) | son message |
| Route inconnue sous `/api` | 404 | Ressource introuvable |
| Erreur imprévue, y compris un code 4xx posé par une autre bibliothèque | 500 | Erreur interne du serveur |

**Une erreur imprévue ne laisse rien fuiter.** Son détail (message technique, pile d'appels, adresse de la base) part seulement dans les journaux du serveur : le client ne reçoit que le message générique, qui ne donne aucune prise à un attaquant. Une `HttpError` 5xx lancée par un service est montrée telle quelle, mais aussi journalisée.

**Limites connues.** Le compteur des échecs de connexion, comme celui des demandes du titre en cours, vit dans la mémoire du serveur : il repart à zéro au redémarrage. Ce second compteur compte par adresse IP, lue dans `X-Forwarded-For` en ne croyant que les `TRUST_PROXY_HOPS` dernières entrées, écrites par les relais de Render : une adresse écrite par le client ne change pas le compteur ([ADR-0025](adr/0025-adresse-du-visiteur-derriere-les-relais-de-render.md), ELS-93). Par défaut (0), aucun relais n'est cru : le nombre se règle sur Render après une mesure (`docs/mise-en-production.md`, section 7). La mesure du 1er décembre 2026 a compté 6 relais par le site statique et 3 en direct : la valeur en ligne est 6 (ELS-102). Limite connue : l'API reste joignable directement par son adresse `onrender.com`, où Render n'écrit que 3 entrées ; un script qui l'appelle peut en ajouter 3 fausses et choisir ainsi son adresse. Le plafond de 10 lectures simultanées du service (ADR-0010) reste la vraie barrière. L'inscription n'est pas encore limitée en nombre (à revoir avec ELS-42). Hors de `/api`, Express répond encore avec sa page HTML par défaut : l'interface est servie à part, par le site statique de Render (ELS-15). Si une réponse a déjà commencé à partir quand une erreur survient, on ne peut plus la changer : Express coupe la connexion.

### En-têtes de sécurité (ELS-28)

`helmet` est branché en premier dans `app.js` : chaque réponse de l'API, erreurs comprises, porte `X-Content-Type-Options: nosniff` (le navigateur ne devine pas le type), `X-Frame-Options: DENY` (aucune réponse dans le cadre d'un autre site), `Referrer-Policy: strict-origin-when-cross-origin` (la même que les pages de l'interface dans `render.yaml` : une seule politique pour tout le site) et `Strict-Transport-Security`, et n'annonce plus `X-Powered-By: Express`. **Pas de politique de contenu (CSP) sur l'API** : elle renvoie du JSON, que le navigateur n'exécute pas ; et une CSP stricte rendrait illisible sa page de documentation `/api/docs/` (Swagger UI, ELS-29), qui écrit des styles dans la page. La CSP stricte est celle de l'interface, dans `render.yaml` ([ADR-0013](adr/0013-tests-de-bout-en-bout-avec-playwright.md)).

### Authentification et sessions

Les comptes (F4) et la déconnexion (C1) sont codés dans l'API. Les choix sont expliqués dans l'[ADR-0004](adr/0004-sessions-en-base-et-cookie.md).

| Route | Middlewares | Réponse |
| --- | --- | --- |
| `POST /api/auth/register` `{ email, password, consent }` | `validate` | 201 `{ user }` + cookie ; 409 si l'e-mail a déjà un compte |
| `POST /api/auth/login` `{ email, password }` | `validate`, limite des essais | 200 `{ user }` + nouveau cookie ; 401 ; 429 après 10 échecs |
| `POST /api/auth/logout` | | 204, session supprimée en base, cookie effacé |
| `GET /api/auth/me` | `requireAuth` | 200 `{ user }` ; 401 |

```mermaid
sequenceDiagram
    participant N as Navigateur
    participant A as API
    participant B as PostgreSQL
    N->>A: POST /api/auth/login { email, password }
    A->>B: compte de cet e-mail ?
    B-->>A: compte + hash Argon2id
    A->>A: vérifie le mot de passe, tire un jeton aléatoire
    A->>B: INSERT session (empreinte SHA-256 du jeton, expiration à 30 jours)
    A-->>N: 200 { user } + Set-Cookie elsewhere_session=jeton (HttpOnly, Secure, SameSite=Lax)
    N->>A: GET /api/auth/me + Cookie
    A->>B: session de cette empreinte, pas expirée ?
    B-->>A: membre
    A-->>N: 200 { user }
```

- **Le mot de passe n'est jamais stocké**, seulement son hash Argon2id. **Le jeton de session non plus**, seulement son empreinte : une copie volée de la base ne permet de se connecter à aucun compte.
- **Le cookie est hors de portée du JavaScript** (`HttpOnly`), envoyé seulement en HTTPS (`Secure`), et pas quand un autre site déclenche une requête (`SameSite=Lax`, contre le CSRF).
- **La déconnexion supprime la session en base** : un cookie copié ne sert plus à rien (C1).
- **La connexion ne révèle pas qui est inscrit** : e-mail inconnu et mauvais mot de passe reçoivent la même réponse 401, en un temps comparable.
- **Une route protégée** branche `requireAuth` avant son contrôleur et lit le membre dans `req.user`. Les droits (« ce moment est-il à toi ? ») restent vérifiés dans le service.

### Entrée par thème (F2, ELS-24)

Deux routes publiques (sans `requireAuth` : on écoute sans compte) servent la liste fermée des 11 thèmes. Les choix sont expliqués dans l'[ADR-0008](adr/0008-liste-fermee-des-themes.md).

| Route | Middlewares | Réponse |
| --- | --- | --- |
| `GET /api/themes` | | 200 `{ themes: [{ slug, name, stationCount }] }`, dans l'ordre de la liste, thèmes vides compris |
| `GET /api/themes/:slug/stations` | `validate` (forme du slug) | 200 `{ theme, stations, neighbor }`, chaque station avec son lieu, le code de son pays (`countryCode`, pour le drapeau, ELS-78), son fuseau (`timezone`, pour l'heure locale du lecteur) et `givesTitles` (`true`, `false` ou `null`, ELS-90) ; 400 si le slug est mal formé ; 404 s'il n'est pas dans la liste |

- **La liste vit dans `config/themes.js`** (nom, étiquettes Radio Browser, voisin) ; la migration 003 n'écrit en base que le slug et le nom. Un test vérifie que les deux restent identiques.
- **Seules les stations actives** sont comptées et montrées, avec leur lieu. Le titre passe par `freshTitle` : lu il y a moins de 5 minutes, sinon `null` (« titre non transmis par la radio »).
- **Thème vide** : `stations` est vide et `neighbor` donne le voisin qui a des stations (le voisin, sinon le voisin du voisin, sans boucler), ou `null` si aucun n'en a. Jamais une station au hasard.
- **L'importation rattache les thèmes** : une station porte un thème si l'une de ses étiquettes est exactement l'une de celles du thème, sans tenir compte des majuscules, des espaces autour ni de la façon d'écrire un accent (normalisation Unicode NFC). Les liens sont remplacés dans la même transaction que les stations : une station dont les étiquettes changent perd les thèmes qui ne s'appliquent plus.
- **Les écrans** comptent les radios du thème, sans dire qu'elles le jouent en ce moment.

### Moments (ELS-19)

Les moments (F5) sont codés dans l'API ; « Garder ce moment » est codé à l'écran Lecteur (ELS-26) ; « Mes moments » et le passeport les affichent (ELS-20, ELS-21 partie 2, voir plus bas). Les choix sont expliqués dans l'[ADR-0009](adr/0009-moments-acces-proprietaire-et-valeurs-calculees-par-le-serveur.md).

| Route | Middlewares | Réponse |
| --- | --- | --- |
| `POST /api/moments` `{ stationId, themeSlug?, seenTitle? }` | `requireAuth`, `validate` | 201 `{ moment }` ; 400 si un champ a une mauvaise forme ; 404 si la station n'existe pas ou est masquée, ou si le thème n'est pas dans la liste fermée |
| `GET /api/moments` | `requireAuth` | 200 `{ moments }` : ceux du membre connecté, du plus récent au plus ancien |
| `DELETE /api/moments/:id` | `requireAuth`, `validate` (id : chiffres seulement, entier positif, `pathId` depuis ELS-29) | 204 ; 404 si le moment n'existe pas **ou appartient à un autre membre** |

Un moment renvoyé : `id`, `stationId`, `themeId`, `stationName`, `placeName`, `countryCode`, `countryName`, `themeName`, `trackTitle` (`null` = « titre non transmis par la radio »), `keptAt` (instant en UTC) et `localTime` (heure sur place, sans fuseau : `2026-11-28T21:30:00`). Jamais `user_id`.

- **L'accès propriétaire est dans le SQL** : le repository filtre toujours par `user_id`, y compris dans le `DELETE` lui-même. Le service transforme « rien supprimé » en 404.
- **Le même 404 pour « absent » et « pas à toi »** : un 403 révélerait qu'un moment porte ce numéro.
- **Une station ou un thème supprimés entre leur lecture et l'enregistrement** (course rare) : la clé étrangère refuse le moment (code PostgreSQL 23503) et le service répond le même 404 qu'un identifiant inconnu, au lieu d'une erreur 500.
- **Le thème d'entrée est reçu par son slug** (ELS-26) : forme vérifiée par la route, appartenance à la liste fermée de `config/themes.js` vérifiée par le service.
- **Le navigateur envoie la station, le thème et le titre vu ; le serveur calcule le reste.** Les copies, le titre et l'instant sont pris par le serveur. Le titre gardé est le titre frais (`freshTitle` : moins de 5 minutes) **seulement s'il est égal au titre vu** (`seenTitle`, ce que l'écran affichait) ; sinon `null`. Le navigateur ne peut donc ni imposer un titre, ni se voir attribuer un morceau arrivé entre l'affichage et le toucher ([ADR-0011](adr/0011-lecteur-unique-son-direct-et-moment-en-attente.md)). L'heure locale est calculée par PostgreSQL avec le fuseau du lieu (`AT TIME ZONE`), heure d'été comprise.

### Passeport (ELS-20)

Le passeport (F6) range les moments du membre par pays. Il n'a pas de table : il est **calculé à chaque lecture** par une requête groupée sur `moments` (`GROUP BY country_code`), sur les seuls moments du membre connecté. Les choix sont expliqués dans l'[ADR-0012](adr/0012-passeport-calcule-a-la-lecture-par-group-by.md).

| Route | Middlewares | Réponse |
| --- | --- | --- |
| `GET /api/passport` | `requireAuth` | 200 `{ countries: [{ countryCode, countryName, momentCount, lastKeptAt, lastLocalTime }] }`, du pays le plus récemment visité au plus ancien ; liste vide sans moment |
| `GET /api/passport/:countryCode` | `requireAuth`, `validate` | 200 `{ country: { countryCode, countryName }, moments }`, moments du plus récent au plus ancien, au format de `GET /api/moments` ; 400 si le code n'a pas deux lettres ; 404 si le membre n'a **aucun moment** dans ce pays |

- **Les noms de pays viennent des copies du moment**, jamais d'une jointure vers `stations` : un moment survit à sa station. Si le nom copié a changé d'un moment à l'autre, le pays garde une seule ligne, avec le nom du moment le plus récent.
- **Le même 404 pour un pays inconnu et pour le pays d'un autre membre**, comme pour les moments (ADR-0009). Le filtre `user_id` est dans la requête SQL.
- **`lastLocalTime`** est l'heure sur place du dernier moment du pays (texte sans fuseau, comme `localTime`) : l'écran en tire le jour vécu là-bas.
- **Les colonnes d'un moment** sont importées de `moments-repository.js` (`PUBLIC_COLUMNS`), pas recopiées : un moment du passeport a exactement le format de `GET /api/moments`, ce que le test HTTP compare.
- **Aucun index de plus** : `moments_user_id_kept_at_idx` (migration 001) sert le filtre par membre.
- **Supprimer un moment** reste `DELETE /api/moments/:id` : le passeport est en lecture seule.

### Importation des stations (ELS-22)

La commande `npm run stations:import` (depuis `api/`) remplit le cache des stations pour les lieux de `config/starting-places.js` : les six lieux choisis et la capitale de chaque pays, 196 lieux (ELS-70, [ADR-0019](adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md)). Elle n'a pas de route HTTP : elle est lancée à la main, et la tâche de chaque nuit (ELS-37) appellera le même service. Les choix sont expliqués dans l'[ADR-0005](adr/0005-importation-des-stations-depuis-radio-browser.md).

```mermaid
sequenceDiagram
    participant K as Commande stations:import
    participant S as Service d'importation
    participant RB as Client Radio Browser
    participant X as Radio Browser
    participant T as Tri (station-selection)
    participant D as Repositories lieux, stations et thèmes
    participant B as PostgreSQL
    K->>S: importStations(pool, { client, places })
    loop un appel par pays (SN, NG, GH, CO, TR, PT)
        S->>RB: searchStationsByCountry('NG')
        RB->>X: GET /json/stations/bycountrycodeexact/NG (User-Agent Elsewhere/0.1, 10 s max)
        X-->>RB: stations brutes
        RB-->>S: stations réduites aux champs utiles
    end
    Note over S,RB: un serveur en panne ou trop lent : on essaie le suivant ; tous en panne : erreur, rien n'est écrit
    S->>T: selectStations(stations par pays, lieux)
    T-->>S: par lieu : stations gardées + écartées par raison
    S->>S: calcule les thèmes depuis les étiquettes de chaque station gardée
    S->>D: BEGIN, puis upsertPlace et upsertStations pour chaque lieu
    S->>D: replaceStationThemes pour remplacer les liens concernés
    D->>B: INSERT … ON CONFLICT … (SQL paramétré)
    S->>D: COMMIT
    S-->>K: rapport
    K->>K: affiche gardées et écartées, lieu par lieu et pays par pays
```

- **Seuls les flux `https://` entrent dans le cache** : une page en HTTPS ne peut pas lire un flux en `http://`.
- **Trois pays à la fois au plus**, une requête par pays, avec `limit=100000` (sans elle, l'annuaire s'arrête à 1 000 stations) ; une réponse 429 ou 503 avec `Retry-After` fait attendre le temps demandé (60 s au plus), puis redemander une fois (ELS-70).
- **Le rapport commence par un bilan** : pays demandés, lieux avec au moins une station, stations gardées, puis les lieux restés sans station (en base, mais invisibles : `GET /api/places` ne les renvoie pas). Mesure du 29/11/2026 sur un schéma jetable : 194 pays, 138 lieux sur 196, 2 618 stations.
- **L'annuaire est joint sans serveur codé en dur** : la liste vient du DNS ; si elle est vide ou si le DNS échoue, le client se replie sur `all.api.radio-browser.info`, le nom officiel qui répartit les demandes.
- **Une station est rattachée à un lieu par alias, « la région d'abord, sinon le nom »** : si son champ libre `state` est rempli, il doit contenir l'un des alias du lieu ; s'il est vide, c'est le nom de la station qui doit en contenir un. Toujours dans le pays du lieu, sans tenir compte des majuscules ni des accents. Sinon elle est écartée comme « lieu inconnu », comptée par pays. Un `state` rempli qui ne correspond pas n'est jamais rattrapé par le nom.
- **Pas de doublon** : à l'intérieur d'une importation (même identifiant, même flux, même nom dans un lieu), et d'une importation à l'autre (`ON CONFLICT (external_id)`).
- **Une station masquée par un admin le reste** : l'importation ne touche jamais au statut.
- **Limites connues** : une station qui disparaît de l'annuaire reste dans le cache jusqu'à la synchro de chaque nuit (ELS-37). Le repli sur le nom peut rattacher par erreur une station sans région dont le nom cite une ville où elle n'émet pas ; elle reste dans le bon pays.

### Test des titres à l'import (ELS-89)

Après l'import, la même commande lit **une fois** le flux de chaque station « à tester » pour savoir si elle donne ses titres, et range le résultat dans `stations.gives_titles` (oui, non, vide : pas encore testé) et `titles_checked_at` (migration 005). Les choix sont expliqués dans l'[ADR-0022](adr/0022-test-des-titres-a-l-import.md). C'est une exception au gel, qui prépare ELS-90 (les titres dès l'ouverture d'un lieu).

```mermaid
sequenceDiagram
    participant K as Commande stations:import
    participant S as Service du test des titres
    participant D as Repository des stations
    participant I as Client ICY
    participant X as Serveurs de flux
    participant B as PostgreSQL
    K->>S: checkStationTitles(pool, { readStreamTitle })
    S->>D: findStationsToCheckTitles(maintenant − 30 jours)
    D->>B: SELECT … WHERE status = 'active' AND (titles_checked_at IS NULL OR titles_checked_at < $1)
    loop chaque station, 10 à la fois au plus (file d'attente)
        S->>I: readStreamTitle(adresse lue en base)
        I->>X: GET (Icy-MetaData: 1), 5 s et 64 Ko au plus
        X-->>I: premier bloc de métadonnées, ou rien
        I-->>S: texte brut, ou null
        S->>S: classifyTitle : « Artiste – Titre » ou null
        S->>D: saveTitlesCheck(oui ou non, maintenant)
        S->>D: saveStationTitle(titre), seulement pour un oui
    end
    S-->>K: { tested, givesTitles }
    K->>S: summarizeStationTitles(pool)
    S->>D: countTitlesByPlace (LEFT JOIN, count FILTER)
    K->>K: affiche le bilan : testées, total, six lieux de départ
```

- **« Non »** : un texte refusé par la classification stricte, un flux sans métadonnées, injoignable, trop lent ou d'un format non lu (HLS, OGG) ; il n'arrête rien. Une station masquée n'est ni testée ni comptée dans le rapport.
- **Arrêt au premier échec d'écriture** : si la base coupe, la file s'arrête, plus aucun flux n'est lu, et la commande sort avec « Test des titres arrêté : écriture en base impossible (…) ».
- **Dix lectures à la fois, propres au test** (`MAX_CONCURRENT_STREAM_READS`, dans `limit-concurrency.js`, valeur partagée avec le titre en cours) ; quand ELS-37 fera tourner le test sur le serveur, les deux plafonds pourront s'additionner, à régler dans ELS-37. Les limites du lecteur (5 s, 64 Ko) sont passées explicitement par la commande.
- **Retest au bout de 30 jours**, pour « oui » comme pour « non » (`TITLES_RECHECK_AFTER_DAYS`). Une station « oui » qui ne donne plus de titre pendant l'écoute ne change pas d'état : le prochain test la corrige.
- **Hors de la transaction de l'import** : chaque test est enregistré aussitôt ; une commande interrompue garde ce qui est fait, la suivante reprend avec ce qui reste.
- **Durée** : environ 2 600 stations, 5 s au pire chacune, 10 à la fois : une vingtaine de minutes la première fois. Options : `npm run stations:import -- --sans-test-des-titres` (import seul), `-- --titres-seulement` (test seul).
- **`gives_titles` est lu par les routes qui listent des stations** depuis ELS-90 (`givesTitles` dans les réponses) : l'interface ne demande le titre en cours, dès l'ouverture d'un écran, que des stations « oui ».

### Lieux et tableau du direct (ELS-23)

Les trois routes des lieux sont **publiques** : pas de `requireAuth`, on écoute sans compte (F1). Les choix sont expliqués dans l'[ADR-0007](adr/0007-lieux-et-tableau-du-direct.md).

| Route | Middlewares | Réponse |
| --- | --- | --- |
| `GET /api/places` | `validate` (query : `theme` facultatif, schéma strict, ELS-86) | 200 `{ places: [{ id, name, countryCode, countryName, timezone, latitude, longitude, stationCount }] }` : les lieux qui ont au moins une station active, triés par pays en français puis par nom (ELS-70) ; `latitude` et `longitude` valent `null` pour un lieu sans position (ELS-80) ; avec `?theme=`, seulement les lieux qui ont une station active de ce thème, et `stationCount` ne compte qu'elles (ELS-86) ; 404 thème inconnu ; 400 paramètre mal formé ou inattendu |
| `GET /api/places/random` | `validate` (query : `theme` facultatif, schéma strict, ELS-86) | 200 `{ place, stations, stationId }` : le tableau du direct d'un lieu tiré au hasard parmi ceux qui ont une station active, et la station tirée (« Surprends-moi », ELS-70, [ADR-0019](adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md)) ; `Cache-Control: no-store` ; avec `?theme=`, le tirage reste dans ce thème (ELS-86) ; 404 aucune radio en direct, ou thème inconnu ; 400 paramètre mal formé ou inattendu |
| `GET /api/places/:id/stations` | `validate` (id : chiffres seulement, entier positif ; query : `theme` facultatif, schéma strict, ELS-86) | 200 `{ place, stations: [{ id, name, streamUrl, homepageUrl, givesTitles, title }] }` (`givesTitles` : `true`, `false` ou `null`, ELS-90) ; avec `?theme=`, seulement les stations de ce thème (ELS-86) ; 404 lieu introuvable ou thème inconnu ; 400 identifiant invalide, paramètre mal formé ou inattendu |

```mermaid
sequenceDiagram
    participant N as Navigateur
    participant C as Contrôleur lieux
    participant S as Service lieux
    participant D as Repositories lieux et stations
    participant B as PostgreSQL
    N->>C: GET /api/places/1/stations (id validé par Zod)
    C->>S: getPlaceBoard(db, 1)
    S->>D: findPlaceById(1)
    D->>B: SELECT … FROM places WHERE id = $1
    alt lieu inconnu
        S-->>N: 404 Lieu introuvable
    else lieu trouvé
        S->>D: findActiveStationsByPlace(1)
        D->>B: SELECT … FROM stations WHERE place_id = $1 AND status = 'active'
        B-->>S: stations avec last_title et last_title_read_at
        S->>S: title = freshTitle(last_title, last_title_read_at) : le titre, ou null
        S-->>N: 200 { place, stations }
    end
```

- **La liste des lieux est gardée 5 minutes dans le serveur** (ELS-119, section « Mémoire courte du serveur » ci-dessous) ; le tableau du direct et le tirage, jamais.
- **Une station masquée n'est jamais renvoyée**, et elle ne compte pas dans `stationCount`. Un lieu sans station active n'apparaît pas dans la liste.
- **La règle des 5 minutes n'existe qu'une fois**, dans `services/fresh-title.js`, partagée avec les moments (ELS-19). Le titre brut et son heure de lecture ne quittent jamais l'API : seul `title` part au client.
- **`last_title` est écrit par le relevé du titre pendant l'écoute** (ELS-71, section suivante), par le test des titres à l'import (ELS-89), et à l'ouverture d'un écran pour les stations qui donnent leurs titres (ELS-90) : la réponse du tableau garde ce qui est en base, et l'interface demande ensuite le titre de ces stations-là, qui s'ajoute à sa place.

### Mémoire courte du serveur (ELS-119)

Les lieux et les thèmes changent presque jamais (un import de temps en temps, une station masquée), mais ils étaient relus dans la base à chaque visite, et le premier accès à Supabase est lent (2 à 7 s mesurés le 01/12/2026). Depuis ELS-119, l'API garde ces deux listes en mémoire ([ADR-0029](adr/0029-memoire-courte-du-serveur-et-cache-du-navigateur.md)) :

```mermaid
flowchart LR
    N["Navigateur"] -- "GET /api/places?theme=jazz" --> C["Contrôleur lieux<br/>(pose Cache-Control)"]
    C -- "listPlaces(db, { themeSlug, memo })" --> S["Service lieux :<br/>vérifie le thème,<br/>choisit la clé"]
    S -- "remember('places:jazz')" --> M{"Mémoire<br/>(memo-cache.js)"}
    M -- "gardée depuis moins de 5 min" --> S
    M -- "vide ou expirée :<br/>une seule lecture,<br/>partagée" --> D["Repository lieux"] --> B[("PostgreSQL")]
```

- **Qui décide** : la couche service. `createApp` range la mémoire dans `app.locals.memoCache`, comme le pool ; le contrôleur la passe au service avec `db`, puis pose l'en-tête et répond. `listPlaces` et `listThemes` décident ce qui est gardé et la forme des clés (`places:<thème>`, `places:` sans thème, `themes`) ; sans mémoire fournie (tests, commandes), ils relisent la base à chaque appel (`NO_MEMO_CACHE`).
- **Ce qui est gardé** : `GET /api/places` (une clé par thème, « sans thème » compris) et `GET /api/themes`, pendant `MEMO_TTL_MS` (5 minutes, une seule source dans `services/memo-cache.js`). Un import ou une station masquée se voient donc au plus 5 minutes plus tard.
- **Ce qui ne l'est jamais** : le tableau du direct, les stations d'un thème, le tirage, le titre en cours, les moments, le passeport et tout ce qui dépend du membre. Les titres restent frais : jamais de faux titre.
- **Une erreur n'est jamais gardée** : la demande suivante relit la base. Un thème inconnu lève sa 404 dans le service avant d'atteindre la mémoire, la réponse est la même qu'avant ; comme les clés viennent de la liste fermée des thèmes, la mémoire a au plus 12 clés (« sans thème » et les 11 thèmes, testé).
- **Deux demandes en même temps, mémoire vide** : une seule lecture de la base, dont la promesse est partagée.
- **Une seule instance de l'API** chez Render : une mémoire dans le processus suffit, sans Redis. Elle repart vide à chaque redémarrage ou réveil.
- **Cache du navigateur** : ces deux réponses portent `Cache-Control: public, max-age=60`. Elles ne dépendent ni du compte ni d'un cookie, et le thème est dans l'adresse : le navigateur garde chaque thème à part. Une erreur ne porte pas cet en-tête.
- **Connexion prête au démarrage** : `server.js` lance `warmUpDatabase` (`SELECT 1`) sans l'attendre, pour que le premier visiteur ne paie pas l'ouverture de la connexion (mesurée à 13 ms en local, bien plus vers Supabase : réseau et chiffrement). Si la base est absente, un avertissement est écrit et le serveur reste à l'écoute.

### Titre en cours, relevé pendant l'écoute (ELS-71)

Le bloc A6 est codé : pendant l'écoute, le lecteur (ELS-25) appelle toutes les 30 secondes une route **publique** qui donne le titre en cours de la station. Les écrans d'un lieu et d'un thème l'appellent aussi une fois à leur ouverture, pour les stations qui donnent leurs titres (ELS-90). Les choix sont expliqués dans l'[ADR-0010](adr/0010-titre-releve-pendant-l-ecoute.md) et l'[ADR-0023](adr/0023-titres-en-cours-des-l-ouverture-d-un-ecran.md).

| Route | Middlewares | Réponse |
| --- | --- | --- |
| `GET /api/stations/:id/now-playing` | limite par visiteur (300 par minute et par IP, ELS-90), puis `validate` (id : chiffres seulement, entier positif) | 200 `{ stationId, title, readAt }` : `title` « Artiste – Titre » ou `null`, `readAt` heure ISO de la lecture qui a donné ce titre, ou `null` ; 404 station inconnue ou masquée ; 400 identifiant invalide ; 429 plus de 300 demandes en une minute depuis la même adresse IP |

```mermaid
sequenceDiagram
    participant N as Lecteur (navigateur)
    participant C as Contrôleur stations
    participant S as Service du titre en cours
    participant D as Repository stations
    participant I as Client ICY
    participant F as Serveur de flux
    N->>C: GET /api/stations/7/now-playing (toutes les 30 s)
    C->>S: getNowPlaying(db, 7)
    S->>D: findStationForNowPlaying(7)
    D-->>S: statut, adresse du flux, dernier titre et son heure
    alt station inconnue ou masquée
        S-->>N: 404 Station introuvable
    else relue il y a moins de 25 s, ou 10 lectures déjà en cours
        S-->>N: 200 valeur en base, passée par freshTitle
    else à relire
        S->>I: readStreamTitle(adresse de la base)
        I->>F: GET (Icy-MetaData: 1), HTTPS, 5 s et 64 Ko au plus
        F-->>I: son… puis StreamTitle='…'
        I-->>S: texte brut, ou null (HLS, OGG, sans ICY, muet, lent, erreur)
        S->>S: classifyTitle : « Artiste – Titre » ou null
        S->>D: saveStationTitle : titre et instant, ou les deux effacés
        S-->>N: 200 { stationId, title, readAt }, passé par freshTitle
    end
```

- **Deux barrières contre le faux titre** : la classification stricte avant l'écriture (`title-classifier.js`, testée sur chaque texte réel d'ELS-5 ; dans le doute, refusé), puis la règle des 5 minutes à la lecture (`fresh-title.js`, inchangée).
- **Une lecture au plus toutes les 25 secondes par station**, que le relevé ait donné un titre ou non, et une seule à la fois : plusieurs auditeurs d'une radio partagent la même lecture. Cette mémoire vit dans le service, fabriqué une fois par `createApp`.
- **Au plus 10 lectures de flux simultanées** sur tout le serveur (`limitConcurrencyOrSkip`) : au-delà, la valeur en base est renvoyée tout de suite, sans erreur ni attente. La route étant publique, elle ne peut pas servir à épuiser le serveur.
- **Le serveur ne lit que l'adresse enregistrée en base**, en HTTPS, redirections comprises ; le navigateur n'envoie que l'identifiant.
- **Un texte refusé ou absent efface l'ancien titre** : il ne survit pas à un relevé qui n'en trouve plus.
- **Limites connues** : les flux HLS et OGG n'ont jamais de titre ; un faux titre de forme parfaite (épisode de feuilleton) peut passer ; des vrais titres sont refusés exprès (mot d'antenne, tiret collé, « Titre / Artiste »).

### Titres dès l'ouverture d'un écran (ELS-90)

Le moment « waouh » d'Aminata : elle ouvre Dakar et voit ce qui passe avant d'écouter. C'est une exception au gel ; les choix sont expliqués dans l'[ADR-0023](adr/0023-titres-en-cours-des-l-ouverture-d-un-ecran.md), qui remplace le point « Pas de lecture à l'ouverture d'un écran » de l'ADR-0010. **Aucune nouvelle route, aucune migration.**

```mermaid
sequenceDiagram
    participant E as Écran d'un lieu (navigateur)
    participant A as API
    participant S as Service du titre en cours
    E->>A: GET /api/places/1/stations
    A-->>E: 200 stations, chacune avec title (frais ou null) et givesTitles
    Note over E: l'écran s'affiche tout de suite
    loop chaque station givesTitles = true sans titre, 4 à la fois au plus
        E->>A: GET /api/stations/7/now-playing (limite par IP)
        A->>S: getNowPlaying : cache de 25 s, 10 lectures au plus
        S-->>E: 200 { stationId, title, readAt }
        Note over E: titre ajouté à sa ligne, ordre inchangé
    end
```

- **Seules les stations « oui » sans titre frais** sont demandées (`givesTitles === true`), jamais les « non » ni les « pas encore testées » ; une réponse vide, une erreur ou un 429 n'affichent rien.
- **Les protections de l'ADR-0010 s'appliquent telles quelles** : une lecture par station toutes les 25 secondes, tous visiteurs confondus ; 10 lectures simultanées sur le serveur, la onzième reçoit la valeur en base.
- **Une limite par visiteur** : 300 demandes par minute et par adresse IP (`middlewares/now-playing-rate-limit.js`), avant la validation ; l'adresse ne croit que les relais de Render (`TRUST_PROXY_HOPS`, ELS-93, ADR-0025) ; l'interface en fait au plus 60 par écran : quatre changements de lieu en une minute laissent encore la place au lecteur (les demandes coupées en quittant un écran sont déjà comptées).
- **Une seule passe par écran**, pas de relecture périodique ; un `AbortController` coupe les demandes quand on quitte l'écran.

### Documentation de l'API (C12, ELS-29)

Chaque route est décrite dans `api/openapi.yaml`, un document OpenAPI 3.1 écrit à la main : paramètres, corps attendu, réponses et leurs exemples, tirés du code et des tests. Les choix sont expliqués dans l'[ADR-0014](adr/0014-documentation-openapi-ecrite-a-la-main-et-verifiee-par-les-tests.md).

| Route | Middlewares | Réponse |
| --- | --- | --- |
| `GET /api/openapi.json` | | 200 : le document OpenAPI brut, en JSON |
| `GET /api/docs/` | | 200 : la page Swagger UI, dont tous les fichiers sont servis par l'API ; `/api/docs` redirige (301) vers `/api/docs/` |

- **Publique et en lecture seule**, en local (<http://localhost:5173/api/docs/>) comme en préproduction (<https://elsewhere-web-ifej.onrender.com/api/docs/>), où Render transmet `/api/*` à l'API.
- **La documentation ne peut pas vieillir en silence** : `openapi.test.js` liste les routes montées dans l'application (méthode et chemin) et les compare au document dans les deux sens ; il vérifie aussi que le cookie de session est exigé exactement là où `requireAuth` est branché, que le document est un OpenAPI valide, et que les exemples des comptes et des moments passent la validation Zod (le 400 décrit est celui que l'API renvoie).
- **Règle de travail** : une route ajoutée ou changée met à jour `api/openapi.yaml` dans la même pull request (`CONTRIBUTING.md`).

### Exemple réel : la route de santé

`GET /api/health` est la première route codée. Elle ne touche pas la base : le service répond seul, pour qu'un incident de base ne fasse pas croire que l'API elle-même est arrêtée.

```mermaid
sequenceDiagram
    participant N as Navigateur ou surveillance
    participant R as Routes
    participant C as Contrôleur
    participant S as Service
    N->>R: GET /api/health
    R->>C: getHealth(req, res)
    C->>S: getHealthStatus()
    S-->>C: { status: 'ok' }
    C-->>N: 200 { "status": "ok" }
```

## Déroulé d'une fonctionnalité : garder un moment (F5)

Julien écoute une station de Lagos et touche « Garder ce moment ». Le moment conserve le lieu, la station, l'heure locale, le titre s'il est lisible et le thème d'entrée s'il existe.

```mermaid
sequenceDiagram
    actor J as Julien
    participant N as Interface React
    participant R as Routes et middlewares
    participant C as Contrôleur moments
    participant S as Service moments
    participant D as Accès aux données
    participant B as PostgreSQL

    J->>N: touche « Garder ce moment »
    alt pas connecté (l'interface le sait par useAuth)
        N->>N: garde { stationId, themeSlug, seenTitle } dans sessionStorage
        N-->>J: « Créez un compte pour garder ce moment »
        J->>N: crée son compte (F4) ou se connecte
        N->>N: ouvre le lecteur, relit le moment en attente
        N->>R: POST /api/moments { stationId, themeSlug?, seenTitle }, cette fois connecté
        Note over N,R: même chemin que « connecté et format valide » ci-dessous, sans ressaisie ; puis le moment en attente est effacé
    else connecté, session expirée
        N->>R: POST /api/moments { stationId, themeSlug?, seenTitle }
        R-->>N: 401 Connexion requise
        N->>N: revient au cas « pas connecté »
    else format invalide
        R-->>N: 400 Requête invalide
    else connecté et format valide
        N->>R: POST /api/moments { stationId, themeSlug?, seenTitle }
        R->>C: requête + identifiant de l'utilisateur
        C->>S: keepMoment(db, userId, { stationId, themeSlug, seenTitle })
        S->>D: findStationWithPlace(stationId)
        D->>B: SELECT station et son lieu
        B-->>D: station, statut, dernier titre classé lisible, heure de lecture, fuseau du lieu
        D-->>S: station et lieu
        alt station inconnue ou masquée, ou thème inconnu
            S-->>C: HttpError 404
            C-->>N: 404 Station introuvable (ou Thème introuvable)
        else station active (et thème trouvé)
            S->>S: titre gardé seulement s'il est lu il y a moins de 5 min (freshTitle) et égal au titre vu
            S->>D: createMoment(copies, titre, instant, fuseau du lieu)
            D->>B: INSERT INTO moments, heure locale = instant AT TIME ZONE fuseau
            B-->>D: moment enregistré
            D-->>S: moment
            S-->>C: moment
            C-->>N: 201 Créé + moment
            N-->>J: « Moment gardé »
        end
    end
```

**Les choix visibles dans ce schéma :**

- **Le titre est lu par l'API, jamais imposé par le navigateur.** Le navigateur dit seulement quel titre il affichait (`seenTitle`) ; le serveur garde son propre titre frais s'il est le même, sinon aucun. Un titre inventé n'est égal à aucun titre frais, et un morceau arrivé entre l'affichage et le toucher n'est pas attribué à l'auditeur.
- **Deux filtres protègent du faux titre.** Le relevé du titre (bloc A6) ne stocke un titre qu'après l'avoir classé lisible : sans ce tri, la règle actuelle laisserait passer 29 % de faux titres (PRD, écart n° 5). Puis le service ne garde ce titre que s'il a moins de 5 minutes. Ces deux règles métier vivent dans les services : ni la route, ni le contrôleur, ni l'accès aux données ne les connaissent.
- **Sans compte, le moment n'est pas perdu.** Le navigateur garde la station, le thème et le titre vu dans `sessionStorage` pendant l'inscription ou la connexion (y compris si la page est rechargée), puis envoie la requête et efface le moment : l'auditeur ne ressaisit rien (F5). `sessionStorage` disparaît avec l'onglet : un moment oublié ne reste pas sur l'appareil.
- **Chaque refus a son code HTTP et sa couche** : 401 et 400 à l'entrée (route et middlewares), 404 quand le service ne trouve pas la station (ou la trouve masquée) ou que le thème n'est pas dans la liste fermée, 201 quand le moment est créé.
- **L'accès aux données utilise des requêtes paramétrées** : les valeurs reçues ne sont jamais collées dans le texte SQL, ce qui protège des injections SQL.

## Tenir ce document à jour

Ce document décrit l'état réel du projet. Il est mis à jour **dans la pull request même** qui change l'un de ces éléments :

- un statut (un bloc passe de « décidé » à « codé », ou une question « à trancher » est tranchée) ;
- une couche, un middleware, une ressource de l'API ou une table ;
- un service externe ou un choix d'hébergement ;
- le déroulé d'une requête décrite ci-dessus.

Le schéma d'ensemble du `README.md` est un résumé de la vue applicative : il suit les mêmes changements. La date « État au » en tête de ce document est mise à jour à chaque fois.
