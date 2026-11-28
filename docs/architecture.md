# Architecture d'Elsewhere

État au 29 novembre 2026 (ELS-22, ELS-21, ELS-18, ELS-23 avec ses corrections après relecture, ELS-19, ELS-24, puis ELS-20 et ELS-21 partie 2). Ce document décrit Elsewhere en quatre vues, du métier à l'infrastructure, puis détaille les couches de l'API et le déroulé de deux requêtes. Il complète la section 7 du PRD (`docs/prd.md`) et **il est mis à jour dans chaque pull request qui change l'architecture** (voir la dernière section).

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
    P2["Écouter une station, passer à la suivante"]:::decide
    P3["Garder un moment<br/>(compte demandé ici seulement)"]:::decide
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

Le compte, la connexion (F4), la déconnexion de C1 et le consentement à l'inscription (C2) sont codés : l'API avec ELS-17, les écrans avec ELS-21 et ELS-18. Le remplissage du cache des stations (F9) est codé sous forme d'une commande lancée à la main (ELS-22) ; la tâche de chaque nuit viendra avec ELS-37. Les lieux avec leur heure locale et le tableau du direct (F1) sont codés (ELS-23) ; le tableau montre « titre indisponible » tant que le relevé du titre (bloc A6) n'est pas codé. L'API des moments horodatés (F5) est codée (ELS-19) : garder, lister du plus récent au plus ancien, supprimer, chacun réservé à son propriétaire ; le bouton « Garder ce moment » viendra avec ELS-26. Le passeport par pays (F6) est codé (ELS-20, ELS-21 partie 2) : une requête groupée par pays sur les moments du membre, l'écran Passeport, l'écran d'un pays et « Mes moments », avec la suppression confirmée d'un moment. L'entrée par thème (F2) est codée (ELS-24) : la liste fermée de 11 thèmes avec leur nombre de stations actives, la page des stations d'un thème, et un thème voisin proposé quand un thème est vide ; l'importation rattache les stations aux thèmes d'après leurs étiquettes Radio Browser. Les autres fonctions sont décidées, pas encore codées.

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
        N2["Écrans : lecteur<br/>(maquettes ELS-7)"]:::decide
        P20a["Écrans codés : passeport, un pays,<br/>mes moments, suppression confirmée ;<br/>privés (ELS-20)"]:::code
        N3["Lecteur audio : lit le flux<br/>de la station, sans relais"]:::decide
    end

    subgraph API["API Express : en couches"]
        direction TB
        A1["Routes · validation des entrées (400)"]:::code
        A2["Contrôleurs"]:::code
        A3["Services (logique métier) : titres,<br/>listes, admin<br/>+ droits d'accès"]:::decide
        A3b["Service des comptes : inscription,<br/>connexion, déconnexion (ELS-17)"]:::code
        A3d["Service des lieux : titre montré<br/>s'il a moins de 5 min (freshTitle),<br/>sinon null (ELS-23)"]:::code
        A3e["Service des moments : garder, lister,<br/>supprimer ; accès propriétaire (404) ;<br/>titre de moins de 5 min (ELS-19)"]:::code
        A3c["Service d'importation des stations :<br/>HTTPS seulement, hors ligne et doublons<br/>écartés, lieu et thèmes depuis les<br/>étiquettes (ELS-22, ELS-24)"]:::code
        A3f["Service des thèmes : liste, stations,<br/>voisin si thème vide (ELS-24)"]:::code
        P20b["Service du passeport : pays groupés<br/>en SQL (GROUP BY), moments d'un pays ;<br/>404 si aucun moment (ELS-20)"]:::code
        A4["Accès aux données : SQL paramétré<br/>(comptes, sessions, lieux, stations,<br/>thèmes, moments, passeport)"]:::code
        A4b["Client Radio Browser : serveurs par DNS,<br/>délai maximal (ELS-22)"]:::code
        A10["Commande npm run stations:import<br/>(ELS-22)"]:::code
        A1 --> A2 --> A3 --> A4
        A2 --> A3b --> A4
        A2 --> A3d --> A4
        A2 --> A3e --> A4
        A2 --> A3f --> A4
        A2 --> P20b --> A4
        A10 --> A3c --> A4
        A3c --> A4b
        A5["Middleware de session requireAuth :<br/>qui es-tu ? (401) ; essais limités (429)"]:::code
        A9["Erreurs centrales : 400, 404, 500"]:::code
        A6["Relevé du titre (ICY) + classification"]:::decide
        A7["Tâche nocturne de synchro<br/>(ELS-37, réutilise l'importation)"]:::decide
        A8["GET /api/health<br/>codée en couches (ELS-12)"]:::code
    end

    DB[("PostgreSQL chez Supabase<br/>9 tables + sessions,<br/>migrations 001, 002 et 003")]:::code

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
    T3["Intégration continue (GitHub Actions) :<br/>lint + tests à chaque push (ELS-14)"]:::code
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

**L'intégration continue** (`.github/workflows/ci.yml`) rejoue à chaque push, sur une machine neuve de GitHub Actions, ce qu'on lance en local : ESLint et les tests pour l'API, ESLint, les tests et la construction pour l'interface. Les tests de base visent Supabase dans un schéma jetable, avec l'adresse de la base rangée dans le secret GitHub `DATABASE_URL` ; sans ce secret, ils sont sautés. Une PR ne peut être fusionnée que si ces deux contrôles sont verts (règle de protection de `main`).

**L'hébergement** est décrit dans `render.yaml` ([ADR-0003](adr/0003-hebergement-sur-render.md)) : l'API (`elsewhere-api`, Node 24, Francfort) et l'interface (`elsewhere-web`, site statique) sont chez Render. Le navigateur ne connaît qu'une adresse, celle de l'interface : Render y transmet `/api/*` à l'API, comme Vite le fait en développement. Les deux services ne se déploient qu'après une CI verte sur `main` ; l'API lance la migration de la base à son démarrage. Adresse de préproduction : <https://elsewhere-web-ifej.onrender.com>.

## L'interface React

L'interface est servie en fichiers statiques. Elle ne parle qu'à l'API, toujours par `/api/...` à sa propre adresse, et toujours par un seul module (`api/api-client.js`). Les choix sont expliqués dans l'[ADR-0006](adr/0006-routage-et-organisation-de-l-interface.md).

```mermaid
flowchart LR
    M["main.jsx"] --> BR["BrowserRouter<br/>(adresse ↔ écran)"] --> AP["AuthProvider<br/>qui est connecté ?"] --> APP["App.jsx<br/>carte des écrans"] --> L["Layout<br/>colonne mobile + onglets"]
    L --> P["pages/ : un écran par fichier"]
    P -- "useAuth()" --> AP
    AP -- "auth-api.js" --> C["api-client.js<br/>fetch /api, erreurs communes"]
    C -- "HTTPS · JSON + cookie" --> API["API Express"]

    classDef code fill:#d3f9d8,stroke:#2b8a3e,color:#000
    class M,BR,AP,APP,L,P,C code
```

| Adresse | Écran | Maquette |
| --- | --- | --- |
| `/` | Mène aux lieux (redirection) | |
| `/lieux` | Lieux en direct : pays, heure locale mise à jour chaque minute, nombre de radios (F1) | 01 |
| `/lieux/:id` | Tableau du direct d'un lieu : chaque station avec son titre, ou « Titre indisponible » ; lieu introuvable (F1) | 02 |
| `/inscription` | Créer un compte, avec la case de consentement non cochée (C2) | 08 |
| `/connexion` | Se connecter | 09 |
| `/compte` | Mon compte : e-mail, date du consentement, déconnexion | 12 (partie) |
| `/themes` | Liste fermée des thèmes et nombre de radios | 03 |
| `/themes/:slug` | Radios du thème, ou thème vide et voisin proposé | 04, 05 |
| `/passeport` | Passeport : pays du membre et nombre de moments, privé ; lien « Tous mes moments » (F6, ELS-20) | 10 |
| `/passeport/:countryCode` | Un pays : moments du plus récent au plus ancien, suppression confirmée ; pays absent (F6) | 11 |
| `/moments` | Mes moments : tous les moments, du plus récent au plus ancien, suppression confirmée (F6) | 10, 11 |
| toute autre | Page introuvable | |

- **Qui est connecté** : au chargement, `AuthProvider` appelle `GET /api/auth/me` (200 : le membre ; 401 : personne). Le cookie de session est `HttpOnly` : seule l'API sait s'il est valide. Les écrans de compte affichent « Chargement… » jusqu'à la réponse, puis redirigent si besoin. Une réponse de `/me` arrivée après une connexion ou une inscription réussie est ignorée. L'onglet « Compte » mène au compte ou à la connexion selon la réponse.
- **Les erreurs de l'API** sont placées par `forms/form-errors.js` : un champ fautif (400, ou 409 pour l'e-mail déjà inscrit) a son message sous le champ, relié par `aria-describedby`, et reçoit le focus ; les autres (401, 429, 500, réseau coupé) s'affichent en tête du formulaire, dans une zone `role="alert"` lue par les lecteurs d'écran. Les erreurs sont vidées à chaque envoi (une erreur identique est ainsi annoncée de nouveau), et celle d'un champ disparaît dès qu'on le modifie.
- **Les écrans qui lisent l'API** (lieux, tableau du direct, passeport, un pays du passeport, mes moments) passent par le crochet `useApiData` ; les trois écrans privés l'appellent à travers `useMemberData`, qui confie un 401 à la garde `MembersOnly` : « Chargement… » annoncé (`role="status"`), puis l'erreur avec un bouton « Réessayer », ou les données. Une réponse qui arrive après un changement de lieu est ignorée. Un lieu inconnu (404) affiche « Lieu introuvable » ; une adresse qui ne contient pas que des chiffres (`/lieux/abc`, `/lieux/..`) l'affiche aussi, sans même appeler l'API. L'écran garde toujours un titre `<h1>`, y compris pendant le chargement, et lui donne le focus à l'ouverture d'un lieu : le lecteur d'écran annonce le nouvel écran.
- **L'heure locale** est calculée par le navigateur avec `Intl.DateTimeFormat` et le fuseau IANA du lieu ; elle avance au début de chaque minute, sans rappeler l'API ([ADR-0007](adr/0007-lieux-et-tableau-du-direct.md)).
- **Toucher une station ne joue rien** pour l'instant : le lecteur arrive avec ELS-25. La ligne de station (`StationRow`) n'a donc pas de bouton de lecture.
- **Les écrans privés** (passeport, un pays, mes moments) passent par `MembersOnly` : sans compte, ils ne montrent rien de privé et n'appellent pas l'API ; un message (`SignInRequired`) invite à se connecter ou à créer un compte. Une session expirée (401), à l'ouverture comme pendant une suppression, mène au même message : l'écran ou la ligne le signale par `useSessionExpired`, et la garde remplace l'écran. Le jour « dernier le … » d'un pays est celui vécu sur place (`lastLocalTime`), comme l'heure des moments. L'écran d'un pays donne le focus à son titre à l'ouverture. Une même ligne de moment (`MomentRow`) sert aux deux listes : station, lieu, heure sur place recopiée telle que le serveur l'a calculée, titre ou « Titre indisponible », thème d'entrée. La suppression se confirme dans la ligne même, sans fenêtre du navigateur ([ADR-0012](adr/0012-passeport-calcule-a-la-lecture-par-group-by.md)).
- **Le consentement** est vérifié deux fois : l'écran bloque l'envoi tant que la case n'est pas cochée, et l'API exige `consent: true` et enregistre la date, prise sur le serveur. Son texte dit seulement ce qui est gardé (l'e-mail, la date de l'accord, puis les moments et les listes) ; il parlera de l'export et de la suppression quand ELS-40 les aura codés.

```text
web/src/
├── main.jsx                  point d'entrée : routeur, état de connexion, App
├── App.jsx                   la carte des écrans (adresse → écran)
├── index.css                 styles communs, couleurs nommées des maquettes
├── api/
│   ├── api-client.js         le seul appel à fetch : /api, JSON, cookie, ApiError
│   ├── api-client.test.js
│   ├── auth-api.js           inscription, connexion, déconnexion, qui est connecté
│   ├── auth-api.test.js
│   ├── places-api.js         lieux et tableau du direct (ELS-23)
│   ├── places-api.test.js
│   ├── themes-api.js         liste des thèmes et stations d'un thème (ELS-24)
│   ├── passport-api.js       passeport et moments d'un pays (ELS-20)
│   └── moments-api.js        tous les moments, supprimer un moment (ELS-20)
├── auth/
│   ├── auth-context.js       le contexte et le crochet useAuth()
│   ├── AuthProvider.jsx      demande /api/auth/me au chargement, garde le membre
│   └── AuthProvider.test.jsx une réponse tardive de /me n'efface pas un membre qui vient d'entrer
├── components/
│   ├── Layout.jsx            mise en page commune : écran + barre d'onglets
│   ├── Layout.test.jsx       onglets selon qui est connecté, page introuvable
│   ├── TabBar.jsx            onglets Lieux, Thèmes, Passeport et Compte
│   ├── StationRow.jsx        ligne de station : nom, titre ou « Titre indisponible », lieu s'il est fourni
│   ├── StationRow.test.jsx
│   ├── LoadError.jsx         erreur de chargement et bouton « Réessayer »
│   ├── BackLink.jsx          « ← Retour »
│   ├── TextField.jsx         champ accessible : étiquette, aide, erreur
│   ├── FormAlert.jsx         erreur en tête de formulaire (role="alert")
│   ├── Icon.jsx              icônes SVG décoratives
│   ├── MembersOnly.jsx       garde des écrans privés : rien sans compte ni après un 401 (ELS-20)
│   ├── SignInRequired.jsx    message « connectez-vous », liens connexion et inscription (ELS-20)
│   ├── MomentRow.jsx         ligne de moment partagée, suppression confirmée (ELS-20)
│   └── EmptyMoments.jsx      historique vide : comment le remplir (ELS-20)
├── forms/
│   ├── form-errors.js        place une erreur de l'API sous son champ ou en tête ; focus sur le premier fautif
│   └── use-form-errors.js    état des erreurs d'un formulaire : vider, afficher, retirer celle d'un champ modifié
├── pages/
│   ├── PlacesPage.jsx        lieux en direct, heure locale (ELS-23)
│   ├── PlacesPage.test.jsx
│   ├── PlaceBoardPage.jsx    tableau du direct d'un lieu (ELS-23)
│   ├── PlaceBoardPage.test.jsx
│   ├── RegisterPage.jsx      inscription et consentement (ELS-18)
│   ├── RegisterPage.test.jsx
│   ├── LoginPage.jsx
│   ├── LoginPage.test.jsx
│   ├── AccountPage.jsx       e-mail, date du consentement, déconnexion
│   ├── AccountPage.test.jsx
│   ├── ThemesPage.jsx        liste des thèmes et nombre de radios (ELS-24)
│   ├── ThemesPage.test.jsx
│   ├── ThemePage.jsx         radios d'un thème ; thème vide, voisin, inconnu (ELS-24)
│   ├── ThemePage.test.jsx    dont le thème vide et son voisin, preuve du ticket
│   ├── theme-text.js         textes des thèmes : « 3 radios », « d'afrobeats », « à Accra et à Lagos »
│   ├── theme-text.test.js
│   ├── PassportPage.jsx      pays du passeport et nombre de moments (ELS-20)
│   ├── PassportPage.test.jsx
│   ├── PassportCountryPage.jsx   moments d'un pays, suppression confirmée (ELS-20)
│   ├── PassportCountryPage.test.jsx
│   ├── MomentsPage.jsx       tous les moments du membre (ELS-21 partie 2)
│   ├── MomentsPage.test.jsx
│   ├── passport-text.js      textes du passeport : « 3 moments »
│   ├── passport-text.test.js
│   └── NotFoundPage.jsx
├── hooks/
│   ├── use-api-data.js       crochet : chargement, erreur avec nouvel essai, données ; réponse en retard ignorée
│   ├── use-api-data.test.js
│   ├── use-member-data.js    useApiData des écrans privés : un 401 part à MembersOnly (ELS-20)
│   ├── use-session-expired.js   signal « session expirée » fourni par MembersOnly (ELS-20)
│   └── use-removable-moments.js moments retirés de la liste après suppression (ELS-20)
├── time/
│   ├── local-time.js         heure d'un fuseau IANA, « 21 h 58 »
│   ├── local-time.test.js
│   ├── place-summary.js      « 21 h 58 · 7 radios en direct », commun aux deux écrans
│   ├── place-summary.test.js
│   ├── use-current-minute.js crochet : l'instant présent, renouvelé chaque minute
│   ├── use-current-minute.test.js
│   ├── moment-time.js        heure et jour sur place d'un moment, « 28 novembre 2026 à 21 h 30 », sans fuseau (ELS-20)
│   ├── moment-time.test.js
│   ├── long-date.js          la seule date longue, « 28 novembre 2026 » (compte, moments)
│   └── long-date.test.js
├── test-setup.js             préparation de Vitest (jsdom, nettoyage)
└── test-utils.jsx            outils des tests : fausse API, application en mémoire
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

**Style des nouveaux services** (depuis ELS-19, `moments-service.js`) : chaque fonction reçoit en dernier argument un objet facultatif `{ repositories, now }`, que l'application n'envoie jamais (elle utilise alors les vrais repositories et l'heure réelle) et qu'un test remplit avec des repositories simulés et une heure fixe, pour vérifier les règles métier sans base ; `auth-service.js`, plus ancien, ne suit pas encore ce style.

### Arborescence

```text
api/src/
├── server.js                 crée le pool de la base et démarre l'API sur un port
├── app.js                    createApp({ db }) : crée l'application, range le pool, branche les routes sous /api
├── routes/
│   ├── index.js              rassemble les routes de chaque ressource
│   ├── health-routes.js
│   ├── auth-routes.js        /api/auth : inscription, connexion, déconnexion, me
│   ├── auth-routes.test.js   les comptes de bout en bout, dont les tests de sécurité
│   ├── places-routes.js      /api/places : lieux et tableau du direct, publics (ELS-23)
│   ├── places-routes.test.js titre récent ou null, station masquée absente, 404, 400
│   ├── moments-routes.js     /api/moments : garder, lister, supprimer (session exigée)
│   ├── moments-routes.test.js   les moments de bout en bout : 401, 400, 404, un membre B face aux moments de A
│   ├── themes-routes.js      /api/themes : liste et stations d'un thème, publiques (ELS-24)
│   ├── themes-routes.test.js thème vide et voisin, chaîne de voisins, 404, 400
│   ├── passport-routes.js    /api/passport : pays et moments d'un pays (session exigée, ELS-20)
│   └── passport-routes.test.js   401, 400, 404, ordre des pays, un membre B face au passeport de A
├── middlewares/
│   ├── validate.js           vérifie params, query et body avec un schéma Zod (400)
│   ├── validate.test.js
│   ├── require-auth.js       session valide exigée, sinon 401 ; range le membre dans req.user
│   ├── login-rate-limit.js   au-delà de 10 échecs de connexion par e-mail en 15 min : 429
│   ├── not-found.js          route inconnue sous /api (404)
│   ├── error-handler.js      gestion d'erreurs centrale, branchée en dernier
│   └── error-handler.test.js
├── errors/
│   └── http-error.js         erreur prévue, qui porte son code HTTP
├── config/
│   ├── zod.js                Zod réglé en français ; tout schéma importe z d'ici
│   ├── session.js            durée de la session, nom et options du cookie
│   ├── starting-places.js    les 6 lieux de départ, leur fuseau et leurs alias (ELS-22)
│   ├── starting-places.test.js
│   └── themes.js             les 11 thèmes : nom, étiquettes Radio Browser, voisin (ELS-24)
├── controllers/
│   ├── health-controller.js
│   ├── auth-controller.js    pose et efface le cookie de session
│   ├── places-controller.js  lieux et tableau du direct
│   ├── moments-controller.js lit req.user, répond 201, 200 ou 204
│   ├── themes-controller.js  liste des thèmes et stations d'un thème (ELS-24)
│   └── passport-controller.js   lit req.user, répond 200 (ELS-20)
├── services/
│   ├── health-service.js
│   ├── health-service.test.js   test du service seul, sans serveur
│   ├── auth-service.js       règles des comptes, jeton de session et son empreinte
│   ├── password-hashing.js   hachage Argon2id des mots de passe, 4 calculs à la fois au plus
│   ├── password-hashing.test.js
│   ├── limit-concurrency.js  file d'attente : au plus N tâches asynchrones en même temps
│   ├── limit-concurrency.test.js
│   ├── station-selection.js  règles du tri des stations : lieu, hors ligne, HTTPS, doublons
│   ├── station-selection.test.js   sur des stations simulées, sans base ni réseau
│   ├── fresh-title.js        règle « jamais de faux titre » : titre de moins de 5 min, sinon null
│   ├── fresh-title.test.js
│   ├── places-service.js     lieux, et tableau du direct filtré par freshTitle (ELS-23)
│   ├── places-service.test.js   repositories simulés : titre récent, vieux titre, lieu inconnu
│   ├── stations-import-service.js   annuaire → tri → base, en une transaction
│   ├── stations-import-service.test.js   annuaire simulé : en erreur, trop lent, 2e importation
│   ├── moments-service.js    garder, lister, supprimer un moment ; copies, titre, instant ; 404
│   ├── moments-service.test.js   sur des repositories simulés, sans base
│   ├── theme-rules.js        étiquettes → thèmes, voisin d'un thème vide (module pur)
│   ├── theme-rules.test.js
│   ├── themes-service.js     liste, stations actives, titres frais, voisin (ELS-24)
│   ├── themes-service.test.js   base simulée : le compte par thème n'est lu que pour un thème vide
│   ├── passport-service.js   passeport du membre, moments d'un pays ; 404 si aucun (ELS-20)
│   └── passport-service.test.js   sur des repositories simulés, sans base
├── clients/
│   ├── radio-browser-client.js   l'annuaire Radio Browser : serveurs par DNS, délai, User-Agent
│   └── radio-browser-client.test.js   faux fetch et faux DNS : aucun appel réseau
├── commands/
│   ├── import-stations.js    npm run stations:import : lance l'importation, affiche le rapport
│   └── import-stations.test.js
├── repositories/
│   ├── users-repository.js   comptes : créer, chercher par e-mail (SQL paramétré)
│   ├── users-repository.test.js   dont la preuve contre l'injection SQL
│   ├── sessions-repository.js   sessions : créer, retrouver le membre, supprimer
│   ├── sessions-repository.test.js
│   ├── places-repository.js  lieux : créer ou mettre à jour (ON CONFLICT), lister ceux qui ont des stations actives, lire un lieu
│   ├── places-repository.test.js
│   ├── stations-repository.js   stations : insérer ou mettre à jour sans doublon (ON CONFLICT), lire les actives d'un lieu, lire une station et son lieu
│   ├── stations-repository.test.js
│   ├── themes-repository.js     thèmes : compte et stations actives, liens station ↔ thème (ELS-24), lire un thème par son identifiant (ELS-19)
│   ├── themes-repository.test.js
│   ├── moments-repository.js moments : créer (heure locale par AT TIME ZONE), lister, supprimer, toujours filtrés par membre
│   ├── moments-repository.test.js   dont l'heure d'été, l'accès d'un autre membre et la clé étrangère nommée
│   ├── passport-repository.js   passeport : pays groupés (GROUP BY), moments d'un pays, toujours filtrés par membre (ELS-20)
│   └── passport-repository.test.js   ordre, nom le plus récent, passeport vide, un membre B face à A
├── db/
│   ├── pool.js               connexion à PostgreSQL (réserve de connexions, TLS vérifié)
│   ├── pool.test.js
│   ├── migrate.js            applique les migrations dans l'ordre (npm run db:migrate)
│   ├── transaction.js        withTransaction : plusieurs écritures en tout ou rien
│   ├── transaction.test.js
│   ├── migrations/
│   │   ├── 001_initial_schema.sql   les 9 tables, contraintes, index, déclencheur, RLS
│   │   ├── 002_sessions.sql      la table des sessions de connexion (ELS-17)
│   │   └── 003_themes.sql        les thèmes fermés d'Elsewhere (ELS-24)
│   ├── postgres-error-codes.js   noms des codes d'erreur de PostgreSQL (23505…)
│   ├── schema.test.js        les 10 tables et les contraintes du modèle
│   └── start-database-for-tests.js  schéma jetable pour chaque fichier de test
├── app.test.js               l'application assemblée : santé, 404, 400, 413, 415
└── start-app-for-tests.js    outils des tests (port libre, envoi de JSON et de cookies)
```

Chaque ressource (santé, stations, moments…) a un fichier dans chaque couche, nommé `<ressource>-<couche>.js`, en kebab-case comme le veut `CONTRIBUTING.md`.

Deux dossiers ne sont pas des couches de requête HTTP :

- `clients/` appartient à la couche d'accès aux données, mais pour une source extérieure : un client sait parler à un service du dehors (ici Radio Browser) et ne décide d'aucune règle métier ;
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
| Erreur prévue d'un service (`HttpError`) : identifiants faux, e-mail déjà inscrit, station ou moment introuvable… | son code (401, 404, 409…) | son message |
| Route inconnue sous `/api` | 404 | Ressource introuvable |
| Erreur imprévue, y compris un code 4xx posé par une autre bibliothèque | 500 | Erreur interne du serveur |

**Une erreur imprévue ne laisse rien fuiter.** Son détail (message technique, pile d'appels, adresse de la base) part seulement dans les journaux du serveur : le client ne reçoit que le message générique, qui ne donne aucune prise à un attaquant. Une `HttpError` 5xx lancée par un service est montrée telle quelle, mais aussi journalisée.

**Limites connues.** Le compteur des échecs de connexion vit dans la mémoire du serveur : il repart à zéro au redémarrage. L'inscription n'est pas encore limitée en nombre (à revoir avec ELS-42). Hors de `/api`, Express répond encore avec sa page HTML par défaut : l'interface est servie à part, par le site statique de Render (ELS-15). Si une réponse a déjà commencé à partir quand une erreur survient, on ne peut plus la changer : Express coupe la connexion.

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
| `GET /api/themes/:slug/stations` | `validate` (forme du slug) | 200 `{ theme, stations, neighbor }` ; 400 si le slug est mal formé ; 404 s'il n'est pas dans la liste |

- **La liste vit dans `config/themes.js`** (nom, étiquettes Radio Browser, voisin) ; la migration 003 n'écrit en base que le slug et le nom. Un test vérifie que les deux restent identiques.
- **Seules les stations actives** sont comptées et montrées, avec leur lieu. Le titre passe par `freshTitle` : lu il y a moins de 5 minutes, sinon `null` (« titre indisponible »).
- **Thème vide** : `stations` est vide et `neighbor` donne le voisin qui a des stations (le voisin, sinon le voisin du voisin, sans boucler), ou `null` si aucun n'en a. Jamais une station au hasard.
- **L'importation rattache les thèmes** : une station porte un thème si l'une de ses étiquettes est exactement l'une de celles du thème, sans tenir compte des majuscules, des espaces autour ni de la façon d'écrire un accent (normalisation Unicode NFC). Les liens sont remplacés dans la même transaction que les stations : une station dont les étiquettes changent perd les thèmes qui ne s'appliquent plus.
- **Les écrans** comptent les radios du thème, sans dire qu'elles le jouent en ce moment.

### Moments (ELS-19)

Les moments (F5) sont codés dans l'API ; « Mes moments » et le passeport les affichent (ELS-20, ELS-21 partie 2, voir plus bas), le bouton « Garder ce moment » viendra avec ELS-26. Les choix sont expliqués dans l'[ADR-0009](adr/0009-moments-acces-proprietaire-et-valeurs-calculees-par-le-serveur.md).

| Route | Middlewares | Réponse |
| --- | --- | --- |
| `POST /api/moments` `{ stationId, themeId? }` | `requireAuth`, `validate` | 201 `{ moment }` ; 404 si la station n'existe pas ou est masquée, ou si le thème n'existe pas |
| `GET /api/moments` | `requireAuth` | 200 `{ moments }` : ceux du membre connecté, du plus récent au plus ancien |
| `DELETE /api/moments/:id` | `requireAuth`, `validate` | 204 ; 404 si le moment n'existe pas **ou appartient à un autre membre** |

Un moment renvoyé : `id`, `stationId`, `themeId`, `stationName`, `placeName`, `countryCode`, `countryName`, `themeName`, `trackTitle` (`null` = « titre indisponible »), `keptAt` (instant en UTC) et `localTime` (heure sur place, sans fuseau : `2026-11-28T21:30:00`). Jamais `user_id`.

- **L'accès propriétaire est dans le SQL** : le repository filtre toujours par `user_id`, y compris dans le `DELETE` lui-même. Le service transforme « rien supprimé » en 404.
- **Le même 404 pour « absent » et « pas à toi »** : un 403 révélerait qu'un moment porte ce numéro.
- **Une station ou un thème supprimés entre leur lecture et l'enregistrement** (course rare) : la clé étrangère refuse le moment (code PostgreSQL 23503) et le service répond le même 404 qu'un identifiant inconnu, au lieu d'une erreur 500.
- **Le navigateur n'envoie que des identifiants.** Les copies, le titre (`freshTitle` : moins de 5 minutes, sinon `null`) et l'instant sont pris par le serveur. L'heure locale est calculée par PostgreSQL avec le fuseau du lieu (`AT TIME ZONE`), heure d'été comprise.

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

La commande `npm run stations:import` (depuis `api/`) remplit le cache des stations pour les lieux de `config/starting-places.js`. Elle n'a pas de route HTTP : elle est lancée à la main, et la tâche de chaque nuit (ELS-37) appellera le même service. Les choix sont expliqués dans l'[ADR-0005](adr/0005-importation-des-stations-depuis-radio-browser.md).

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
- **L'annuaire est joint sans serveur codé en dur** : la liste vient du DNS ; si elle est vide ou si le DNS échoue, le client se replie sur `all.api.radio-browser.info`, le nom officiel qui répartit les demandes.
- **Une station est rattachée à un lieu par alias, « la région d'abord, sinon le nom »** : si son champ libre `state` est rempli, il doit contenir l'un des alias du lieu ; s'il est vide, c'est le nom de la station qui doit en contenir un. Toujours dans le pays du lieu, sans tenir compte des majuscules ni des accents. Sinon elle est écartée comme « lieu inconnu », comptée par pays. Un `state` rempli qui ne correspond pas n'est jamais rattrapé par le nom.
- **Pas de doublon** : à l'intérieur d'une importation (même identifiant, même flux, même nom dans un lieu), et d'une importation à l'autre (`ON CONFLICT (external_id)`).
- **Une station masquée par un admin le reste** : l'importation ne touche jamais au statut.
- **Limites connues** : une station qui disparaît de l'annuaire reste dans le cache jusqu'à la synchro de chaque nuit (ELS-37). Le repli sur le nom peut rattacher par erreur une station sans région dont le nom cite une ville où elle n'émet pas ; elle reste dans le bon pays.

### Lieux et tableau du direct (ELS-23)

Les deux routes des lieux sont **publiques** : pas de `requireAuth`, on écoute sans compte (F1). Les choix sont expliqués dans l'[ADR-0007](adr/0007-lieux-et-tableau-du-direct.md).

| Route | Middlewares | Réponse |
| --- | --- | --- |
| `GET /api/places` | | 200 `{ places: [{ id, name, countryCode, countryName, timezone, stationCount }] }` : les lieux qui ont au moins une station active, triés par nom |
| `GET /api/places/:id/stations` | `validate` (id : chiffres seulement, entier positif) | 200 `{ place, stations: [{ id, name, streamUrl, homepageUrl, title }] }` ; 404 lieu introuvable ; 400 identifiant invalide |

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

- **Une station masquée n'est jamais renvoyée**, et elle ne compte pas dans `stationCount`. Un lieu sans station active n'apparaît pas dans la liste.
- **La règle des 5 minutes n'existe qu'une fois**, dans `services/fresh-title.js`, partagée avec les moments (ELS-19). Le titre brut et son heure de lecture ne quittent jamais l'API : seul `title` part au client.
- **Personne n'écrit encore `last_title`** : le relevé du titre (bloc A6) n'a pas de ticket. Le tableau montre donc « titre indisponible » partout, et les tests prouvent qu'un titre récent serait affiché.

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
    N->>R: POST /api/moments { stationId, themeId? }
    alt pas connecté
        R-->>N: 401 Connexion requise
        N->>N: garde { stationId, themeId } en mémoire
        N-->>J: « Crée ton compte pour garder ce moment »
        J->>N: crée son compte (F4)
        N->>R: POST /api/moments { stationId, themeId? }, cette fois connecté
        Note over N,R: même chemin que « connecté et format valide » ci-dessous, sans ressaisie
    else format invalide
        R-->>N: 400 Requête invalide
    else connecté et format valide
        R->>C: requête + identifiant de l'utilisateur
        C->>S: keepMoment(db, userId, { stationId, themeId })
        S->>D: findStationWithPlace(stationId)
        D->>B: SELECT station et son lieu
        B-->>D: station, statut, dernier titre classé lisible, heure de lecture, fuseau du lieu
        D-->>S: station et lieu
        alt station inconnue ou masquée, ou thème inconnu
            S-->>C: HttpError 404
            C-->>N: 404 Station introuvable (ou Thème introuvable)
        else station active (et thème trouvé)
            S->>S: titre gardé seulement s'il est lu il y a moins de 5 min (freshTitle)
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

- **Le titre est lu par l'API, jamais envoyé par le navigateur.** Le navigateur n'envoie que l'identifiant de la station. Sinon, n'importe qui pourrait enregistrer un titre inventé, ce qui contredirait la règle « jamais de faux titre ».
- **Deux filtres protègent du faux titre.** Le relevé du titre (bloc A6) ne stocke un titre qu'après l'avoir classé lisible : sans ce tri, la règle actuelle laisserait passer 29 % de faux titres (PRD, écart n° 5). Puis le service ne garde ce titre que s'il a moins de 5 minutes. Ces deux règles métier vivent dans les services : ni la route, ni le contrôleur, ni l'accès aux données ne les connaissent.
- **Sans compte, le moment n'est pas perdu.** Le navigateur garde la station et le thème pendant l'inscription, puis renvoie la même requête : l'auditeur ne ressaisit rien (F5).
- **Chaque refus a son code HTTP et sa couche** : 401 et 400 à l'entrée (route et middlewares), 404 quand le service ne trouve pas la station (ou la trouve masquée) ou le thème, 201 quand le moment est créé.
- **L'accès aux données utilise des requêtes paramétrées** : les valeurs reçues ne sont jamais collées dans le texte SQL, ce qui protège des injections SQL.

**À préciser plus tard :**

- Où le navigateur garde le moment en attente pendant l'inscription (mémoire de la page ou stockage local) sera décidé avec la story F5.

## Tenir ce document à jour

Ce document décrit l'état réel du projet. Il est mis à jour **dans la pull request même** qui change l'un de ces éléments :

- un statut (un bloc passe de « décidé » à « codé », ou une question « à trancher » est tranchée) ;
- une couche, un middleware, une ressource de l'API ou une table ;
- un service externe ou un choix d'hébergement ;
- le déroulé d'une requête décrite ci-dessus.

Le schéma d'ensemble du `README.md` est un résumé de la vue applicative : il suit les mêmes changements. La date « État au » en tête de ce document est mise à jour à chaque fois.
