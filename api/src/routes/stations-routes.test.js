// Rôle : vérifie de bout en bout, par HTTP, la route du titre en cours
// GET /api/stations/:id/now-playing (ELS-71), sur l'application assemblée
// (createApp) branchée à une base jetable. Le flux de la station est
// simulé : aucun appel réseau. Aucune connexion n'est demandée : on écoute
// sans compte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { startApp, sendRequest } from '../start-app-for-tests.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';
import { upsertPlace } from '../repositories/places-repository.js';
import { upsertStations } from '../repositories/stations-repository.js';
import { createNowPlayingService } from '../services/now-playing-service.js';
import { NOW_PLAYING_MAX_PER_MINUTE } from '../middlewares/now-playing-rate-limit.js';

// Démarre l'API sur une base jetable avec deux stations à Dakar, dont une
// masquée. Le flux est simulé par streamTexts ({ adresse: texte annoncé }),
// et chaque adresse lue est notée dans reads. Reçoit le contexte du test et
// streamTexts ; renvoie { db, url, reads, teranga, hidden }.
async function startStationsApi(t, streamTexts) {
  const db = await startTestDatabase(t);
  const dakar = await upsertPlace(db, {
    name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar',
  });
  await upsertStations(db, dakar.id, [
    { externalId: '00000000-0000-4000-8000-000000000001', name: 'Radio Teranga', streamUrl: 'https://stream.example/1', homepageUrl: null },
    { externalId: '00000000-0000-4000-8000-000000000002', name: 'Station masquée', streamUrl: 'https://stream.example/2', homepageUrl: null },
  ]);
  await db.query("UPDATE stations SET status = 'hidden' WHERE name = 'Station masquée'");
  const { rows } = await db.query('SELECT id, name FROM stations ORDER BY name');
  const teranga = rows.find((row) => row.name === 'Radio Teranga');
  const hidden = rows.find((row) => row.name === 'Station masquée');

  const reads = [];
  const nowPlaying = createNowPlayingService({
    readStreamTitle: async (url) => {
      reads.push(url);
      return streamTexts[url] ?? null;
    },
  });
  const baseUrl = await startApp(t, createApp({ db, nowPlaying }));
  return { db, url: (path) => `${baseUrl}${path}`, reads, teranga, hidden };
}

test('GET /api/stations/:id/now-playing lit le flux, écrit le titre et le renvoie, sans compte', requiresDatabase, async (t) => {
  const { db, url, reads, teranga } = await startStationsApi(t, {
    'https://stream.example/1': "Youssou N'Dour - Birima",
  });

  const response = await sendRequest(url(`/api/stations/${teranga.id}/now-playing`));

  assert.equal(response.status, 200);
  assert.equal(response.json.stationId, teranga.id);
  assert.equal(response.json.title, "Youssou N'Dour – Birima");
  assert.match(response.json.readAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.deepEqual(Object.keys(response.json).sort(), ['readAt', 'stationId', 'title']);
  assert.deepEqual(reads, ['https://stream.example/1']);

  const { rows: [row] } = await db.query('SELECT last_title, last_title_read_at FROM stations WHERE id = $1', [teranga.id]);
  assert.equal(row.last_title, "Youssou N'Dour – Birima");
  assert.equal(row.last_title_read_at.toISOString(), response.json.readAt);
});

test('un second appel dans les 25 s renvoie la valeur en base sans relire le flux', requiresDatabase, async (t) => {
  const { url, reads, teranga } = await startStationsApi(t, { 'https://stream.example/1': 'Fela Kuti - Zombie' });

  const first = await sendRequest(url(`/api/stations/${teranga.id}/now-playing`));
  const second = await sendRequest(url(`/api/stations/${teranga.id}/now-playing`));

  assert.deepEqual(second.json, first.json);
  assert.equal(reads.length, 1);
});

test('un faux titre efface l\'ancien titre : la réponse est sans titre', requiresDatabase, async (t) => {
  const { db, url, teranga } = await startStationsApi(t, { 'https://stream.example/1': 'GOSPEL - SHOW Bloco3' });
  await db.query(
    "UPDATE stations SET last_title = 'Ancien – Titre', last_title_read_at = now() - interval '1 minute' WHERE id = $1",
    [teranga.id],
  );

  const response = await sendRequest(url(`/api/stations/${teranga.id}/now-playing`));

  assert.deepEqual(response.json, { stationId: teranga.id, title: null, readAt: null });
  const { rows: [row] } = await db.query('SELECT last_title, last_title_read_at FROM stations WHERE id = $1', [teranga.id]);
  assert.deepEqual(row, { last_title: null, last_title_read_at: null });
});

test('le serveur lit l\'adresse enregistrée en base, jamais une adresse envoyée par le navigateur', requiresDatabase, async (t) => {
  const { url, reads, teranga } = await startStationsApi(t, {});

  const response = await sendRequest(
    url(`/api/stations/${teranga.id}/now-playing?streamUrl=https%3A%2F%2Finterne.example%2F&url=http%3A%2F%2F169.254.169.254%2F`),
  );

  assert.equal(response.status, 200);
  assert.deepEqual(reads, ['https://stream.example/1']);
});

test('station inconnue ou masquée : 404, sans lire de flux', requiresDatabase, async (t) => {
  const { url, reads, teranga, hidden } = await startStationsApi(t, {});

  for (const id of [hidden.id, teranga.id + 1000]) {
    const response = await sendRequest(url(`/api/stations/${id}/now-playing`));
    assert.equal(response.status, 404, `station ${id}`);
    assert.deepEqual(response.json, { error: { message: 'Station introuvable', details: [] } });
  }
  assert.equal(reads.length, 0);
});

test('un identifiant qui n\'est pas fait de chiffres seulement : 400', requiresDatabase, async (t) => {
  const { url, reads } = await startStationsApi(t, {});

  for (const id of ['abc', '0', '-3', '1.5', '1e3', '0x10', '%201', '2147483648']) {
    const response = await sendRequest(url(`/api/stations/${id}/now-playing`));
    assert.equal(response.status, 400, `identifiant ${id}`);
  }
  assert.equal(reads.length, 0);
});

// --- Limite par visiteur (ELS-90, ADR-0023) ---
// Ces tests n'ont pas besoin de base : le service du titre en cours est
// remplacé par un service simulé, qui compte ses appels et répond tout de
// suite. Ils prouvent la limite de la route, pas la lecture des flux.

// Démarre l'API avec un service du titre en cours simulé. Reçoit le
// contexte du test ; renvoie { url, calls }, calls comptant les appels
// arrivés jusqu'au service.
async function startRateLimitedApi(t) {
  const calls = { count: 0 };
  const nowPlaying = {
    getNowPlaying: async (db, stationId) => {
      calls.count += 1;
      return { stationId, title: null, readAt: null };
    },
  };
  const baseUrl = await startApp(t, createApp({ nowPlaying }));
  return { url: (path) => `${baseUrl}${path}`, calls };
}

// Demande le titre en cours de la station 7, comme le navigateur, depuis
// l'adresse IP donnée : derrière les relais de Render, l'API la lit dans
// l'en-tête X-Forwarded-For. Renvoie la réponse de fetch.
function askFrom(url, ip) {
  return fetch(url('/api/stations/7/now-playing'), { headers: { 'X-Forwarded-For': ip } });
}

test('now-playing : 120 demandes par minute passent pour un même visiteur, la 121e reçoit 429 dans le format commun', async (t) => {
  const { url, calls } = await startRateLimitedApi(t);

  for (let n = 1; n <= NOW_PLAYING_MAX_PER_MINUTE; n += 1) {
    const response = await askFrom(url, '203.0.113.7');
    assert.equal(response.status, 200, `demande ${n}`);
    await response.arrayBuffer();
  }
  const refused = await askFrom(url, '203.0.113.7');

  assert.equal(NOW_PLAYING_MAX_PER_MINUTE, 120);
  assert.equal(refused.status, 429);
  assert.deepEqual(await refused.json(), {
    error: { message: 'Trop de demandes de titres. Réessaie dans une minute.', details: [] },
  });
  // Les en-têtes normalisés disent la règle au navigateur (format IETF).
  assert.match(refused.headers.get('ratelimit-policy'), /q=120; w=60/);
  // La demande refusée n'a pas atteint le service : aucun flux ouvert.
  assert.equal(calls.count, NOW_PLAYING_MAX_PER_MINUTE);
});

test('now-playing : la limite est comptée par adresse IP, un autre visiteur n\'est pas freiné', async (t) => {
  const { url } = await startRateLimitedApi(t);
  for (let n = 0; n <= NOW_PLAYING_MAX_PER_MINUTE; n += 1) {
    await (await askFrom(url, '203.0.113.7')).arrayBuffer();
  }

  const other = await askFrom(url, '198.51.100.20');

  assert.equal(other.status, 200);
  assert.deepEqual(await other.json(), { stationId: 7, title: null, readAt: null });
});

test('now-playing : une demande mal formée compte aussi dans la limite', async (t) => {
  const { url, calls } = await startRateLimitedApi(t);
  for (let n = 0; n < NOW_PLAYING_MAX_PER_MINUTE; n += 1) {
    const response = await fetch(url('/api/stations/abc/now-playing'), { headers: { 'X-Forwarded-For': '203.0.113.9' } });
    assert.equal(response.status, 400);
    await response.arrayBuffer();
  }

  const refused = await askFrom(url, '203.0.113.9');

  assert.equal(refused.status, 429);
  assert.equal(calls.count, 0);
});

test('la limite ne touche que now-playing : les autres routes publiques ne sont pas freinées', async (t) => {
  const { url } = await startRateLimitedApi(t);
  for (let n = 0; n <= NOW_PLAYING_MAX_PER_MINUTE; n += 1) {
    await (await askFrom(url, '203.0.113.7')).arrayBuffer();
  }

  const health = await fetch(url('/api/health'), { headers: { 'X-Forwarded-For': '203.0.113.7' } });

  assert.notEqual(health.status, 429);
});
