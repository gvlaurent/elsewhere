// Rôle : vérifie les moments de bout en bout, par HTTP, comme le navigateur
// (F5, F6) : garder, lister et supprimer, sur l'application assemblée
// (createApp) branchée à une base jetable. C'est ici que vivent les tests
// d'accès : sans session (401), et d'un membre à l'autre (404).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { startApp, sendRequest } from '../start-app-for-tests.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';
import { upsertPlace } from '../repositories/places-repository.js';
import { upsertStations } from '../repositories/stations-repository.js';

const PASSWORD = 'radio de Lagos le soir';

// Démarre l'API sur une base jetable qui contient le lieu Lagos et la
// station Cool FM (titre lu il y a une minute). Les 11 thèmes de la liste
// fermée y sont déjà, écrits par la migration 003 : le test utilise
// « highlife ». Renvoie { db, url, stationId, themeId } ; url complète un
// chemin (« /api/moments ») en adresse complète.
async function startMomentsApi(t) {
  const db = await startTestDatabase(t);
  const baseUrl = await startApp(t, createApp({ db }));
  const place = await upsertPlace(db, {
    name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  });
  await upsertStations(db, place.id, [{
    externalId: '9617a958-0601-11e8-ae97-52543be04c81',
    name: 'Cool FM',
    streamUrl: 'https://stream.example/cool',
    homepageUrl: null,
  }]);
  // Le titre est écrit avec l'heure de la base, moins une minute : il est
  // « récent » au sens de la règle des 5 minutes.
  const { rows: [station] } = await db.query(
    `UPDATE stations
     SET last_title = 'Fela Kuti - Zombie', last_title_read_at = now() - interval '1 minute'
     RETURNING id`,
  );
  const { rows: [theme] } = await db.query("SELECT id FROM themes WHERE slug = 'highlife'");
  return { db, url: (path) => `${baseUrl}${path}`, stationId: station.id, themeId: theme.id };
}

// Inscrit un membre et renvoie son cookie de session (« nom=valeur »).
async function signUp(url, email) {
  const response = await sendRequest(url('/api/auth/register'), {
    method: 'POST',
    body: { email, password: PASSWORD, consent: true },
  });
  assert.equal(response.status, 201);
  return response.setCookies[0].split(';')[0];
}

// Garde un moment pour le membre de ce cookie. Renvoie la réponse.
function keep(url, cookie, body) {
  return sendRequest(url('/api/moments'), { method: 'POST', cookie, body });
}

test('sans session, garder, lister et supprimer répondent 401', requiresDatabase, async (t) => {
  const { db, url, stationId } = await startMomentsApi(t);

  const kept = await keep(url, undefined, { stationId });
  const listed = await sendRequest(url('/api/moments'));
  const deleted = await sendRequest(url('/api/moments/1'), { method: 'DELETE' });

  assert.deepEqual([kept.status, listed.status, deleted.status], [401, 401, 401]);
  assert.equal(listed.json.error.message, 'Connexion requise');
  const { rows } = await db.query('SELECT count(*) AS total FROM moments');
  assert.equal(rows[0].total, '0');
});

test('garder un moment avec un thème : 201 et le moment en camelCase, sans user_id', requiresDatabase, async (t) => {
  const { url, stationId, themeId } = await startMomentsApi(t);
  const julien = await signUp(url, 'julien@example.com');

  const response = await keep(url, julien, { stationId, themeSlug: 'highlife', seenTitle: 'Fela Kuti - Zombie' });

  assert.equal(response.status, 201);
  const moment = response.json.moment;
  assert.deepEqual(Object.keys(moment).sort(), [
    'countryCode', 'countryName', 'id', 'keptAt', 'localTime', 'placeName',
    'stationId', 'stationName', 'themeId', 'themeName', 'trackTitle',
  ]);
  assert.equal(moment.stationId, stationId);
  assert.equal(moment.stationName, 'Cool FM');
  assert.equal(moment.placeName, 'Lagos');
  assert.equal(moment.countryCode, 'NG');
  assert.equal(moment.countryName, 'Nigeria');
  assert.equal(moment.themeId, themeId);
  assert.equal(moment.themeName, 'Highlife');
  assert.equal(moment.trackTitle, 'Fela Kuti - Zombie');
  assert.ok(Math.abs(Date.now() - Date.parse(moment.keptAt)) < 60_000);
  // Lagos est à UTC+1 toute l'année : l'heure locale a une heure d'avance.
  const expectedLocal = new Date(Date.parse(moment.keptAt) + 3_600_000).toISOString().slice(0, 19);
  assert.equal(moment.localTime, expectedLocal);
});

test('garder un moment sans thème : themeId et themeName sont null', requiresDatabase, async (t) => {
  const { url, stationId } = await startMomentsApi(t);
  const julien = await signUp(url, 'julien@example.com');

  const response = await keep(url, julien, { stationId });

  assert.equal(response.status, 201);
  assert.equal(response.json.moment.themeId, null);
  assert.equal(response.json.moment.themeName, null);
});

test('un titre lu il y a plus de 5 minutes n\'est pas gardé : trackTitle est null', requiresDatabase, async (t) => {
  const { db, url, stationId } = await startMomentsApi(t);
  await db.query("UPDATE stations SET last_title_read_at = now() - interval '6 minutes'");
  const julien = await signUp(url, 'julien@example.com');

  const response = await keep(url, julien, { stationId, seenTitle: 'Fela Kuti - Zombie' });

  assert.equal(response.status, 201);
  assert.equal(response.json.moment.trackTitle, null);
});

test('le navigateur ne peut pas imposer un titre : trackTitle et localTime envoyés sont ignorés', requiresDatabase, async (t) => {
  const { url, stationId } = await startMomentsApi(t);
  const julien = await signUp(url, 'julien@example.com');

  const response = await keep(url, julien, {
    stationId,
    seenTitle: 'Fela Kuti - Zombie',
    trackTitle: 'Titre inventé',
    localTime: '2000-01-01T00:00:00',
  });

  assert.equal(response.status, 201);
  assert.equal(response.json.moment.trackTitle, 'Fela Kuti - Zombie');
  assert.notEqual(response.json.moment.localTime, '2000-01-01T00:00:00');
});

// Jamais de faux titre en différé (ELS-26) : le titre n'est gardé que s'il
// est celui que l'écran affichait, et encore frais côté serveur.
test('un titre vu qui n\'est pas le titre frais, ou aucun titre vu : trackTitle est null', requiresDatabase, async (t) => {
  const { url, stationId } = await startMomentsApi(t);
  const julien = await signUp(url, 'julien@example.com');

  const invented = await keep(url, julien, { stationId, seenTitle: 'Titre inventé' });
  const unavailable = await keep(url, julien, { stationId, seenTitle: null });
  const absent = await keep(url, julien, { stationId });

  assert.deepEqual(
    [invented.status, unavailable.status, absent.status],
    [201, 201, 201],
  );
  assert.deepEqual(
    [invented.json.moment.trackTitle, unavailable.json.moment.trackTitle, absent.json.moment.trackTitle],
    [null, null, null],
  );
});

test('une station masquée, inconnue, ou un thème inconnu : 404, rien n\'est gardé', requiresDatabase, async (t) => {
  const { db, url, stationId } = await startMomentsApi(t);
  const julien = await signUp(url, 'julien@example.com');

  const unknownStation = await keep(url, julien, { stationId: 999_999 });
  const unknownTheme = await keep(url, julien, { stationId, themeSlug: 'polka' });
  await db.query("UPDATE stations SET status = 'hidden'");
  const hidden = await keep(url, julien, { stationId });

  assert.equal(unknownStation.status, 404);
  assert.equal(unknownStation.json.error.message, 'Station introuvable');
  assert.equal(unknownTheme.status, 404);
  assert.equal(unknownTheme.json.error.message, 'Thème introuvable');
  assert.equal(hidden.status, 404);
  assert.equal(hidden.json.error.message, 'Station introuvable');
  const { rows } = await db.query('SELECT count(*) AS total FROM moments');
  assert.equal(rows[0].total, '0');
});

test('une entrée invalide est refusée avec 400 et ses champs fautifs', requiresDatabase, async (t) => {
  const { url } = await startMomentsApi(t);
  const julien = await signUp(url, 'julien@example.com');

  const wrongTypes = await keep(url, julien, { stationId: 'abc', themeSlug: '../auth', seenTitle: 42 });
  const missing = await keep(url, julien, {});
  // Au-delà du plus grand entier de PostgreSQL : refusé avant d'atteindre la base.
  const tooBig = await keep(url, julien, { stationId: 2_147_483_648 });
  const badId = await sendRequest(url('/api/moments/abc'), { method: 'DELETE', cookie: julien });

  assert.equal(wrongTypes.status, 400);
  assert.deepEqual(wrongTypes.json.error.details.map((d) => d.field), ['stationId', 'themeSlug', 'seenTitle']);
  assert.equal(missing.status, 400);
  assert.deepEqual(missing.json.error.details.map((d) => d.field), ['stationId']);
  assert.equal(tooBig.status, 400);
  assert.equal(badId.status, 400);
  assert.deepEqual(badId.json.error.details.map((d) => d.field), ['id']);
});

test('lister renvoie les moments du membre, du plus récent au plus ancien', requiresDatabase, async (t) => {
  const { url, stationId } = await startMomentsApi(t);
  const julien = await signUp(url, 'julien@example.com');
  const first = await keep(url, julien, { stationId });
  const second = await keep(url, julien, { stationId, themeSlug: 'highlife' });

  const response = await sendRequest(url('/api/moments'), { cookie: julien });

  assert.equal(response.status, 200);
  assert.deepEqual(
    response.json.moments.map((m) => m.id),
    [second.json.moment.id, first.json.moment.id],
  );
  assert.equal('userId' in response.json.moments[0], false);
});

test('supprimer son moment : 204, puis il n\'est plus listé', requiresDatabase, async (t) => {
  const { url, stationId } = await startMomentsApi(t);
  const julien = await signUp(url, 'julien@example.com');
  const kept = await keep(url, julien, { stationId });

  const response = await sendRequest(url(`/api/moments/${kept.json.moment.id}`), { method: 'DELETE', cookie: julien });

  assert.equal(response.status, 204);
  assert.equal(response.json, null);
  const listed = await sendRequest(url('/api/moments'), { cookie: julien });
  assert.deepEqual(listed.json.moments, []);
});

test('un membre B ne peut ni lister ni supprimer les moments d\'un membre A', requiresDatabase, async (t) => {
  const { url, stationId } = await startMomentsApi(t);
  const aminata = await signUp(url, 'aminata@example.com');
  const julien = await signUp(url, 'julien@example.com');
  const ofAminata = await keep(url, aminata, { stationId });
  const momentPath = `/api/moments/${ofAminata.json.moment.id}`;

  const listedByJulien = await sendRequest(url('/api/moments'), { cookie: julien });
  const deletedByJulien = await sendRequest(url(momentPath), { method: 'DELETE', cookie: julien });
  const missing = await sendRequest(url('/api/moments/999999'), { method: 'DELETE', cookie: julien });

  assert.deepEqual(listedByJulien.json.moments, []);
  // Le moment d'un autre et un moment qui n'existe pas : réponses identiques.
  assert.equal(deletedByJulien.status, 404);
  assert.deepEqual(deletedByJulien.json, missing.json);
  assert.deepEqual(deletedByJulien.json, { error: { message: 'Moment introuvable', details: [] } });
  const listedByAminata = await sendRequest(url('/api/moments'), { cookie: aminata });
  assert.deepEqual(listedByAminata.json.moments.map((m) => m.id), [ofAminata.json.moment.id]);
});

test('supprimer : un identifiant qui n\'est pas fait de chiffres seulement est refusé avec 400, comme pour les lieux et les stations', requiresDatabase, async (t) => {
  const { url } = await startMomentsApi(t);
  const julien = await signUp(url, 'julien@example.com');

  // « 1.0 » et « 0x10 » seraient convertis en nombres par une simple
  // conversion : la règle commune pathId (config/zod.js) les refuse.
  for (const id of ['abc', '1.0', '0x10']) {
    const response = await sendRequest(url(`/api/moments/${id}`), { method: 'DELETE', cookie: julien });

    assert.equal(response.status, 400, id);
    assert.deepEqual(response.json, {
      error: {
        message: 'Requête invalide',
        details: [{ location: 'params', field: 'id', message: 'Identifiant invalide : des chiffres seulement' }],
      },
    });
  }
});
