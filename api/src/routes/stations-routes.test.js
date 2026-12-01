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
// contexte du test et, au besoin, env : les variables d'environnement lues
// par createApp. Par défaut, un relais est cru (TRUST_PROXY_HOPS=1) : le
// client des tests joue alors le relais de Render, qui écrit l'adresse du
// visiteur à la fin de X-Forwarded-For (ELS-93, ADR-0025). Renvoie
// { url, calls }, calls comptant les appels arrivés jusqu'au service.
async function startRateLimitedApi(t, env = { TRUST_PROXY_HOPS: '1' }) {
  const calls = { count: 0 };
  const nowPlaying = {
    getNowPlaying: async (db, stationId) => {
      calls.count += 1;
      return { stationId, title: null, readAt: null };
    },
  };
  const baseUrl = await startApp(t, createApp({ nowPlaying, env }));
  return { url: (path) => `${baseUrl}${path}`, calls };
}

// Demande le titre en cours de la station 7, comme le navigateur, avec
// l'en-tête X-Forwarded-For donné : derrière les relais de Render, l'API y
// lit l'adresse du visiteur. Renvoie la réponse de fetch.
function askFrom(url, forwardedFor) {
  return fetch(url('/api/stations/7/now-playing'), { headers: { 'X-Forwarded-For': forwardedFor } });
}

// Lit le compte restant (r=…) de l'en-tête RateLimit d'une réponse
// (format IETF draft-8 : "300-in-1min"; r=299; t=60). Renvoie un nombre.
function remaining(response) {
  return Number(/r=(\d+)/.exec(response.headers.get('ratelimit'))[1]);
}

test('now-playing : 300 demandes par minute passent pour un même visiteur, la 301e reçoit 429 dans le format commun', async (t) => {
  const { url, calls } = await startRateLimitedApi(t);

  for (let n = 1; n <= NOW_PLAYING_MAX_PER_MINUTE; n += 1) {
    const response = await askFrom(url, '203.0.113.7');
    assert.equal(response.status, 200, `demande ${n}`);
    await response.arrayBuffer();
  }
  const refused = await askFrom(url, '203.0.113.7');

  assert.equal(NOW_PLAYING_MAX_PER_MINUTE, 300);
  assert.equal(refused.status, 429);
  assert.deepEqual(await refused.json(), {
    error: { message: 'Trop de demandes de titres. Réessaie dans une minute.', details: [] },
  });
  // Les en-têtes normalisés disent la règle au navigateur (format IETF).
  assert.match(refused.headers.get('ratelimit-policy'), /q=300; w=60/);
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

// --- Adresse du visiteur derrière les relais (ELS-93, ADR-0025) ---
// Un client peut écrire lui-même un X-Forwarded-For ; chaque relais de
// Render y ajoute à la fin l'adresse d'où vient la demande. Seules les
// dernières entrées, écrites par les relais, doivent compter.

test('un X-Forwarded-For écrit par le client ne change plus l\'adresse vue par la limite', async (t) => {
  // Un relais cru : le visiteur 203.0.113.7 invente une adresse différente
  // à chaque demande, devant celle que le relais a écrite pour lui.
  const { url } = await startRateLimitedApi(t, { TRUST_PROXY_HOPS: '1' });

  const first = await askFrom(url, '198.51.100.1, 203.0.113.7');
  const second = await askFrom(url, '198.51.100.2, 203.0.113.7');
  const third = await askFrom(url, '203.0.113.7');

  // Un seul compteur : celui de 203.0.113.7, quoi que le client ait écrit.
  assert.deepEqual([remaining(first), remaining(second), remaining(third)], [299, 298, 297]);
});

test('le client ne peut pas contourner la limite en changeant de fausse adresse', async (t) => {
  const { url, calls } = await startRateLimitedApi(t, { TRUST_PROXY_HOPS: '1' });
  for (let n = 0; n < NOW_PLAYING_MAX_PER_MINUTE; n += 1) {
    await (await askFrom(url, `198.51.100.${n % 250}, 203.0.113.7`)).arrayBuffer();
  }

  const refused = await askFrom(url, '192.0.2.99, 203.0.113.7');

  assert.equal(refused.status, 429);
  assert.equal(calls.count, NOW_PLAYING_MAX_PER_MINUTE);
});

// Écrit l'en-tête X-Forwarded-For tel qu'il arrive à l'API derrière
// `hops` relais : d'abord ce que le client a inventé, puis une entrée par
// relais (le premier écrit l'adresse du visiteur, les suivants celle du
// relais d'avant). Le dernier relais est la connexion elle-même (ici, le
// client des tests). Reçoit les fausses entrées, l'adresse du visiteur,
// le nombre de relais et un chiffre pour varier les adresses internes.
// Renvoie le texte de l'en-tête.
function chainThroughRelays(forged, visitor, hops, variant = 0) {
  const relays = Array.from({ length: hops - 1 }, (_, i) => `10.0.${variant}.${i + 1}`);
  return [...forged, visitor, ...relays].join(', ');
}

// 2 relais : le cas d'école d'ELS-93 ; 6 : le nombre mesuré en ligne, par
// le site statique, le 1er décembre 2026 (ELS-102, ADR-0025).
for (const hops of [2, 6]) {
  test(`${hops} relais crus : l'adresse est celle écrite par le premier relais, les entrées du client sont ignorées`, async (t) => {
    const { url } = await startRateLimitedApi(t, { TRUST_PROXY_HOPS: String(hops) });

    // Le visiteur 203.0.113.7 écrit lui-même des entrées au début de
    // l'en-tête, différentes à chaque demande, et en nombre variable.
    const first = await askFrom(url, chainThroughRelays(['198.51.100.1'], '203.0.113.7', hops, 1));
    const second = await askFrom(url, chainThroughRelays(['198.51.100.2', '198.51.100.3', '198.51.100.4'], '203.0.113.7', hops, 2));
    const third = await askFrom(url, chainThroughRelays([], '203.0.113.7', hops, 3));
    const other = await askFrom(url, chainThroughRelays([], '203.0.113.8', hops, 1));

    // Un seul compteur pour 203.0.113.7, un autre pour 203.0.113.8.
    assert.deepEqual(
      [remaining(first), remaining(second), remaining(third), remaining(other)],
      [299, 298, 297, 299],
    );
  });
}

test('par défaut, aucun relais n\'est cru : X-Forwarded-For est ignoré', async (t) => {
  // Valeur par défaut sûre : l'adresse est celle de la connexion, et deux
  // fausses adresses partagent le même compteur. console.error est rendu
  // muet : l'avertissement attendu est vérifié par le test suivant.
  t.mock.method(console, 'error', () => {});
  const { url } = await startRateLimitedApi(t, {});

  const first = await askFrom(url, '198.51.100.1');
  const second = await askFrom(url, '198.51.100.2');

  assert.deepEqual([remaining(first), remaining(second)], [299, 298]);
});

test('l\'avertissement d\'express-rate-limit est rétabli : muet avec un relais cru, il signale X-Forwarded-For sans relais', async (t) => {
  const cases = [
    { env: { TRUST_PROXY_HOPS: '1' }, warns: false },
    { env: {}, warns: true },
  ];
  for (const { env, warns } of cases) {
    const errors = t.mock.method(console, 'error', () => {});
    const { url } = await startRateLimitedApi(t, env);

    await (await askFrom(url, '203.0.113.7')).arrayBuffer();

    const messages = errors.mock.calls.map((call) => call.arguments.map(String).join(' '));
    const warned = messages.some((message) => message.includes('ERR_ERL_UNEXPECTED_X_FORWARDED_FOR'));
    assert.equal(warned, warns, `TRUST_PROXY_HOPS=${env.TRUST_PROXY_HOPS ?? '(absent)'} : ${messages.join('\n')}`);
    errors.mock.restore();
  }
});

test('une valeur invalide de TRUST_PROXY_HOPS empêche l\'application de démarrer', () => {
  assert.throws(() => createApp({ nowPlaying: {}, env: { TRUST_PROXY_HOPS: 'true' } }), /TRUST_PROXY_HOPS/);
});
