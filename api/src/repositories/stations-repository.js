// Rôle : couche d'accès aux données des stations (table stations). Seule
// couche qui écrit du SQL pour les stations ; elle ne décide d'aucune règle
// métier (quelles stations garder : c'est station-selection.js).
// Toutes les requêtes sont paramétrées ($1, $2…) : les valeurs voyagent à
// part du texte SQL et ne sont jamais lues comme du SQL.
//
// Chaque fonction reçoit en premier « db » : le pool de l'application, un
// client de transaction, ou le pool de la base jetable d'un test.

// Enregistre les stations d'un lieu : ajoute les nouvelles, met à jour
// celles qui ont changé, ne touche pas aux autres.
// Reçoit db (le pool ou un client de transaction), l'identifiant du lieu et
// une liste de stations { externalId, name, streamUrl, homepageUrl }, sans
// doublon d'externalId.
// Renvoie { inserted, updated } : le nombre de lignes créées et modifiées.
export async function upsertStations(db, placeId, stations) {
  if (stations.length === 0) return { inserted: 0, updated: 0 };

  const { rows } = await db.query(
    // Une seule requête pour toute la liste : unnest transforme les quatre
    // tableaux reçus en lignes (le 1er élément de chaque tableau forme la
    // 1re ligne, etc.). Les tableaux sont des paramètres, donc toujours
    // séparés du texte SQL. Une seule requête = tout ou rien.
    //
    // ON CONFLICT (external_id) : une station déjà connue (même stationuuid)
    // est mise à jour au lieu d'être ajoutée une deuxième fois. Le statut
    // n'est jamais modifié ici : une station masquée par un admin le reste.
    //
    // WHERE … IS DISTINCT FROM : on ne réécrit une station que si quelque
    // chose a changé. Sinon, le déclencheur changerait updated_at pour rien,
    // et le rapport annoncerait des mises à jour qui n'en sont pas.
    // IS DISTINCT FROM compare aussi correctement les valeurs NULL.
    `INSERT INTO stations (external_id, place_id, name, stream_url, homepage_url)
     SELECT s.external_id, $1, s.name, s.stream_url, s.homepage_url
     FROM unnest($2::uuid[], $3::text[], $4::text[], $5::text[])
       AS s(external_id, name, stream_url, homepage_url)
     ON CONFLICT (external_id) DO UPDATE
       SET place_id = EXCLUDED.place_id,
           name = EXCLUDED.name,
           stream_url = EXCLUDED.stream_url,
           homepage_url = EXCLUDED.homepage_url
       WHERE (stations.place_id, stations.name, stations.stream_url, stations.homepage_url)
         IS DISTINCT FROM
             (EXCLUDED.place_id, EXCLUDED.name, EXCLUDED.stream_url, EXCLUDED.homepage_url)
     -- Contournement connu de PostgreSQL : la colonne système xmax vaut 0
     -- sur une ligne tout juste insérée, et autre chose sur une ligne mise
     -- à jour. C'est la façon habituelle de distinguer les deux cas dans
     -- un même INSERT … ON CONFLICT.
     RETURNING (xmax = 0) AS inserted`,
    [
      placeId,
      stations.map((station) => station.externalId),
      stations.map((station) => station.name),
      stations.map((station) => station.streamUrl),
      stations.map((station) => station.homepageUrl),
    ],
  );

  const inserted = rows.filter((row) => row.inserted).length;
  return { inserted, updated: rows.length - inserted };
}

// Stations actives d'un lieu, triées par nom (tableau du direct, F1).
// Reçoit db, l'identifiant du lieu et, en option, { themeSlug } : avec un
// thème, seules les stations de ce thème (filtre par thème, ELS-86).
// Renvoie [{ id, name, streamUrl, homepageUrl, givesTitles, lastTitle,
// lastTitleReadAt }] : givesTitles est le résultat du test des titres
// (true, false, ou null si la station n'a pas encore été testée, ELS-89),
// que l'interface lit pour savoir quelles stations relire à l'ouverture
// de l'écran (ELS-90) ; le titre brut et l'heure de sa lecture, que le
// service filtre avec freshTitle (fresh-title.js). La règle des 5 minutes
// n'est pas écrite ici, en SQL : elle n'existe qu'à un seul endroit. Une
// station masquée par un admin n'est jamais renvoyée.
export async function findActiveStationsByPlace(db, placeId, { themeSlug = null } = {}) {
  const { rows } = await db.query(
    // $2 vaut NULL sans thème : toutes les stations actives passent. Avec un
    // thème, EXISTS ne garde que celles liées à ce thème (station_themes).
    // $2::text : PostgreSQL doit connaître le type de $2 pour « IS NULL ».
    `SELECT s.id, s.name, s.stream_url AS "streamUrl", s.homepage_url AS "homepageUrl",
            s.gives_titles AS "givesTitles",
            s.last_title AS "lastTitle", s.last_title_read_at AS "lastTitleReadAt"
     FROM stations s
     WHERE s.place_id = $1 AND s.status = 'active'
       AND ($2::text IS NULL OR EXISTS (
         SELECT 1 FROM station_themes st JOIN themes t ON t.id = st.theme_id
         WHERE st.station_id = s.id AND t.slug = $2
       ))
     ORDER BY s.name, s.id`,
    [placeId, themeSlug],
  );
  return rows;
}

// --- Lecture d'une station pour garder un moment (ELS-19) ---

// Cherche une station avec son lieu, pour garder un moment (F5). Reçoit db
// et l'identifiant de la station. Renvoie { id, name, status, lastTitle,
// lastTitleReadAt, placeName, countryCode, countryName, timezone }, ou null
// si elle n'existe pas. Le statut est renvoyé tel quel : décider qu'une
// station masquée ne peut pas être gardée est le travail du service.
export async function findStationWithPlace(db, stationId) {
  const { rows } = await db.query(
    // Jointure : chaque station a exactement un lieu (place_id obligatoire),
    // d'où un JOIN simple. Le fuseau du lieu sert à calculer l'heure locale.
    `SELECT s.id, s.name, s.status,
            s.last_title AS "lastTitle", s.last_title_read_at AS "lastTitleReadAt",
            p.name AS "placeName", p.country_code AS "countryCode",
            p.country_name AS "countryName", p.timezone
     FROM stations s
     JOIN places p ON p.id = s.place_id
     WHERE s.id = $1`,
    [stationId],
  );
  return rows[0] ?? null;
}

// --- Titre en cours, relevé pendant l'écoute (ELS-71) ---

// Cherche ce qu'il faut pour relever le titre d'une station. Reçoit db et
// l'identifiant de la station. Renvoie { id, name, status, streamUrl,
// lastTitle, lastTitleReadAt }, ou null si elle n'existe pas. Sécurité :
// l'adresse du flux vient d'ici, de la base, jamais du navigateur.
export async function findStationForNowPlaying(db, stationId) {
  const { rows } = await db.query(
    `SELECT id, name, status, stream_url AS "streamUrl",
            last_title AS "lastTitle", last_title_read_at AS "lastTitleReadAt"
     FROM stations
     WHERE id = $1`,
    [stationId],
  );
  return rows[0] ?? null;
}

// Enregistre le résultat d'un relevé du titre. Reçoit db, l'identifiant de
// la station, le titre déjà classé lisible (ou null s'il a été refusé ou
// s'il n'y en avait pas) et l'instant de la lecture. Avec un titre null,
// l'heure est effacée aussi : un ancien titre ne survit pas à un relevé
// qui n'en trouve plus. Ne renvoie rien.
export async function saveStationTitle(db, stationId, title, readAt) {
  await db.query(
    // Les deux colonnes changent ensemble, comme l'exige la contrainte
    // CHECK de la table. « IS DISTINCT FROM » : une station sans titre qui
    // reste sans titre n'est pas réécrite, pour que le déclencheur ne
    // change pas updated_at à chaque relevé vide.
    `UPDATE stations
     SET last_title = $2, last_title_read_at = $3
     WHERE id = $1
       AND (last_title, last_title_read_at) IS DISTINCT FROM ($2::text, $3::timestamptz)`,
    [stationId, title, title === null ? null : readAt],
  );
}

// --- Stations qui donnent leurs titres (ELS-89, ADR-0022) ---

// Cherche les stations dont il faut tester le flux : jamais testées, ou
// testées avant la limite donnée. Reçoit db et la limite (une Date : le
// service la calcule, 30 jours avant maintenant ; le délai n'est pas écrit
// ici, en SQL). Renvoie [{ id, name, streamUrl }], par identifiant. Une
// station masquée par un admin n'est jamais testée : elle n'est plus
// proposée. Sécurité : l'adresse lue vient de la base, comme pour ELS-71.
export async function findStationsToCheckTitles(db, checkedBefore) {
  const { rows } = await db.query(
    // « titles_checked_at < $1 » est faux pour NULL : d'où le « IS NULL »
    // explicite pour les stations jamais testées.
    `SELECT id, name, stream_url AS "streamUrl"
     FROM stations
     WHERE status = 'active'
       AND (titles_checked_at IS NULL OR titles_checked_at < $1)
     ORDER BY id`,
    [checkedBefore],
  );
  return rows;
}

// Enregistre le résultat du test d'une station. Reçoit db, l'identifiant de
// la station, givesTitles (true ou false) et l'instant du test. Les deux
// colonnes changent ensemble, comme l'exige la contrainte CHECK de la
// migration 005. Ne renvoie rien.
export async function saveTitlesCheck(db, stationId, givesTitles, checkedAt) {
  await db.query(
    'UPDATE stations SET gives_titles = $2, titles_checked_at = $3 WHERE id = $1',
    [stationId, givesTitles, checkedAt],
  );
}

// Compte, pour chaque lieu, ses stations actives, celles qui donnent leurs
// titres et celles pas encore testées : le bilan du rapport d'import.
// Reçoit db. Renvoie [{ name, countryCode, stations, givesTitles,
// untested }], par nom de lieu, un lieu sans station compris (zéros).
export async function countTitlesByPlace(db) {
  const { rows } = await db.query(
    // LEFT JOIN : un lieu sans station garde sa ligne, avec des zéros.
    // La condition sur le statut est dans le ON, pas dans le WHERE, pour ne
    // pas perdre ces lieux. count(*) FILTER compte seulement les lignes
    // qui remplissent la condition ; ::int, parce que pg renvoie un
    // bigint en texte.
    `SELECT p.name, p.country_code AS "countryCode",
            count(s.id)::int AS stations,
            count(*) FILTER (WHERE s.gives_titles)::int AS "givesTitles",
            count(*) FILTER (WHERE s.id IS NOT NULL AND s.gives_titles IS NULL)::int AS untested
     FROM places p
     LEFT JOIN stations s ON s.place_id = p.id AND s.status = 'active'
     GROUP BY p.id
     ORDER BY p.name, p.id`,
  );
  return rows;
}
