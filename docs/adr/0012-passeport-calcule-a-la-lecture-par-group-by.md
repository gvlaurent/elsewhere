# ADR-0012 : le passeport est calculé à la lecture par un GROUP BY sur les moments, servi par ses propres routes, avec un 404 pour un pays sans moment

Date : 29 novembre 2026 (ELS-20, ELS-21 partie 2). Statut : accepté.

## Contexte

F6 demande les moments d'un membre « rangés par pays, du plus récent au plus ancien, privés par défaut », et de pouvoir retrouver un titre entendu il y a sept jours (maquettes 10 et 11). L'historique repose sur les **moments**, pas sur un historique des titres : la table `track_plays` a été retirée le 11 novembre (PRD, section 7). L'API des moments existe (ELS-19, ADR-0009) : `GET /api/moments` liste tous les moments du membre, `DELETE /api/moments/:id` en supprime un. Il faut décider d'où vient la liste des pays, par quelles routes elle passe, et ce que répond un pays où le membre n'a rien gardé.

## Décision

**1. Le passeport n'a pas de table : il est calculé à chaque lecture**, par une requête groupée sur la table `moments` (`passport-repository.js`) :

```sql
SELECT country_code,
       (array_agg(country_name ORDER BY kept_at DESC, id DESC))[1],  -- nom le plus récent
       count(*)::int,
       max(kept_at),
       (array_agg(to_char(local_time, …) ORDER BY kept_at DESC, id DESC))[1]  -- heure sur place du dernier
FROM moments
WHERE user_id = $1
GROUP BY country_code
ORDER BY max(kept_at) DESC, country_code
```

- **On regroupe sur le code du pays seul**, qui ne change pas. Le nom copié dans chaque moment peut varier (un lieu renommé dans le catalogue) : on affiche celui du moment le plus récent, pour n'avoir jamais deux lignes pour un même pays.
- **Les noms viennent des copies gardées dans le moment**, jamais d'une jointure vers `stations` ou `places` : un moment survit à sa station (`station_id` passe à `NULL`), son pays doit rester dans le passeport.
- **Le pays le plus récemment visité vient en tête** (`max(kept_at)`) : c'est le pays qu'on cherche le plus souvent, et l'ordre suit celui des moments.
- **La date « dernier le … » est le jour vécu sur place** : la requête renvoie aussi `lastLocalTime`, l'heure locale du moment le plus récent, en texte sans fuseau comme `localTime`. L'écran l'écrit telle quelle, sans la convertir dans le fuseau de l'appareil : un moment gardé à 23 h à Lagos reste « le 26 », même lu depuis Tokyo.

**2. Deux routes à part, en lecture seule, derrière `requireAuth`** : `GET /api/passport` (200 `{ countries: [{ countryCode, countryName, momentCount, lastKeptAt, lastLocalTime }] }`) et `GET /api/passport/:countryCode` (200 `{ country: { countryCode, countryName }, moments }`, moments au format de `GET /api/moments`). Les colonnes d'un moment ne sont pas recopiées : `passport-repository.js` importe `PUBLIC_COLUMNS` de `moments-repository.js`. Chaque couche a son fichier `passport-*`. Supprimer un moment reste `DELETE /api/moments/:id` : il n'y a qu'une seule façon d'effacer un moment.

**3. Le code du pays est validé à l'entrée** : deux lettres (`NG`, accepté aussi en minuscules puis mis en majuscules), sinon 400 avant d'atteindre la base.

**4. Un pays sans moment du membre reçoit 404 « Pays absent de votre passeport »**, le même pour un code qui n'existe pas, un pays jamais visité, et un pays où seul un autre membre a gardé des moments. C'est la règle de l'ADR-0009 : la réponse ne dit rien du passeport des autres. Le filtre `user_id` est dans la requête SQL elle-même.

**5. Aucune migration, aucun index de plus.** L'index `moments_user_id_kept_at_idx (user_id, kept_at DESC)` de la migration 001 sert déjà le filtre par membre ; un membre garde au plus quelques centaines de moments, que PostgreSQL regroupe ou filtre par pays sans effort. La migration 005, réservée pour ce ticket, n'est pas utilisée. Un index `(user_id, country_code, kept_at)` se justifiera si une mesure le demande.

**6. Côté interface**, trois écrans privés : `/passeport` (maquette 10), `/passeport/:countryCode` (maquette 11) et `/moments` (tous les moments, `GET /api/moments`). Une seule ligne de moment (`MomentRow`) sert aux deux listes. Sans compte, l'écran ne montre rien de privé et n'appelle pas l'API : un message et des liens vers la connexion et l'inscription (`MembersOnly`, `SignInRequired`). Quand l'API répond 401 (session expirée), à l'ouverture comme pendant une suppression, l'écran ou la ligne le signale à la garde par un contexte React (`useSessionExpired`), et la garde affiche le même message : le cas 401 n'est écrit qu'une fois. La suppression se confirme dans la ligne même (pas de fenêtre du navigateur, qui bloque la page et se lit mal au lecteur d'écran) ; un moment déjà supprimé ailleurs (404) est simplement retiré de la liste.

## Options écartées

- **Une table `passport` ou des compteurs par pays**, tenus à jour à chaque moment gardé ou supprimé : plus rapide à lire, mais deux vérités à garder d'accord, une migration et des écritures de plus, pour un gain invisible à cette échelle.
- **Regrouper par pays dans le navigateur**, à partir de `GET /api/moments` : possible, mais le ticket demande une requête SQL groupée (compétence « composants d'accès aux données SQL »), et l'écran Passeport n'a besoin que des comptes, pas de tous les moments.
- **Ajouter les routes du passeport dans `moments-routes.js`** (`GET /api/moments/countries`) : même résultat, mais le passeport est une autre lecture, avec ses propres règles (404 d'un pays), et les fichiers des moments évoluent dans un autre ticket (ELS-26).
- **`GROUP BY country_code, country_name`** : plus simple, mais un nom changé couperait un pays en deux lignes.
- **200 avec une liste vide pour un pays sans moment** : honnête aussi, mais l'écran ne saurait pas quel nom de pays afficher, et un code inventé (`ZZ`) ressemblerait à un pays réel.
- **Joindre `places` pour le nom du pays** : le nom serait toujours à jour, mais un moment dont la station a quitté le cache perdrait son pays.

## Conséquences

- La preuve du ticket est la requête groupée de `listCountriesOfUser`, testée sur une vraie base (ordre, nombre de moments, nom le plus récent, liste vide) et par HTTP.
- L'accès est prouvé deux fois, comme pour les moments : le test du repository et le test HTTP montrent qu'un membre B ne voit ni les pays ni les moments d'un membre A, et que le pays de A lui répond exactement comme un pays inconnu.
- Le passeport suit les suppressions sans rien faire : un pays dont on supprime le dernier moment disparaît de la liste à la lecture suivante.
- Les tampons du passeport (A9), le partage public (J10) et l'export (F7) ne sont pas codés ; ils pourront partir de la même requête.
