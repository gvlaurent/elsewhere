// Rôle : vérifie l'accès aux données du passeport (passport-repository.js)
// sur une vraie base PostgreSQL, dans un schéma jetable : la requête
// groupée par pays (GROUP BY), son ordre, les moments d'un pays, et le
// filtre systématique par membre (un membre B ne voit rien de A).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listCountriesOfUser, listMomentsOfUserInCountry } from './passport-repository.js';
import { createUser } from './users-repository.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';

// Prépare une base jetable avec deux membres, Julien et Aminata. Renvoie
// { db, julien, aminata, insertMoment } ; insertMoment(userId, fields)
// écrit un moment directement en SQL et renvoie son identifiant.
//
// Les moments sont écrits sans station (station_id NULL) : le passeport ne
// lit que les copies gardées dans le moment, il doit marcher même quand la
// station a disparu. On ne passe pas non plus par createMoment, dont la
// forme appartient au ticket des moments.
async function setup(t) {
  const db = await startTestDatabase(t);
  const julien = await createUser(db, {
    email: 'julien@example.com', passwordHash: 'faux-hash', consentAt: new Date(),
  });
  const aminata = await createUser(db, {
    email: 'aminata@example.com', passwordHash: 'faux-hash', consentAt: new Date(),
  });

  async function insertMoment(userId, {
    countryCode, countryName, keptAt, placeName = 'Ville', stationName = 'Radio',
    trackTitle = null, themeName = null,
  }) {
    const { rows } = await db.query(
      `INSERT INTO moments (
         user_id, station_name, place_name, country_code, country_name,
         theme_name, track_title, kept_at, local_time
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8::timestamptz AT TIME ZONE 'UTC')
       RETURNING id`,
      [userId, stationName, placeName, countryCode, countryName, themeName, trackTitle, keptAt],
    );
    return rows[0].id;
  }

  return { db, julien, aminata, insertMoment };
}

test('listCountriesOfUser groupe les moments par pays, du pays le plus récemment visité au plus ancien', requiresDatabase, async (t) => {
  const { db, julien, insertMoment } = await setup(t);
  await insertMoment(julien.id, { countryCode: 'NG', countryName: 'Nigeria', keptAt: '2026-11-20T10:00:00Z' });
  await insertMoment(julien.id, { countryCode: 'SN', countryName: 'Sénégal', keptAt: '2026-11-25T10:00:00Z' });
  await insertMoment(julien.id, { countryCode: 'NG', countryName: 'Nigeria', keptAt: '2026-11-27T10:00:00Z' });
  await insertMoment(julien.id, { countryCode: 'PT', countryName: 'Portugal', keptAt: '2026-11-01T10:00:00Z' });

  const countries = await listCountriesOfUser(db, julien.id);

  assert.deepEqual(countries, [
    {
      countryCode: 'NG', countryName: 'Nigeria', momentCount: 2,
      lastKeptAt: new Date('2026-11-27T10:00:00Z'), lastLocalTime: '2026-11-27T10:00:00',
    },
    {
      countryCode: 'SN', countryName: 'Sénégal', momentCount: 1,
      lastKeptAt: new Date('2026-11-25T10:00:00Z'), lastLocalTime: '2026-11-25T10:00:00',
    },
    {
      countryCode: 'PT', countryName: 'Portugal', momentCount: 1,
      lastKeptAt: new Date('2026-11-01T10:00:00Z'), lastLocalTime: '2026-11-01T10:00:00',
    },
  ]);
});

test('listCountriesOfUser garde le nom de pays du moment le plus récent, une seule ligne par code', requiresDatabase, async (t) => {
  const { db, julien, insertMoment } = await setup(t);
  // Le nom copié a changé entre deux moments (lieu renommé dans le
  // catalogue) : le pays reste une seule ligne, avec le nom le plus récent.
  await insertMoment(julien.id, { countryCode: 'TR', countryName: 'Turquie', keptAt: '2026-11-01T10:00:00Z' });
  await insertMoment(julien.id, { countryCode: 'TR', countryName: 'Türkiye', keptAt: '2026-11-02T10:00:00Z' });

  const countries = await listCountriesOfUser(db, julien.id);

  assert.equal(countries.length, 1);
  assert.equal(countries[0].countryName, 'Türkiye');
  assert.equal(countries[0].momentCount, 2);
});

test('listCountriesOfUser donne l\'heure sur place du dernier moment, sans fuseau', requiresDatabase, async (t) => {
  const { db, julien, insertMoment } = await setup(t);
  const id = await insertMoment(julien.id, { countryCode: 'MX', countryName: 'Mexique', keptAt: '2026-11-28T03:30:00Z' });
  // 3 h 30 UTC = 21 h 30 la veille à Mexico : c'est le jour vécu sur place
  // qui compte, pas celui de l'appareil ni de UTC.
  await db.query("UPDATE moments SET local_time = '2026-11-27T21:30:00' WHERE id = $1", [id]);

  const [mexico] = await listCountriesOfUser(db, julien.id);

  assert.equal(mexico.lastLocalTime, '2026-11-27T21:30:00');
});

test('listCountriesOfUser renvoie une liste vide pour un membre sans moment', requiresDatabase, async (t) => {
  const { db, julien } = await setup(t);

  assert.deepEqual(await listCountriesOfUser(db, julien.id), []);
});

test('listMomentsOfUserInCountry renvoie les moments du pays, du plus récent au plus ancien, sans user_id', requiresDatabase, async (t) => {
  const { db, julien, insertMoment } = await setup(t);
  const older = await insertMoment(julien.id, {
    countryCode: 'NG', countryName: 'Nigeria', keptAt: '2026-11-20T10:00:00Z',
    placeName: 'Lagos', stationName: 'Cool FM', trackTitle: 'Fela Kuti - Zombie', themeName: 'Afrobeat',
  });
  await insertMoment(julien.id, { countryCode: 'SN', countryName: 'Sénégal', keptAt: '2026-11-25T10:00:00Z' });
  const newer = await insertMoment(julien.id, { countryCode: 'NG', countryName: 'Nigeria', keptAt: '2026-11-27T10:00:00Z' });

  const moments = await listMomentsOfUserInCountry(db, { userId: julien.id, countryCode: 'NG' });

  assert.deepEqual(moments.map((m) => m.id), [newer, older]);
  // Même format que GET /api/moments (moments-repository.js).
  assert.deepEqual(moments[1], {
    id: older,
    stationId: null,
    themeId: null,
    stationName: 'Cool FM',
    placeName: 'Lagos',
    countryCode: 'NG',
    countryName: 'Nigeria',
    themeName: 'Afrobeat',
    trackTitle: 'Fela Kuti - Zombie',
    keptAt: new Date('2026-11-20T10:00:00Z'),
    localTime: '2026-11-20T10:00:00',
  });
});

test('un membre B ne voit ni les pays ni les moments d\'un membre A', requiresDatabase, async (t) => {
  const { db, julien, aminata, insertMoment } = await setup(t);
  await insertMoment(aminata.id, { countryCode: 'SN', countryName: 'Sénégal', keptAt: '2026-11-25T10:00:00Z' });

  assert.deepEqual(await listCountriesOfUser(db, julien.id), []);
  assert.deepEqual(await listMomentsOfUserInCountry(db, { userId: julien.id, countryCode: 'SN' }), []);
  assert.equal((await listCountriesOfUser(db, aminata.id)).length, 1);
});
