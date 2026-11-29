// Rôle : vérifie l'accès aux données des stations (stations-repository.js)
// sur une vraie base PostgreSQL, dans un schéma jetable : insertion ou mise
// à jour sans doublon, statut d'admin respecté, requêtes paramétrées,
// lecture et écriture du titre en cours (ELS-71).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  findActiveStationsByPlace,
  findStationForNowPlaying,
  findStationWithPlace,
  saveStationTitle,
  upsertStations,
} from './stations-repository.js';
import { upsertPlace } from './places-repository.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';

const coolFm = {
  externalId: '9617a958-0601-11e8-ae97-52543be04c81',
  name: 'Cool FM',
  streamUrl: 'https://stream.example/cool',
  homepageUrl: 'https://coolfm.example/',
};
const rhythm = {
  externalId: '0b1d1a2e-3c4d-4e5f-8a9b-0c1d2e3f4a5b',
  name: 'Rhythm 93.7',
  streamUrl: 'https://stream.example/rhythm',
  homepageUrl: null,
};

// Prépare une base jetable avec le lieu Lagos. Renvoie { db, placeId }.
async function setup(t) {
  const db = await startTestDatabase(t);
  const place = await upsertPlace(db, {
    name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  });
  return { db, placeId: place.id };
}

test('upsertStations insère les nouvelles stations et les compte', requiresDatabase, async (t) => {
  const { db, placeId } = await setup(t);

  const result = await upsertStations(db, placeId, [coolFm, rhythm]);

  assert.deepEqual(result, { inserted: 2, updated: 0 });
  const { rows } = await db.query(
    'SELECT external_id, place_id, name, stream_url, homepage_url, status FROM stations ORDER BY name',
  );
  assert.deepEqual(rows, [
    {
      external_id: coolFm.externalId, place_id: placeId, name: 'Cool FM',
      stream_url: coolFm.streamUrl, homepage_url: coolFm.homepageUrl, status: 'active',
    },
    {
      external_id: rhythm.externalId, place_id: placeId, name: 'Rhythm 93.7',
      stream_url: rhythm.streamUrl, homepage_url: null, status: 'active',
    },
  ]);
});

test('une seconde importation identique ne crée aucun doublon et ne modifie rien', requiresDatabase, async (t) => {
  const { db, placeId } = await setup(t);
  await upsertStations(db, placeId, [coolFm, rhythm]);

  const result = await upsertStations(db, placeId, [coolFm, rhythm]);

  assert.deepEqual(result, { inserted: 0, updated: 0 });
  const { rows } = await db.query('SELECT count(*) AS total FROM stations');
  assert.equal(rows[0].total, '2');
});

test('une station déjà connue qui a changé est mise à jour (ON CONFLICT)', requiresDatabase, async (t) => {
  const { db, placeId } = await setup(t);
  await upsertStations(db, placeId, [coolFm]);

  const result = await upsertStations(db, placeId, [
    { ...coolFm, name: 'Cool FM 96.9', streamUrl: 'https://stream.example/cool-hd' },
  ]);

  assert.deepEqual(result, { inserted: 0, updated: 1 });
  const { rows } = await db.query('SELECT name, stream_url FROM stations');
  assert.deepEqual(rows, [{ name: 'Cool FM 96.9', stream_url: 'https://stream.example/cool-hd' }]);
});

test('une station masquée par un admin le reste après la mise à jour (C10)', requiresDatabase, async (t) => {
  const { db, placeId } = await setup(t);
  await upsertStations(db, placeId, [coolFm]);
  await db.query("UPDATE stations SET status = 'hidden' WHERE external_id = $1", [coolFm.externalId]);

  await upsertStations(db, placeId, [{ ...coolFm, name: 'Cool FM 96.9' }]);

  const { rows } = await db.query('SELECT status FROM stations');
  assert.equal(rows[0].status, 'hidden');
});

test('une liste vide ne lance aucune requête et renvoie zéro', requiresDatabase, async (t) => {
  const { db, placeId } = await setup(t);

  assert.deepEqual(await upsertStations(db, placeId, []), { inserted: 0, updated: 0 });
});

test('un nom qui ressemble à du SQL est enregistré tel quel (injection SQL)', requiresDatabase, async (t) => {
  const { db, placeId } = await setup(t);
  const tricky = "Radio'); DROP TABLE stations; --";

  await upsertStations(db, placeId, [{ ...coolFm, name: tricky }]);

  const { rows } = await db.query('SELECT name FROM stations');
  assert.deepEqual(rows, [{ name: tricky }]);
});

// --- Stations actives d'un lieu, pour le tableau du direct (ELS-23) ---

test('findActiveStationsByPlace renvoie les stations actives du lieu, triées par nom, avec leur dernier titre', requiresDatabase, async (t) => {
  const { db, placeId } = await setup(t);
  const accra = await upsertPlace(db, {
    name: 'Accra', countryCode: 'GH', countryName: 'Ghana', timezone: 'Africa/Accra',
  });
  const hidden = { ...coolFm, externalId: '11111111-1111-4111-8111-111111111111', name: 'Masquée FM', streamUrl: 'https://stream.example/hidden' };
  const elsewhere = { ...coolFm, externalId: '22222222-2222-4222-8222-222222222222', name: 'Joy FM', streamUrl: 'https://stream.example/joy' };
  await upsertStations(db, placeId, [rhythm, coolFm, hidden]);
  await upsertStations(db, accra.id, [elsewhere]);
  await db.query("UPDATE stations SET status = 'hidden' WHERE name = 'Masquée FM'");
  const readAt = new Date('2026-11-28T21:56:00Z');
  await db.query(
    'UPDATE stations SET last_title = $1, last_title_read_at = $2 WHERE external_id = $3',
    ['Burna Boy – Ye', readAt, coolFm.externalId],
  );

  const stations = await findActiveStationsByPlace(db, placeId);

  assert.deepEqual(stations.map((s) => s.name), ['Cool FM', 'Rhythm 93.7']);
  assert.deepEqual(stations[0], {
    id: stations[0].id,
    name: 'Cool FM',
    streamUrl: coolFm.streamUrl,
    homepageUrl: coolFm.homepageUrl,
    lastTitle: 'Burna Boy – Ye',
    lastTitleReadAt: readAt,
  });
  assert.equal(stations[1].lastTitle, null);
  assert.equal(stations[1].lastTitleReadAt, null);
});

// --- findStationWithPlace (ELS-19, garder un moment) ---

test('findStationWithPlace renvoie la station, son dernier titre et son lieu', requiresDatabase, async (t) => {
  const { db, placeId } = await setup(t);
  await upsertStations(db, placeId, [coolFm]);
  const readAt = new Date('2026-11-28T20:29:00Z');
  await db.query(
    'UPDATE stations SET last_title = $1, last_title_read_at = $2, status = $3',
    ['Fela Kuti - Zombie', readAt, 'hidden'],
  );
  const { rows: [{ id }] } = await db.query('SELECT id FROM stations');

  const station = await findStationWithPlace(db, id);

  assert.deepEqual(station, {
    id,
    name: 'Cool FM',
    status: 'hidden',
    lastTitle: 'Fela Kuti - Zombie',
    lastTitleReadAt: readAt,
    placeName: 'Lagos',
    countryCode: 'NG',
    countryName: 'Nigeria',
    timezone: 'Africa/Lagos',
  });
});

test('findStationWithPlace renvoie null pour une station inconnue', requiresDatabase, async (t) => {
  const { db } = await setup(t);

  assert.equal(await findStationWithPlace(db, 999_999), null);
});

// --- Titre en cours (ELS-71) ---

test('findStationForNowPlaying renvoie l\'adresse du flux, le statut et le dernier titre', requiresDatabase, async (t) => {
  const { db, placeId } = await setup(t);
  await upsertStations(db, placeId, [coolFm]);
  const { rows: [{ id }] } = await db.query('SELECT id FROM stations');

  const station = await findStationForNowPlaying(db, id);

  assert.deepEqual(station, {
    id, name: 'Cool FM', status: 'active', streamUrl: coolFm.streamUrl, lastTitle: null, lastTitleReadAt: null,
  });
  assert.equal(await findStationForNowPlaying(db, id + 1000), null);
});

test('saveStationTitle écrit le titre et son heure, puis les efface ensemble', requiresDatabase, async (t) => {
  const { db, placeId } = await setup(t);
  await upsertStations(db, placeId, [coolFm]);
  const { rows: [{ id }] } = await db.query('SELECT id FROM stations');
  const readAt = new Date('2026-11-29T10:15:00.000Z');

  await saveStationTitle(db, id, "Burna Boy – Last Last'); DROP TABLE stations; --", readAt);
  let station = await findStationForNowPlaying(db, id);
  // Le texte ressemble à du SQL : il est enregistré tel quel (paramètres).
  assert.equal(station.lastTitle, "Burna Boy – Last Last'); DROP TABLE stations; --");
  assert.equal(station.lastTitleReadAt.toISOString(), '2026-11-29T10:15:00.000Z');

  await saveStationTitle(db, id, null, readAt);
  station = await findStationForNowPlaying(db, id);
  // L'heure est effacée avec le titre (contrainte « un titre a toujours son heure »).
  assert.equal(station.lastTitle, null);
  assert.equal(station.lastTitleReadAt, null);
});
