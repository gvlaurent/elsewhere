// Rôle : couche d'accès aux données des lieux (table places). Seule couche
// qui écrit du SQL pour les lieux ; elle ne décide d'aucune règle métier.
// Toutes les requêtes sont paramétrées ($1, $2…) : les valeurs voyagent à
// part du texte SQL et ne sont jamais lues comme du SQL.
//
// Chaque fonction reçoit en premier « db » : le pool de l'application, un
// client de transaction, ou le pool de la base jetable d'un test.

// Colonnes renvoyées au reste de l'API, renommées en camelCase.
const COLUMNS = `
  id, name, country_code AS "countryCode", country_name AS "countryName", timezone`;

// Crée un lieu, ou met à jour celui qui a déjà ce nom dans ce pays.
// Reçoit db (le pool ou un client de transaction) et
// { name, countryCode, countryName, timezone, latitude?, longitude? } :
// la position est facultative (ELS-80) ; absente, elle est enregistrée vide
// (NULL) et le lieu n'a pas d'antenne sur la carte.
// Renvoie le lieu enregistré, avec son identifiant.
export async function upsertPlace(db, { name, countryCode, countryName, timezone, latitude = null, longitude = null }) {
  const { rows } = await db.query(
    // ON CONFLICT (country_code, name) : s'appuie sur la contrainte UNIQUE
    // de la table (migration 001). Si le lieu existe, on met à jour son
    // pays, son fuseau et sa position au lieu d'échouer. DO UPDATE (et non
    // DO NOTHING) pour que RETURNING renvoie la ligne existante.
    `INSERT INTO places (name, country_code, country_name, timezone, latitude, longitude)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (country_code, name) DO UPDATE
       SET country_name = EXCLUDED.country_name,
           timezone = EXCLUDED.timezone,
           latitude = EXCLUDED.latitude,
           longitude = EXCLUDED.longitude
     RETURNING ${COLUMNS}`,
    [name, countryCode, countryName, timezone, latitude, longitude],
  );
  return rows[0];
}

// Liste les lieux qui ont au moins une station active, avec le nombre de
// ces stations, triés par nom (écran des lieux, F1). Reçoit db et, en
// option, { themeSlug } : avec un thème, seules comptent les stations de ce
// thème (filtre par thème, ELS-86) ; sans, toutes. Renvoie
// [{ id, name, countryCode, countryName, timezone, latitude, longitude,
// stationCount }] ; latitude et longitude valent null pour un lieu sans
// position (ELS-80).
export async function findPlacesWithActiveStations(db, { themeSlug = null } = {}) {
  const { rows } = await db.query(
    // JOIN (et non LEFT JOIN) + filtre sur le statut : un lieu sans station
    // active n'a aucune ligne à joindre, il disparaît de lui-même.
    // count(*) renvoie un bigint, que pg transmet en texte : ::int le
    // ramène à un nombre JavaScript (il n'y a jamais 2 milliards de stations).
    // De même, pg transmet un numeric en texte (« 6.45 ») pour ne rien
    // perdre de sa précision : ::float8 le ramène à un nombre, sans perte
    // pour deux décimales. NULL reste NULL (lieu sans position).
    // Le filtre par thème : $1 vaut NULL sans thème (toutes les stations
    // passent), sinon EXISTS garde les stations liées à ce thème dans
    // station_themes. $1::text : PostgreSQL doit connaître le type de $1
    // pour « IS NULL ». Paramétré : le slug n'est jamais lu comme du SQL.
    `SELECT p.id, p.name, p.country_code AS "countryCode", p.country_name AS "countryName",
            p.timezone, p.latitude::float8 AS latitude, p.longitude::float8 AS longitude,
            count(*)::int AS "stationCount"
     FROM places p
     JOIN stations s ON s.place_id = p.id AND s.status = 'active'
     WHERE $1::text IS NULL OR EXISTS (
       SELECT 1 FROM station_themes st JOIN themes t ON t.id = st.theme_id
       WHERE st.station_id = s.id AND t.slug = $1
     )
     GROUP BY p.id
     ORDER BY p.name, p.id`,
    [themeSlug],
  );
  return rows;
}

// Cherche un lieu par son identifiant. Reçoit db et l'identifiant (entier).
// Renvoie { id, name, countryCode, countryName, timezone }, ou null.
export async function findPlaceById(db, id) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM places WHERE id = $1`, [id]);
  return rows[0] ?? null;
}
