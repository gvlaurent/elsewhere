// Rôle : vérifie le passeport de bout en bout, par HTTP, comme le
// navigateur (F6) : la liste des pays et les moments d'un pays, sur
// l'application assemblée (createApp) branchée à une base jetable. C'est
// ici que vivent les tests d'accès : sans session (401), entrée invalide
// (400), pays sans moment (404) et un membre B face au passeport de A.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { startApp, sendRequest } from '../start-app-for-tests.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';

const PASSWORD = 'radio de Dakar le soir';

// Démarre l'API sur une base jetable. Renvoie { db, url } ; url complète un
// chemin (« /api/passport ») en adresse complète.
async function startPassportApi(t) {
  const db = await startTestDatabase(t);
  const baseUrl = await startApp(t, createApp({ db }));
  return { db, url: (path) => `${baseUrl}${path}` };
}

// Inscrit un membre. Renvoie { cookie, id } : son cookie de session
// (« nom=valeur ») et son identifiant, lu dans la réponse.
async function signUp(url, email) {
  const response = await sendRequest(url('/api/auth/register'), {
    method: 'POST',
    body: { email, password: PASSWORD, consent: true },
  });
  assert.equal(response.status, 201);
  return { cookie: response.setCookies[0].split(';')[0], id: response.json.user.id };
}

// Écrit un moment directement en base pour un membre (sans station : le
// passeport ne lit que les copies du moment). Renvoie son identifiant.
async function insertMoment(db, userId, { countryCode, countryName, keptAt, placeName = 'Ville' }) {
  const { rows } = await db.query(
    `INSERT INTO moments (
       user_id, station_name, place_name, country_code, country_name, kept_at, local_time
     )
     VALUES ($1, 'Radio de test', $2, $3, $4, $5, $5::timestamptz AT TIME ZONE 'UTC')
     RETURNING id`,
    [userId, placeName, countryCode, countryName, keptAt],
  );
  return rows[0].id;
}

test('sans session, le passeport et un pays répondent 401', requiresDatabase, async (t) => {
  const { url } = await startPassportApi(t);

  const passport = await sendRequest(url('/api/passport'));
  const country = await sendRequest(url('/api/passport/NG'));

  assert.deepEqual([passport.status, country.status], [401, 401]);
  assert.equal(passport.json.error.message, 'Connexion requise');
});

test('un membre sans moment reçoit un passeport vide', requiresDatabase, async (t) => {
  const { url } = await startPassportApi(t);
  const julien = await signUp(url, 'julien@example.com');

  const response = await sendRequest(url('/api/passport'), { cookie: julien.cookie });

  assert.equal(response.status, 200);
  assert.deepEqual(response.json, { countries: [] });
});

test('le passeport range les pays du plus récemment visité au plus ancien, avec leur nombre de moments', requiresDatabase, async (t) => {
  const { db, url } = await startPassportApi(t);
  const julien = await signUp(url, 'julien@example.com');
  await insertMoment(db, julien.id, { countryCode: 'NG', countryName: 'Nigeria', keptAt: '2026-11-20T10:00:00Z' });
  await insertMoment(db, julien.id, { countryCode: 'SN', countryName: 'Sénégal', keptAt: '2026-11-25T10:00:00Z' });
  await insertMoment(db, julien.id, { countryCode: 'NG', countryName: 'Nigeria', keptAt: '2026-11-27T10:00:00Z' });

  const response = await sendRequest(url('/api/passport'), { cookie: julien.cookie });

  assert.equal(response.status, 200);
  assert.deepEqual(response.json.countries, [
    {
      countryCode: 'NG', countryName: 'Nigeria', momentCount: 2,
      lastKeptAt: '2026-11-27T10:00:00.000Z', lastLocalTime: '2026-11-27T10:00:00',
    },
    {
      countryCode: 'SN', countryName: 'Sénégal', momentCount: 1,
      lastKeptAt: '2026-11-25T10:00:00.000Z', lastLocalTime: '2026-11-25T10:00:00',
    },
  ]);
});

test('un pays renvoie ses moments du plus récent au plus ancien, au format de GET /api/moments', requiresDatabase, async (t) => {
  const { db, url } = await startPassportApi(t);
  const julien = await signUp(url, 'julien@example.com');
  const older = await insertMoment(db, julien.id, { countryCode: 'NG', countryName: 'Nigeria', keptAt: '2026-11-20T10:00:00Z', placeName: 'Lagos' });
  await insertMoment(db, julien.id, { countryCode: 'SN', countryName: 'Sénégal', keptAt: '2026-11-25T10:00:00Z' });
  const newer = await insertMoment(db, julien.id, { countryCode: 'NG', countryName: 'Nigeria', keptAt: '2026-11-27T10:00:00Z', placeName: 'Abuja' });

  const response = await sendRequest(url('/api/passport/NG'), { cookie: julien.cookie });
  // Le code s'écrit aussi en minuscules dans l'adresse.
  const lowercase = await sendRequest(url('/api/passport/ng'), { cookie: julien.cookie });

  assert.equal(response.status, 200);
  assert.deepEqual(response.json.country, { countryCode: 'NG', countryName: 'Nigeria' });
  assert.deepEqual(response.json.moments.map((m) => m.id), [newer, older]);
  // Même format que GET /api/moments : on compare avec un moment de cette
  // route-là, plutôt qu'avec une liste écrite à la main.
  const fromMoments = await sendRequest(url('/api/moments'), { cookie: julien.cookie });
  assert.deepEqual(Object.keys(response.json.moments[0]), Object.keys(fromMoments.json.moments[0]));
  assert.deepEqual(response.json.moments[0], fromMoments.json.moments.find((m) => m.id === newer));
  assert.equal(response.json.moments[0].placeName, 'Abuja');
  assert.equal(response.json.moments[0].trackTitle, null);
  assert.deepEqual(lowercase.json, response.json);
});

test('un code de pays mal formé est refusé avec 400', requiresDatabase, async (t) => {
  const { url } = await startPassportApi(t);
  const julien = await signUp(url, 'julien@example.com');

  const tooLong = await sendRequest(url('/api/passport/NGA'), { cookie: julien.cookie });
  const digits = await sendRequest(url('/api/passport/12'), { cookie: julien.cookie });

  assert.equal(tooLong.status, 400);
  assert.deepEqual(tooLong.json.error.details.map((d) => d.field), ['countryCode']);
  assert.equal(digits.status, 400);
});

test('un membre B ne voit jamais les pays ni les moments d\'un membre A', requiresDatabase, async (t) => {
  const { db, url } = await startPassportApi(t);
  const aminata = await signUp(url, 'aminata@example.com');
  const julien = await signUp(url, 'julien@example.com');
  await insertMoment(db, aminata.id, { countryCode: 'SN', countryName: 'Sénégal', keptAt: '2026-11-25T10:00:00Z' });

  const passportOfJulien = await sendRequest(url('/api/passport'), { cookie: julien.cookie });
  const senegalForJulien = await sendRequest(url('/api/passport/SN'), { cookie: julien.cookie });
  const unknownForJulien = await sendRequest(url('/api/passport/ZZ'), { cookie: julien.cookie });

  assert.deepEqual(passportOfJulien.json, { countries: [] });
  // Le pays d'un autre membre et un pays inconnu : réponses identiques.
  assert.equal(senegalForJulien.status, 404);
  assert.deepEqual(senegalForJulien.json, unknownForJulien.json);
  assert.deepEqual(senegalForJulien.json, { error: { message: 'Pays absent de votre passeport', details: [] } });
  const senegalForAminata = await sendRequest(url('/api/passport/SN'), { cookie: aminata.cookie });
  assert.equal(senegalForAminata.status, 200);
  assert.equal(senegalForAminata.json.moments.length, 1);
});

test('A et B ont des moments dans le même pays : chacun ne voit et ne compte que les siens', requiresDatabase, async (t) => {
  const { db, url } = await startPassportApi(t);
  const aminata = await signUp(url, 'aminata@example.com');
  const julien = await signUp(url, 'julien@example.com');
  const ofAminata = [
    await insertMoment(db, aminata.id, { countryCode: 'SN', countryName: 'Sénégal', keptAt: '2026-11-20T10:00:00Z' }),
    await insertMoment(db, aminata.id, { countryCode: 'SN', countryName: 'Sénégal', keptAt: '2026-11-28T10:00:00Z' }),
  ];
  const ofJulien = await insertMoment(db, julien.id, { countryCode: 'SN', countryName: 'Sénégal', keptAt: '2026-11-25T10:00:00Z' });

  const passportOfJulien = await sendRequest(url('/api/passport'), { cookie: julien.cookie });
  const senegalOfJulien = await sendRequest(url('/api/passport/SN'), { cookie: julien.cookie });
  const passportOfAminata = await sendRequest(url('/api/passport'), { cookie: aminata.cookie });
  const senegalOfAminata = await sendRequest(url('/api/passport/SN'), { cookie: aminata.cookie });

  // Le compte et la date du dernier moment ne mêlent jamais les deux membres.
  assert.deepEqual(passportOfJulien.json.countries.map((c) => [c.countryCode, c.momentCount, c.lastKeptAt]), [
    ['SN', 1, '2026-11-25T10:00:00.000Z'],
  ]);
  assert.deepEqual(senegalOfJulien.json.moments.map((m) => m.id), [ofJulien]);
  assert.deepEqual(passportOfAminata.json.countries.map((c) => [c.countryCode, c.momentCount, c.lastKeptAt]), [
    ['SN', 2, '2026-11-28T10:00:00.000Z'],
  ]);
  assert.deepEqual(senegalOfAminata.json.moments.map((m) => m.id), [ofAminata[1], ofAminata[0]]);
});
