# ADR-0019 : la capitale de chaque pays devient un lieu, tirée de Natural Earth ; la carte passe en points, et « Surprends-moi » tire par l'API

Date : 29 novembre 2026 (ELS-70). Statut : accepté ; sur ordinateur, la carte en points est remplacée par l'[ADR-0027](0027-carte-atlas-cliquable-projection-regroupement-et-son-dans-le-clic.md) (ELS-98, 1er décembre 2026) : la carte Atlas en pointillé, une ville par point et des points groupés à moins de 12 px à l'écran (au lieu d'un point par case de la grille), un seul arrêt de Tab et les flèches (au lieu de points hors de l'ordre de tabulation). Le tirage de « Surprends-moi » par l'API et la capitale de chaque pays sont gardés. Le bouton « Surprends-moi » est remplacé par « Ailleurs » (ELS-100) et retiré de sous la carte par ELS-99 ; le tirage par l'API (`GET /api/places/random`) est gardé, pour « Ailleurs ».

## Contexte

Elsewhere n'avait que six lieux (`api/src/config/starting-places.js`), choisis à la main : Dakar, Lagos, Accra, Bogotá, Istanbul, Lisbonne. Les thèmes étaient presque vides (Afrobeats 0 station, Highlife, Cumbia, Jazz et Fado à 1). Gabriel demande le 29/11/2026 : « ajoute au minimum la capitale de chaque pays ». C'est une **exception au gel des fonctionnalités**, décidée par lui le même jour (`docs/prd.md`, écarts connus n° 10 ; `CONTRIBUTING.md`, section « Gel »).

Contraintes : jamais de donnée écrite de mémoire (la liste vient d'une source ouverte, citée avec sa licence) ; aucun téléchargement pendant l'importation ni pendant les tests ; la règle de rattachement « la région d'abord, sinon le nom » ([ADR-0005](0005-importation-des-stations-depuis-radio-browser.md)) reste la même ; Radio Browser est un service communautaire, à ménager ; avec environ 200 lieux, la carte, les menus et « Surprends-moi » de la version ordinateur ([ADR-0017](0017-carte-des-lieux-sur-ordinateur-et-entree-a-chaque-visite.md)) doivent rester lisibles et sobres.

## Décision

### 1. Deux sources du domaine public, un script, un fichier versionné

- **La liste, les noms et la position** viennent de **Natural Earth**, « populated places » à l'échelle 1:10m, version 5.1.2 (domaine public, comme la carte en pixels) : `ne_10m_populated_places.geojson`. Champs lus : `FEATURECLA`, `ADM0CAP`, `CAPALT`, `ISO_A2` (code pays ISO à deux lettres), `NAME`, `NAMEPAR` (nom local quand il diffère), `NAME_EN`, `NAME_FR`, `ADM1NAME` (région), `LATITUDE`, `LONGITUDE`, `POP_MAX`.
- **Le fuseau** vient de **`zone.tab`, de la base des fuseaux horaires de l'IANA** (tzdata 2026f, domaine public). Le champ `TIMEZONE` de Natural Earth n'est pas fiable : Lagos y est en « Europe/Athens », Colombo et Santiago en « America/Sao_Paulo », et il est vide pour Moscou, Damas, Tripoli ou Sanaa. Pour chaque capitale, on prend, parmi les fuseaux de son pays dans `zone.tab`, celui dont la ville de référence est la plus proche (Washington → America/New_York, Canberra → Australia/Sydney), puis la table des corrections écrites s'applique (Astana, voir plus bas). Un test vérifie que chaque fuseau est accepté par `Intl.DateTimeFormat`.
- **Le nom du pays** en français vient d'`Intl.DisplayNames('fr', { type: 'region' })` (données CLDR livrées avec Node), jamais écrit à la main. **Le nom de la ville** est `NAME_FR` s'il existe, sinon `NAME`.
- **La position** est arrondie à deux décimales, comme celle des six lieux.
- **Le script** `api/scripts/build-capitals.js` est lancé à la main, avec les deux fichiers en argument (comme `web/scripts/build-pixel-art.js`) ; il écrit `api/src/config/capitals.js`, versionné, et affiche un rapport chiffré. L'importation et les tests ne lisent que ce fichier. Le script est testé sur un extrait des deux sources rangé dans `api/scripts/fixtures/` (16 lieux, 12 fuseaux).
- **GeoNames n'est pas utilisé pour les capitales.** Il l'était déjà pour la position des six lieux (ELS-80, CC BY 4.0) : son attribution est ajoutée au `README.md` et à `docs/donnees.md`, qui ne la portaient pas.

### 2. La règle de capitale : celle de la source, écrite

Une capitale est un lieu de Natural Earth marqué `FEATURECLA = "Admin-0 capital"` (et non « Admin-0 capital alt ») avec `CAPALT = 0` (pas une capitale secondaire). S'il en reste plusieurs dans un pays : d'abord celle que la source marque `ADM0CAP = 1`, puis la plus peuplée (`POP_MAX`), puis la première par nom. Résultat sur la version 5.1.2 : **194 capitales**, un lieu par pays.

| Cas | Ce que dit la source | Lieu gardé |
| --- | --- | --- |
| Bolivie | Sucre et La Paz, toutes deux capitales | La Paz (la plus peuplée) |
| Afrique du Sud | Pretoria et Bloemfontein capitales ; Le Cap capitale secondaire ; Johannesburg sans `ADM0CAP` | Pretoria (la plus peuplée) |
| Birmanie | Naypyidaw `ADM0CAP = 1`, Yangon sans | Naypyidaw |
| Côte d'Ivoire | Yamoussoukro capitale secondaire (`CAPALT = 1`) | Abidjan |
| Bénin | Cotonou `ADM0CAP = 1`, Porto-Novo capitale secondaire | Cotonou |
| Tanzanie, Pays-Bas, Malaisie, Sri Lanka, Philippines, Chili, Eswatini, Japon, Maroc | une capitale secondaire chacun (Dodoma, La Haye, Putrajaya, Sri Jayawardenepura Kotte, Baguio, Valparaíso, Lobamba, Kyoto, Laâyoune) | Dar es Salam, Amsterdam, Kuala Lumpur, Colombo, Manille, Santiago, Mbabane, Tokyo, Rabat |
| Soudan du Sud | Juba, seule capitale du pays, sans `ADM0CAP` (oubli de la source) | Djouba |
| Israël | Jérusalem (statut contesté) | Jérusalem, comme la source |
| Nigeria, Turquie | Abuja, Ankara | Abuja et Ankara s'ajoutent ; Lagos et Istanbul restent |

**Écartés, et comptés par le script (55).** La liste des pays de référence est celle des codes de `zone.tab` (tous les codes ISO 3166 qui ont un fuseau, territoires compris) : ainsi un pays **absent** de Natural Earth est compté, au lieu d'être oublié. Le script nomme chaque code sans capitale retenue, avec sa raison (relecture de la PR #53) :

- **sans code pays ISO dans la source** (`-99`), 2 : Pristina (Kosovo), Hargeisa (Somaliland) ;
- **seulement une capitale secondaire**, 1 : Sahara occidental (Bir Lehlou) ;
- **seulement une capitale de région** (la source les range sous un autre pays), 18 : **Territoires palestiniens (Ramallah, Gaza City)**, Samoa américaines, Aruba, Îles Åland, Bermudes, Curaçao, Îles Malouines, Gibraltar, Groenland, Guam, Hong Kong, Île de Man, Îles Caïmans, Macao, Nouvelle-Calédonie, Polynésie française, Svalbard et Jan Mayen, Îles Turques-et-Caïques ;
- **aucune capitale de pays dans la source** (des villes, aucune capitale), 12 : Antarctique, Îles Cook, Îles Féroé, Guyane française, Guadeloupe, Géorgie du Sud, Îles Mariannes du Nord, Martinique, Porto Rico, La Réunion, Îles Vierges des États-Unis, Mayotte ;
- **absent de la source**, 22 : **Nauru**, Anguilla, Saint-Barthélemy, Pays-Bas caribéens, Îles Cocos, Île Christmas, Guernesey, Territoire britannique de l'océan Indien, Jersey, Saint-Martin, Montserrat, Île Norfolk, Niue, Saint-Pierre-et-Miquelon, Îles Pitcairn, Sainte-Hélène, Saint-Martin (partie néerlandaise), Terres australes françaises, Tokelau, Îles mineures éloignées des États-Unis, Îles Vierges britanniques, Wallis-et-Futuna.

Parmi eux, deux États sont absents d'Elsewhere à cause de la source : **la Palestine** et **Nauru**. On ne les ajoute pas à la main (jamais de donnée écrite de mémoire) ; une autre version de la source, ou une autre source citée, pourra les apporter.

**Corrections écrites** (`CORRECTIONS` dans le script) : une petite table, par code pays, appliquée **après** la règle générale, chacune avec sa raison et testée. Elle ne contient qu'une ligne : **Kazakhstan**, nom « Astana » (la ville a repris ce nom en 2022 ; Natural Earth 5.1.2 dit encore « Noursoultan ») et fuseau `Asia/Almaty` (« most of Kazakhstan » dans `zone.tab`), là où la règle « fuseau le plus proche » donnait `Asia/Qostanay`, qui ne couvre que la région de Qostanay. Les anciens noms restent des alias. Vérifié pour les 26 capitales des pays à plusieurs fuseaux (comparées à la ligne de `zone.tab` qui couvre la capitale ou « most of ») : seul le Kazakhstan était faux.

### 3. Les alias : nom local, anglais et français, avec trois garde-fous

Les alias d'une capitale sont `NAME`, `NAMEPAR`, `NAME_EN` et `NAME_FR`, sans doublon (accents et majuscules ignorés). La règle de rattachement ne change pas. Sont écartés, par une règle testée :

1. **toujours**, un alias de **moins de 4 lettres**, ou égal à un **mot courant des noms de stations** (« Radio », « City », « Music », « Love », « Hits », « Gold », « Star », « Live », « Online ») : il rattacherait n'importe quelle station du pays ;
2. **un alias ambigu, sauf s'il ne reste rien d'autre** : le **nom du pays** (« Panama » pour Panama City, « Koweït ») ou le **nom d'une autre région du pays** d'après `ADM1NAME` (« Washington » est aussi l'État de Washington ; « Mexico », l'État de México). Pour une cité-État (Singapour, Monaco, Luxembourg), la ville est le pays : son nom reste. Pour Wellington, que la source range dans une autre région que celle qui porte son nom, « Wellington » reste aussi.

`NAMEALT` n'est pas lu : il contient des noms tronqués ou abîmés (« H », « Ciudad de M », « El Djazacr »).

**La liste des lieux** (`STARTING_PLACES`) réunit les six lieux choisis, d'abord et tels quels (« Lisbonne », « Bogotá », leurs alias), puis chaque capitale qui n'est pas déjà l'un d'eux : une capitale est « déjà là » si un lieu choisi du même pays partage l'un de ses alias (`mergePlaces`). Dakar, Accra, Bogotá et Lisbonne ne sont donc présentes qu'une fois : **196 lieux** en tout.

**Pas de migration** : `places` a déjà la contrainte `UNIQUE (country_code, name)` sur laquelle s'appuie `upsertPlace`, et ses colonnes suffisent. Les nouveaux lieux reçoivent leur position par l'importation.

### 4. L'importation : trois pays à la fois, une pause si l'annuaire la demande

- **Une requête par pays**, comme avant, mais **trois à la fois au plus** (`limitConcurrency`, l'outil déjà utilisé pour le hachage des mots de passe) : 194 pays l'un après l'autre prendraient plusieurs minutes. L'ordre des pays est gardé. Tout est lu avant d'écrire, en une transaction (ADR-0005, inchangé) ; un pays en panne fait échouer l'importation entière, sans rien écrire.
- **Toutes les stations du pays** : la requête demande `limit=100000`. Sans limite écrite, les serveurs de Radio Browser s'arrêtent à 1 000 stations : la France, l'Italie et les États-Unis étaient coupés (2 837, 1 624 et 7 272 stations en réalité, mesuré le 29/11/2026). Défaut trouvé en route, corrigé avec un test.
- **Une pause si l'annuaire la demande** : une réponse 429 (ou 503) avec l'en-tête `Retry-After` en secondes fait attendre le client le temps demandé (60 s au plus), puis redemander une seule fois au même serveur ; s'il refuse encore, on passe au serveur suivant. `User-Agent` générique, inchangé.
- **Le rapport** commence par un bilan : pays demandés, lieux avec au moins une station, stations gardées ; puis la liste des lieux restés sans station.
- **Mesure du 29/11/2026, sur un schéma jetable** (jamais sur les vraies tables) : 194 pays demandés, **138 lieux sur 196 avec au moins une station**, **2 618 stations gardées**, 49 911 écartées, en 20 secondes. Thèmes : Afrobeats 5, Highlife 2, Salsa 24, Cumbia 10, Vallenato 3, Reggaeton 11, Arabesk 3, Türkü 2, Jazz 119, Rock 144, Fado 1 (avant : Afrobeats 0, Highlife, Cumbia, Jazz et Fado à 1).
- **Un lieu sans station** reste en base, mais n'apparaît nulle part : `GET /api/places` ne renvoie que les lieux qui ont une station active (jointure, ELS-23), ce que vérifie un test HTTP.

### 5. L'ordre des lieux : par pays, en français

`GET /api/places` trie maintenant par **nom de pays en français, puis par nom de lieu**, avec `Intl.Collator('fr')` dans le service (« Égypte » se range à E ; l'ordre de la base mettrait les lettres accentuées après Z). Le tri est fait une fois par l'API : ni le téléphone ni l'ordinateur ne trient au rendu. Sur téléphone, la liste reste la même (titres, drapeaux, heure). Dans le menu « Lieu » de l'ordinateur, chaque option commence par le pays : « Nigeria — Abuja » ; une lettre tapée saute au premier pays qui commence par elle. **Pas de groupes par continent** : la source ne donne pas le continent, et le déduire du fuseau (« Atlantic/Cape_Verde », « Indian/Mauritius ») serait faux.

### 6. La carte dense : un point par case, des ondes seulement sur le lieu choisi et au survol

Deux cents antennes de 26 × 34 px se chevaucheraient (Europe, Afrique de l'Ouest, Caraïbes). Désormais :

- **Chaque lieu tombe dans la case de la grille** de la carte (120 × 46 cases de 3°, `map/world-map-grid.js`, la même que le dessin) ; **les lieux d'une même case forment un seul point**, au centre de la case (`map/map-markers.js`, `placeDots`). Le bouton d'un point fait **exactement une case** (1/120 de la largeur de la carte) : deux points ne peuvent jamais se chevaucher, à toutes les largeurs. Le carré visible est bleu foncé, cerné de blanc, pour se détacher des bleus clairs de la carte.
- **Les ondes animées** n'apparaissent que **sur le lieu choisi** et **sur le point survolé**, dont le point se remplit. **Mise à jour du 29/11/2026 (ELS-83, choix de Gabriel : « juste le point et son animation »)** : le mât en pixels et sa lumière sont retirés ; il reste le point et deux anneaux d'ondes centrés sur lui, qui laissent toujours passer la souris (on peut survoler un point voisin, même en Europe). La bulle est posée au-dessus du point, assez haut pour laisser voir les ondes ; un pont invisible d'une case de large les relie, pour que la souris monte du point à la bulle sans la fermer.
- **Un point qui réunit plusieurs lieux** s'appelle « Choisir Lagos, Nigeria (et 1 autre lieu ici) » ; sa bulle les nomme tous ; un clic **choisit le premier** (dans l'ordre de l'API) et remplit le menu ; les autres se choisissent dans le menu.
- **La bulle** (nom, heure locale, nombre de radios) s'ouvre au survol et se ferme avec Échap sans bouger la souris (WCAG 1.4.13). Elle n'existe que pendant le survol : l'heure de 200 lieux n'est pas recalculée chaque minute pour rien. Les points sont mémorisés (`memo`) : survoler un point ne redessine que lui.
- **Accessibilité, choix écrit ici** : avec environ 200 lieux, **le menu « Lieu » est le chemin clavier principal**. Les points **sortent de l'ordre de tabulation** (`tabIndex = -1`) : sinon il faudrait 200 appuis sur Tab pour atteindre les menus. Ils sont plus petits que 24 × 24 px, ce que permet l'exception **« équivalent »** du critère **WCAG 2.5.8** : le menu « Lieu », sur la même page, offre exactement le même choix. Les points restent des boutons nommés, avec `aria-pressed`, pour un lecteur d'écran. Avec `prefers-reduced-motion`, les ondes ne bougent pas.
- **Le calcul d'écartement de Lagos et Accra** (ELS-80) est retiré : il ne sert plus.
- Les drapeaux en pixels restent ceux des six pays ; les autres gardent l'antenne de repli, jamais un faux drapeau.

### 7. « Surprends-moi » : un tirage lu d'avance auprès de l'API

Avant, la page lisait d'avance les radios de **chaque** lieu (une requête par lieu) pour que le son parte pendant le clic. Avec 200 lieux, ce n'est plus acceptable. Désormais :

- **Une route publique en lecture seule, `GET /api/places/random`**, tire au hasard **un lieu** qui a au moins une station active, puis **une de ses stations** (chaque lieu a la même chance, qu'il ait 1 radio comme Abuja ou 137 comme Moscou). Elle renvoie `{ place, stations, stationId }` : le tableau du direct du lieu tiré, avec la même règle du titre (moins de 5 minutes, sinon `null`), et la station tirée. Aucun paramètre : `validate` avec un schéma Zod strict refuse tout paramètre de requête (400). 404 si aucune radio n'est en direct. `Cache-Control: no-store` : un tirage n'est jamais gardé par le navigateur. Le tirage est dans le service (`drawRandomStation`), avec la fonction de hasard en paramètre, et réutilise les requêtes existantes (aucun SQL nouveau). Documentée dans `api/openapi.yaml`.
- **L'interface lit un tirage d'avance**, dès l'affichage de la page, et **en lit un nouveau après chaque clic**. Le clic joue le tirage de façon synchrone : le son part pendant le clic (règle d'ADR-0017, vérifiée par un test). Pendant la lecture, le bouton attend (`aria-disabled`, « Préparation du tirage… ») ; si elle échoue, il le dit. « Radio suivante » reste dans le lieu tiré, comme avant.
- `web/src/pages/surprise.js` (le tirage dans le navigateur) est retiré : le tirage vit dans l'API.

## Options écartées

- **Écrire la liste des capitales à la main** : interdit (jamais de donnée de mémoire), et invérifiable.
- **GeoNames `cities15000`** pour tout (code `PPLC`, fuseau compris) : licence CC BY 4.0 (attribution), fichier de 2,5 Mo, et pas de nom français. Natural Earth et `zone.tab` sont dans le domaine public et donnent ce qu'il faut.
- **Le fuseau de Natural Earth** : faux ou vide pour plusieurs capitales (voir plus haut).
- **Ajouter la région de la capitale comme alias** (« Île-de-France » pour Paris, « District of Columbia ») : la région contient bien d'autres villes ; ce serait changer la règle de rattachement (hors périmètre).
- **Des groupes par continent** dans le menu : la source ne les donne pas.
- **Garder 200 antennes en les écartant** : l'écartement deux par deux d'ELS-80 ne tient pas avec des grappes de dix lieux ; une grille de points ne se chevauche jamais, par construction.
- **Laisser les points dans l'ordre de tabulation** : 200 arrêts avant les menus, pour le même choix que le menu.
- **Lire d'avance les radios de tous les lieux**, ou d'un échantillon : 200 requêtes, ou un échantillon qui fausserait le hasard. Une seule route, une seule requête.
- **Tirer une station au hasard parmi toutes** : les lieux riches en radios (137 à Moscou, 103 à Buenos Aires) écraseraient ceux qui en ont une. Un lieu d'abord, puis une radio, comme avant.
- **Une migration 005** : inutile, la table `places` suffit.

## Conséquences

- **58 capitales n'ont aucune station** à la mesure du 29/11 (Andorre-la-Vieille, La Havane, Reykjavik, Phnom Penh…) : pays sans radio en HTTPS dans l'annuaire, ou stations dont la région ne contient pas le nom de la capitale. Elles restent en base, invisibles. Les grands pays rattachent peu de stations à leur capitale (Washington 1 sur 7 272 stations américaines, Rome 5 sur 1 624) : leur région dans Radio Browser est souvent celle de l'État ou de la province. Le rapport les liste : un alias à ajouter, ou d'autres villes (hors périmètre), se voient là.
- Changer de version de Natural Earth ou de tzdata : relancer le script, relire le rapport et le diff de `capitals.js`.
- L'importation sur la base en ligne n'est pas lancée par cette PR : le coordinateur la lancera après la fusion, avec l'accord de Gabriel.
- La carte d'un lieu sans position (aucun aujourd'hui) reste possible : il est dans le menu, sans point.
- Les tests de bout en bout comptent un test de plus par largeur (`e2e/tests/carte-dense.test.js`) : la vraie liste des 196 lieux, sans aucun chevauchement de points, en 1280 × 800 et en 1440 × 900.
