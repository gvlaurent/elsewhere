// Rôle : démarre l'API d'Elsewhere pour les tests de bout en bout (ELS-28,
// ADR-0013). Playwright le lance avant les tests (webServer, dans
// playwright.config.js) et l'arrête après. Jamais utilisé en production.
//
// Ce qu'il fait, dans l'ordre :
// 1. crée un schéma PostgreSQL jetable chez Supabase et y joue toutes les
//    migrations, avec l'outil des tests de l'API (ADR-0002). Les vraies
//    tables ne sont jamais touchées ;
// 2. y écrit les lieux, les stations et leurs thèmes de test
//    (support/test-data.js), sans appeler Radio Browser ;
// 3. démarre la vraie application (createApp) sur ce schéma, avec un seul
//    changement : le client ICY, qui lirait le titre dans le flux d'une
//    vraie radio, est remplacé par un faux qui répond le texte prévu ;
// 4. à l'arrêt (SIGTERM envoyé par Playwright, ou Ctrl+C), efface le schéma.
//
// Lancé depuis le dossier api/ (cwd réglé par playwright.config.js) : ainsi
// --env-file lit api/.env, et le chemin du certificat de Supabase
// (DATABASE_CA_CERT=certs/…) se lit comme pour l'API.
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../api/src/app.js';
import { startTestDatabase } from '../../api/src/db/start-database-for-tests.js';
import { createNowPlayingService } from '../../api/src/services/now-playing-service.js';
import { PLACES } from '../support/test-data.js';

const port = Number(process.env.E2E_API_PORT ?? 3100);

// Écrit le jeu de données dans le schéma jetable. Reçoit le pool (dont
// chaque connexion vise ce schéma) ; ne renvoie rien.
// SQL : toujours paramétré ($1, $2…), même pour des données de test, comme
// partout dans le projet. Ce script est un outil de test, comme les
// fichiers *.test.js de l'API : il peut écrire en base sans repository.
async function seed(db) {
  for (const place of PLACES) {
    const { rows } = await db.query(
      `INSERT INTO places (name, country_code, country_name, timezone)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [place.name, place.countryCode, place.countryName, place.timezone],
    );
    const placeId = rows[0].id;
    for (const station of place.stations) {
      const inserted = await db.query(
        `INSERT INTO stations (external_id, place_id, name, stream_url)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [randomUUID(), placeId, station.name, station.streamUrl],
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
// schéma et la fermeture du pool.
const cleanups = [];

// Contournement : startTestDatabase attend le contexte d'un test node:test,
// dont elle n'utilise que after(fn) pour programmer l'effacement du schéma.
// On lui passe un objet qui offre ce seul after(), pour réutiliser l'outil
// d'ADR-0002 tel quel plutôt que d'en écrire une copie.
const db = await startTestDatabase({ after: (cleanup) => cleanups.push(cleanup) });
await seed(db);

const app = createApp({
  db,
  nowPlaying: createNowPlayingService({ readStreamTitle: readSimulatedStreamTitle }),
});
const server = app.listen(port);
await once(server, 'listening');
console.log(`API de test à l'écoute sur http://localhost:${port} (schéma jetable)`);

// Arrête l'API et efface le schéma jetable. Appelée une seule fois, au
// premier signal d'arrêt. Ne reçoit rien ; termine le processus.
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  // closeAllConnections : les connexions restées ouvertes par le navigateur
  // (keep-alive) ne doivent pas retarder l'arrêt.
  server.closeAllConnections();
  server.close();
  try {
    // Asynchrone : DROP SCHEMA … CASCADE, puis fermeture du pool.
    for (const cleanup of cleanups) await cleanup();
    console.log('Schéma jetable effacé.');
  } catch (error) {
    // Sécurité : seul le message part dans le journal, jamais l'adresse de
    // la base (qui contient son mot de passe).
    console.error('Effacement du schéma jetable impossible :', error.message);
    process.exitCode = 1;
  }
  process.exit();
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
