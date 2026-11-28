# ADR-0008 : une liste fermée de 11 thèmes, rangée dans le code, et des stations classées par étiquettes exactes

Date : 28 novembre 2026 (ELS-24). Statut : accepté.

## Contexte

Julien entre par un thème (F2, story J2) : « highlife », « cumbia »… Le PRD demande une **liste fermée**, des stations de plusieurs lieux, et pour un thème vide un message honnête et un thème voisin, **jamais une station au hasard** (maquettes 03, 04, 05).

Radio Browser ne connaît pas de thèmes. Chaque station porte des étiquettes libres (`tags`, « highlife,ghana,news »), écrites par n'importe qui : fautes de frappe (« highife »), variantes (« afrobeat », « afrobeats »), étiquettes composées (« jazz rock »). La migration 001 a créé les tables `themes` et `station_themes`, encore vides. Il faut décider où vit la liste, comment une station reçoit ses thèmes, et comment choisir le voisin d'un thème vide.

## Décision

**1. La liste est un réglage du code, pas une donnée saisie** : `api/src/config/themes.js`, décidée par Gabriel le 28/11/2026. Pour chacun des 11 thèmes : son slug, son nom affiché, les étiquettes Radio Browser qui le désignent, et son voisin. L'ordre de la liste est celui de l'écran.

- **La base ne garde que le slug et le nom** (migration 003), parce que `station_themes` et `moments` pointent vers la table `themes`, et qu'un moment copie le nom du thème (ELS-26).
- **Les étiquettes et les voisins restent dans le code** : ce sont des réglages de classement, comme les alias des lieux (ADR-0005). Ils changent avec le produit, se relisent dans une pull request et se testent sans base. Aucun écran ne les modifie.
- Un test vérifie que la migration 003 et `config/themes.js` contiennent exactement les mêmes slugs et noms, dans le même ordre.

**2. Une station porte un thème si l'une de ses étiquettes est exactement l'une de celles du thème**, sans tenir compte des majuscules ni des espaces autour (`services/theme-rules.js`, module pur). Les accents sont gardés : « türkü » et « turku » sont deux étiquettes de la liste, écrites comme dans l'annuaire. Les étiquettes reçues et celles de la liste passent d'abord par la normalisation Unicode NFC : une lettre accentuée écrite en un seul caractère (« ü ») ou en deux (« u » suivi d'un tréma séparé) compte comme la même lettre. Une station peut porter plusieurs thèmes, ou aucun.

Le 28/11/2026, après l'essai d'importation, Gabriel a ajouté trois étiquettes trouvées chez les stations gardées : « türk halk müziği » (Türkü), « cumbia colombiana » (Cumbia) et la faute de frappe « arabsk » (Arabesk).

**3. L'importation rattache les thèmes dans sa transaction** (`npm run stations:import`, ADR-0005). Les étiquettes des stations gardées sont calculées avant d'ouvrir la transaction ; puis, après l'écriture des stations, `replaceStationThemes` (repository des thèmes) ajoute les liens nouveaux et retire ceux qui ne s'appliquent plus, en deux requêtes paramétrées (`unnest`). Une station qui n'est plus gardée (disparue de l'annuaire, hors ligne, passée en `http://`) n'est pas dans cette importation : elle reste dans le cache avec ses liens de thème, comme elle y garde sa fiche (limite déjà acceptée par l'ADR-0005), jusqu'à la synchro de chaque nuit (ELS-37). Le rapport donne le nombre de stations gardées par thème. Les règles de tri d'ELS-22 ne changent pas : le client garde seulement le champ `tags` en plus, et le tri le transmet sans le lire.

**4. Deux routes publiques, sans compte** (`GET /api/themes`, `GET /api/themes/:slug/stations`), en couches. Seules les stations actives sont comptées et montrées. Le titre passe par `freshTitle` (moins de 5 minutes, sinon « titre indisponible »). Un slug mal formé reçoit 400, un slug hors de la liste 404.

**5. Le voisin d'un thème vide est choisi par l'API**, jamais par le navigateur : le voisin s'il a des stations, sinon le voisin du voisin, en s'arrêtant dès qu'on retombe sur un thème déjà vu (les voisins forment des boucles, cumbia ↔ vallenato). Si aucun n'a de station, l'API ne propose rien et l'écran ne montre que le message honnête. Le compte des stations de chaque thème n'est demandé à la base que si le thème est vide : il ne sert qu'à choisir le voisin.

## Options écartées

- **Ranger étiquettes et voisins en base** (colonnes ou table de plus) : il faudrait une migration à chaque étiquette ajoutée, alors qu'aucun écran ne les modifie. Le code les teste plus simplement.
- **Faire des étiquettes libres des thèmes** : la liste ne serait plus fermée, avec des doublons et des catégories vides de sens.
- **Comparer par « contient » ou par ressemblance** : « jazz rock » rangerait une station dans jazz et dans rock, « salsa romantica » dans salsa. Une variante utile s'ajoute à la main dans la liste, comme « highife ».
- **Proposer une station au hasard pour un thème vide** : interdit par le PRD ; elle ne jouerait sans doute pas ce thème et cacherait qu'il est vide.

## Conséquences

- Ajouter, retirer ou renommer un thème demande une nouvelle migration et la même modification dans `config/themes.js` ; le test de cohérence échoue tant que les deux ne sont pas alignés. Ajouter une étiquette ne touche que la configuration.
- **L'écran compte les radios du thème, sans dire qu'elles le jouent en ce moment** : une étiquette décrit la station, pas le morceau en cours. Le texte de la maquette 03 (« jouent ce thème en ce moment ») n'est donc pas repris.
- Essais du 28/11/2026, dans un schéma jetable, avec les 6 lieux de départ (176 stations gardées). Avant l'ajout des trois étiquettes : Rock 12, Salsa 5, Reggaeton 3, Vallenato 2, Arabesk 2, Highlife 1, Türkü 1, Jazz 1, Fado 1, Afrobeats 0, Cumbia 0. Après : Rock 12, Salsa 5, Reggaeton 3, **Arabesk 3**, **Türkü 2**, Vallenato 2, Highlife 1, Jazz 1, Fado 1, **Cumbia 1**, Afrobeats 0. Peu de stations remplissent leurs étiquettes : Afrobeats reste vide, et son écran propose Highlife.
