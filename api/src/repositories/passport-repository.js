// Rôle : couche d'accès aux données du passeport (F6, ELS-20). Seule
// couche qui écrit du SQL pour le passeport ; elle lit la table moments et
// n'y écrit jamais (garder et supprimer un moment restent dans
// moments-repository.js).
//
// Le passeport n'a pas de table à lui : il est calculé à chaque lecture,
// en regroupant les moments du membre par pays (GROUP BY, ADR-0012).
//
// Accès propriétaire : chaque requête filtre par user_id, comme celles des
// moments (ADR-0009). Il n'existe aucune fonction qui lise le passeport
// sans membre.
//
// Les noms de pays viennent des copies gardées dans chaque moment, jamais
// d'une jointure vers stations ou places : un moment survit à sa station.
//
// Toutes les requêtes sont paramétrées ($1, $2…) : les valeurs voyagent à
// part du texte SQL et ne sont jamais lues comme du SQL.

// Colonnes d'un moment : celles de moments-repository.js, importées et non
// recopiées. Un moment du passeport a ainsi exactement le format de
// GET /api/moments (ADR-0009), et l'interface l'affiche de la même façon
// partout.
import { PUBLIC_COLUMNS } from './moments-repository.js';

// Liste les pays du passeport d'un membre : la requête groupée par pays,
// preuve du ticket ELS-20. Reçoit db et l'identifiant du membre. Renvoie
// [{ countryCode, countryName, momentCount, lastKeptAt, lastLocalTime }],
// du pays le plus récemment visité au plus ancien ; un tableau vide s'il
// n'a rien gardé. lastKeptAt est l'instant du dernier moment (pour trier),
// lastLocalTime son heure sur place, en texte sans fuseau (pour afficher
// le jour vécu là-bas, comme les moments).
export async function listCountriesOfUser(db, userId) {
  const { rows } = await db.query(
    // GROUP BY country_code : une ligne par pays, quel que soit le nombre
    // de moments. Le regroupement se fait sur le code seul, qui ne change
    // pas ; le nom copié, lui, peut varier d'un moment à l'autre (lieu
    // renommé dans le catalogue). On prend donc le nom du moment le plus
    // récent : array_agg range les noms du plus récent au plus ancien, et
    // [1] garde le premier (les tableaux PostgreSQL commencent à 1).
    //
    // count(*) est un bigint, que pg renverrait en texte (« 2 ») pour ne
    // pas perdre de précision : ::int le ramène à un nombre, sans risque à
    // l'échelle des moments d'un membre.
    //
    // lastLocalTime suit le même principe que le nom : l'heure sur place du
    // moment le plus récent, mise en texte par to_char pour que pg ne la
    // décale pas dans le fuseau du serveur.
    //
    // Le tri sur max(kept_at) met en tête le pays visité en dernier ;
    // country_code départage deux pays au même instant, pour un ordre
    // toujours identique.
    `SELECT
       country_code AS "countryCode",
       (array_agg(country_name ORDER BY kept_at DESC, id DESC))[1] AS "countryName",
       count(*)::int AS "momentCount",
       max(kept_at) AS "lastKeptAt",
       (array_agg(to_char(local_time, 'YYYY-MM-DD"T"HH24:MI:SS') ORDER BY kept_at DESC, id DESC))[1]
         AS "lastLocalTime"
     FROM moments
     WHERE user_id = $1
     GROUP BY country_code
     ORDER BY max(kept_at) DESC, country_code`,
    [userId],
  );
  return rows;
}

// Liste les moments d'un membre dans un pays, du plus récent au plus
// ancien. Reçoit db et { userId, countryCode } (deux lettres majuscules,
// déjà vérifiées par la route). Renvoie un tableau, vide si le membre n'a
// aucun moment dans ce pays, que le pays existe ou non.
export async function listMomentsOfUserInCountry(db, { userId, countryCode }) {
  const { rows } = await db.query(
    // Sécurité : le filtre user_id est dans la requête elle-même ; le pays
    // d'un autre membre donne simplement zéro ligne. L'index
    // moments_user_id_kept_at_idx (migration 001) sert le filtre par membre
    // et le tri ; le pays est un filtre de plus sur ces quelques lignes.
    `SELECT ${PUBLIC_COLUMNS}
     FROM moments
     WHERE user_id = $1 AND country_code = $2
     ORDER BY kept_at DESC, id DESC`,
    [userId, countryCode],
  );
  return rows;
}
