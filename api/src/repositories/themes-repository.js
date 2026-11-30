// Rôle : couche d'accès aux données des thèmes (tables themes et
// station_themes, F2, ELS-24 ; lecture d'un thème pour les moments, ELS-19).
// Seule couche qui écrit du SQL pour les thèmes ; elle ne décide d'aucune
// règle métier (quelle étiquette désigne quel thème, quel voisin proposer :
// c'est services/theme-rules.js).
// Toutes les requêtes sont paramétrées ($1, $2…) : les valeurs voyagent à
// part du texte SQL et ne sont jamais lues comme du SQL.
//
// Chaque fonction reçoit en premier « db » : le pool de l'application, un
// client de transaction, ou le pool de la base jetable d'un test.

// Compte les stations actives de chaque thème. Une station masquée par un
// admin (status = 'hidden') n'est pas comptée : elle n'est plus proposée.
// Reçoit db. Renvoie un objet { slug: nombre } avec tous les thèmes de la
// table, y compris ceux qui n'ont aucune station (0).
export async function countActiveStationsByTheme(db) {
  const { rows } = await db.query(
    // LEFT JOIN : un thème sans station garde sa ligne, avec un compte à 0.
    // La condition sur le statut est dans le ON, et non dans un WHERE, pour
    // ne pas perdre ces lignes vides. count(s.id) ne compte que les
    // stations trouvées (il ignore les NULL du LEFT JOIN).
    `SELECT t.slug, count(s.id)::int AS "stationCount"
     FROM themes t
     LEFT JOIN station_themes st ON st.theme_id = t.id
     LEFT JOIN stations s ON s.id = st.station_id AND s.status = 'active'
     GROUP BY t.slug`,
  );
  return Object.fromEntries(rows.map((row) => [row.slug, row.stationCount]));
}

// Liste les stations actives d'un thème, de tous les lieux.
// Reçoit db et le slug du thème. Renvoie une liste de { id, name,
// streamUrl, homepageUrl, placeName, countryCode, countryName, timezone,
// givesTitles, lastTitle, lastTitleReadAt } (givesTitles : true, false ou
// null, le résultat du test des titres d'ELS-89, lu par l'interface pour
// ELS-90), rangée par lieu puis par nom ; [] si le thème n'a
// aucune station ou n'existe pas. Le titre est renvoyé brut : c'est le
// service qui applique la règle des 5 minutes (fresh-title.js).
export async function findActiveStationsByTheme(db, slug) {
  const { rows } = await db.query(
    `SELECT s.id, s.name, s.stream_url AS "streamUrl", s.homepage_url AS "homepageUrl",
            p.name AS "placeName", p.country_code AS "countryCode", p.country_name AS "countryName", p.timezone,
            s.gives_titles AS "givesTitles",
            s.last_title AS "lastTitle", s.last_title_read_at AS "lastTitleReadAt"
     FROM themes t
     JOIN station_themes st ON st.theme_id = t.id
     JOIN stations s ON s.id = st.station_id
     JOIN places p ON p.id = s.place_id
     WHERE t.slug = $1 AND s.status = 'active'
     ORDER BY p.name, s.name, s.id`,
    [slug],
  );
  return rows;
}

// Remplace les thèmes des stations données par ceux reçus : ajoute les
// nouveaux, retire ceux qui ne s'appliquent plus. Les stations absentes de
// la liste ne sont pas touchées.
// Reçoit db (de préférence un client de transaction : les deux requêtes
// doivent passer ensemble) et une liste de { externalId, themeSlugs }.
// Un slug absent de la table themes est ignoré. Ne renvoie rien.
export async function replaceStationThemes(db, links) {
  if (links.length === 0) return;

  // Les couples (station, thème) voulus, à plat : deux tableaux de même
  // longueur, que unnest remet en lignes. Ce sont des paramètres, donc
  // toujours séparés du texte SQL.
  const externalIds = links.map((link) => link.externalId);
  const pairIds = links.flatMap((link) => link.themeSlugs.map(() => link.externalId));
  const pairSlugs = links.flatMap((link) => link.themeSlugs);

  // 1. Retirer, pour les stations reçues seulement, les liens qui ne font
  // pas partie des couples voulus. Une station reçue sans aucun thème perd
  // donc tous les siens.
  await db.query(
    `DELETE FROM station_themes st
     USING stations s, themes t
     WHERE st.station_id = s.id AND st.theme_id = t.id
       AND s.external_id = ANY ($1::uuid[])
       AND (s.external_id, t.slug) NOT IN (
         SELECT p.external_id, p.slug FROM unnest($2::uuid[], $3::text[]) AS p(external_id, slug)
       )`,
    [externalIds, pairIds, pairSlugs],
  );

  // 2. Ajouter les couples voulus. Les JOIN traduisent l'identifiant Radio
  // Browser et le slug en clés internes, et écartent tout seuls un slug
  // inconnu. ON CONFLICT DO NOTHING : un lien déjà là n'est pas une erreur.
  await db.query(
    `INSERT INTO station_themes (station_id, theme_id)
     SELECT s.id, t.id
     FROM unnest($1::uuid[], $2::text[]) AS p(external_id, slug)
     JOIN stations s ON s.external_id = p.external_id
     JOIN themes t ON t.slug = p.slug
     ON CONFLICT DO NOTHING`,
    [pairIds, pairSlugs],
  );
}

// Cherche un thème par son slug. Reçoit db et le slug. Renvoie { id, name },
// ou null s'il n'existe pas. Sert à copier le nom du thème d'entrée dans un
// moment (ELS-19) : le lecteur connaît le thème par son slug (ELS-26).
export async function findThemeBySlug(db, slug) {
  const { rows } = await db.query('SELECT id, name FROM themes WHERE slug = $1', [slug]);
  return rows[0] ?? null;
}
