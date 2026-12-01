// Rôle : démarre l'API d'Elsewhere pour les tests de bout en bout (ELS-28,
// ADR-0013). Playwright le lance avant les tests (webServer, dans
// playwright.config.js) et l'arrête après. Jamais utilisé en production.
//
// Ce qu'il fait, dans l'ordre :
// 1. crée un schéma PostgreSQL jetable et y joue toutes les migrations,
//    avec l'outil des tests de l'API (ADR-0002) : chez Supabase en local
//    (api/.env), sur la base PostgreSQL lancée par la CI en CI (ADR-0028).
//    Les vraies tables ne sont jamais touchées ;
// 2. y écrit les lieux, les stations et leurs thèmes de test
//    (support/test-data.js), sans appeler Radio Browser ;
// 3. démarre la vraie application (createApp) sur ce schéma, avec un seul
//    changement : le client ICY, qui lirait le titre dans le flux d'une
//    vraie radio, est remplacé par un faux qui répond le texte prévu ;
// 4. à l'arrêt (SIGTERM envoyé par Playwright, ou Ctrl+C), efface le schéma.
//
// Lancé depuis le dossier api/ (cwd réglé par playwright.config.js) : ainsi
// --env-file lit api/.env en local, et le chemin du certificat de Supabase
// (DATABASE_CA_CERT=certs/…) se lit comme pour l'API. En CI, pas de .env :
// DATABASE_URL vise la base de la CI, sans certificat.
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../api/src/app.js';
import { startTestDatabase } from '../../api/src/db/start-database-for-tests.js';
import { createNowPlayingService } from '../../api/src/services/now-playing-service.js';
import { API_PORT } from '../support/environment.js';
import { PLACES } from '../support/test-data.js';

// Écrit le jeu de données dans le schéma jetable. Reçoit le pool (dont
// chaque connexion vise ce schéma) ; ne renvoie rien.
// SQL : toujours paramétré ($1, $2…), même pour des données de test, comme
// partout dans le projet. Ce script est un outil de test, comme les
// fichiers *.test.js de l'API : il peut écrire en base sans repository.
async function seed(db) {
  for (const place of PLACES) {
    const { rows } = await db.query(
      `INSERT INTO places (name, country_code, country_name, timezone, latitude, longitude)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      // ?? null : un lieu sans position (le lieu piégé) n'a pas d'antenne.
      [place.name, place.countryCode, place.countryName, place.timezone, place.latitude ?? null, place.longitude ?? null],
    );
    const placeId = rows[0].id;
    for (const station of place.stations) {
      // gives_titles et titles_checked_at vont ensemble (contrainte CHECK
      // de la migration 005) : tous deux NULL pour une station non testée.
      const givesTitles = station.givesTitles ?? null;
      const inserted = await db.query(
        `INSERT INTO stations (external_id, place_id, name, stream_url, gives_titles, titles_checked_at)
         VALUES ($1, $2, $3, $4, $5::boolean, CASE WHEN $5::boolean IS NULL THEN NULL ELSE now() END)
         RETURNING id`,
        [randomUUID(), placeId, station.name, station.streamUrl, givesTitles],
      );
      // Les 11 thèmes existent déjà : la migration 003 les a écrits.
      for (const slug of station.themes) {
        await db.query(
          `INSERT INTO station_themes (station_id, theme_id)
           SELECT $1, id FROM themes WHERE slug = $2`,
          [inserted.rows[0].id, slug],
        );
      }
    }
  }
}

// Le faux client ICY. Reçoit l'adresse du flux, comme le vrai
// (readStreamTitle de clients/icy-client.js) ; renvoie le texte prévu par
// le jeu de données, ou null. Comme le vrai, il ne rejette jamais.
// Seule l'adresse lue en base arrive ici : le navigateur ne peut pas en
// imposer une autre (ADR-0010).
const streamTitles = new Map(
  PLACES.flatMap((place) => place.stations.map((station) => [station.streamUrl, station.streamTitle])),
);
async function readSimulatedStreamTitle(streamUrl) {
  return streamTitles.get(streamUrl) ?? null;
}

// Ce que l'arrêt doit défaire : startTestDatabase y range l'effacement du
// schéma et la fermeture du pool, dès que le schéma est créé.
const cleanups = [];
let server = null;

// Arrête l'API et efface le schéma jetable. Appelée une seule fois : au
// premier signal d'arrêt, ou après un échec du démarrage. Reçoit le code de
// sortie (0 par défaut) ; termine le processus.
let stopping = false;
async function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  if (server) {
    // closeAllConnections : les connexions restées ouvertes par le
    // navigateur (keep-alive) ne doivent pas retarder l'arrêt.
    server.closeAllConnections();
    server.close();
  }
  try {
    // Asynchrone : DROP SCHEMA … CASCADE, puis fermeture du pool.
    for (const cleanup of cleanups) await cleanup();
    if (cleanups.length > 0) console.log('Schéma jetable effacé.');
  } catch (error) {
    // Sécurité : seul un message court part dans le journal, jamais la pile
    // ni l'erreur brute de pg, qui peut citer l'hôte de la base.
    console.error('Effacement du schéma jetable impossible :', error.code ?? 'erreur inconnue');
    exitCode = 1;
  }
  process.exit(exitCode);
}

// Enregistrés avant toute création : un arrêt demandé pendant les
// migrations efface quand même le schéma déjà créé.
process.on('SIGTERM', () => stop());
process.on('SIGINT', () => stop());

try {
  // Contournement : startTestDatabase attend le contexte d'un test
  // node:test, dont elle n'utilise que after(fn) pour programmer
  // l'effacement du schéma. On lui passe un objet qui offre ce seul
  // after(), pour réutiliser l'outil d'ADR-0002 plutôt que d'en écrire une
  // copie.
  const db = await startTestDatabase({ after: (cleanup) => cleanups.push(cleanup) });
  await seed(db);

  const app = createApp({
    db,
    nowPlaying: createNowPlayingService({ readStreamTitle: readSimulatedStreamTitle }),
  });
  server = app.listen(API_PORT);
  // Asynchrone : attend « listening », ou rejette sur « error » (port pris).
  await once(server, 'listening');
  console.log(`API de test à l'écoute sur http://localhost:${API_PORT} (schéma jetable)`);
} catch (error) {
  // Migrations, données ou port en échec : on efface ce qui a été créé et
  // on sort en erreur, pour que Playwright n'attende pas l'API pour rien.
  // Sécurité : le code de l'erreur (ex. 42P01, EADDRINUSE) suffit à
  // comprendre ; son message brut peut citer l'hôte de la base.
  console.error('Démarrage de l’API de test impossible :', error.code ?? error.name);
  await stop(1);
}
