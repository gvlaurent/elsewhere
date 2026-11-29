// Rôle : vérifie l'accès aux données des thèmes (themes-repository.js) sur
// une vraie base PostgreSQL, dans un schéma jetable : la liste remplie par la
// migration 003, le rattachement des stations à leurs thèmes, le compte des
// stations actives, la liste des stations d'un thème et la lecture d'un
// thème par son slug (findThemeBySlug).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  countActiveStationsByTheme,
  findActiveStationsByTheme,
  findThemeBySlug,
  replaceStationThemes,
} from './themes-repository.js';
import { upsertPlace } from './places-repository.js';
import { upsertStations } from './stations-repository.js';
import { THEMES } from '../config/themes.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';

const LAGOS = { name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos' };
const ACCRA = { name: 'Accra', countryCode: 'GH', countryName: 'Ghana', timezone: 'Africa/Accra' };

// Fabrique une station au format de upsertStations, d'identifiant n.
function station(n, name) {
  return {
    externalId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    name,
    streamUrl: `https://stream.example/${n}`,
    homepageUrl: null,
  };
}

const joy = station(1, 'Joy FM');
const cool = station(2, 'Cool FM');
const beat = station(3, 'Beat FM');

// Prépare une base jetable : Joy FM à Accra, Cool FM et Beat FM à Lagos.
async function setup(t) {
  const db = await startTestDatabase(t);
  const accra = await upsertPlace(db, ACCRA);
  const lagos = await upsertPlace(db, LAGOS);
  await upsertStations(db, accra.id, [joy]);
  await upsertStations(db, lagos.id, [cool, beat]);
  return db;
}

test('la migration 003 remplit la liste fermée, identique à config/themes.js', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);

  const { rows } = await db.query('SELECT slug, name FROM themes ORDER BY id');

  assert.deepEqual(rows, THEMES.map(({ slug, name }) => ({ slug, name })));
});

test('replaceStationThemes rattache les stations à leurs thèmes', requiresDatabase, async (t) => {
  const db = await setup(t);

  await replaceStationThemes(db, [
    { externalId: joy.externalId, themeSlugs: ['highlife', 'afrobeats'] },
    { externalId: cool.externalId, themeSlugs: ['afrobeats'] },
    { externalId: beat.externalId, themeSlugs: [] },
  ]);

  const counts = await countActiveStationsByTheme(db);
  assert.equal(counts.afrobeats, 2);
  assert.equal(counts.highlife, 1);
  assert.equal(counts.fado, 0);
  assert.equal(Object.keys(counts).length, 11);
});

test('replaceStationThemes retire les thèmes qui ne s\'appliquent plus, sans toucher aux autres stations', requiresDatabase, async (t) => {
  const db = await setup(t);
  await replaceStationThemes(db, [
    { externalId: joy.externalId, themeSlugs: ['highlife', 'jazz'] },
    { externalId: cool.externalId, themeSlugs: ['afrobeats'] },
  ]);

  // Seconde importation : Joy FM n'a plus l'étiquette jazz ; Cool FM n'est
  // pas dans la liste, ses thèmes restent.
  await replaceStationThemes(db, [{ externalId: joy.externalId, themeSlugs: ['highlife'] }]);

  const counts = await countActiveStationsByTheme(db);
  assert.equal(counts.highlife, 1);
  assert.equal(counts.jazz, 0);
  assert.equal(counts.afrobeats, 1);
});

test('un slug inconnu est ignoré, et une liste vide ne fait rien', requiresDatabase, async (t) => {
  const db = await setup(t);

  await replaceStationThemes(db, [{ externalId: joy.externalId, themeSlugs: ['polka'] }]);
  await replaceStationThemes(db, []);

  const { rows } = await db.query('SELECT count(*)::int AS total FROM station_themes');
  assert.equal(rows[0].total, 0);
});

test('une station masquée n\'est ni comptée ni listée', requiresDatabase, async (t) => {
  const db = await setup(t);
  await replaceStationThemes(db, [
    { externalId: joy.externalId, themeSlugs: ['highlife'] },
    { externalId: cool.externalId, themeSlugs: ['highlife'] },
  ]);
  await db.query("UPDATE stations SET status = 'hidden' WHERE external_id = $1", [cool.externalId]);

  const counts = await countActiveStationsByTheme(db);
  const stations = await findActiveStationsByTheme(db, 'highlife');

  assert.equal(counts.highlife, 1);
  assert.deepEqual(stations.map((s) => s.name), ['Joy FM']);
});

test('findActiveStationsByTheme donne les stations de tous les lieux, avec leur lieu et leur dernier titre', requiresDatabase, async (t) => {
  const db = await setup(t);
  await replaceStationThemes(db, [
    { externalId: joy.externalId, themeSlugs: ['highlife'] },
    { externalId: cool.externalId, themeSlugs: ['highlife'] },
    { externalId: beat.externalId, themeSlugs: ['highlife'] },
  ]);
  await db.query(
    "UPDATE stations SET last_title = 'Amakye Dede – Iron Boy', last_title_read_at = '2026-11-28T21:56:00Z' WHERE external_id = $1",
    [joy.externalId],
  );

  const stations = await findActiveStationsByTheme(db, 'highlife');

  // Rangées par lieu, puis par nom : Accra avant Lagos.
  assert.deepEqual(
    stations.map(({ name, placeName, countryName, timezone }) => ({ name, placeName, countryName, timezone })),
    [
      { name: 'Joy FM', placeName: 'Accra', countryName: 'Ghana', timezone: 'Africa/Accra' },
      { name: 'Beat FM', placeName: 'Lagos', countryName: 'Nigeria', timezone: 'Africa/Lagos' },
      { name: 'Cool FM', placeName: 'Lagos', countryName: 'Nigeria', timezone: 'Africa/Lagos' },
    ],
  );
  // Le code pays du lieu (ISO 3166-1, deux lettres majuscules) : il sert
  // au drapeau en pixels de la station (ELS-78).
  assert.deepEqual(stations.map((station) => station.countryCode), ['GH', 'NG', 'NG']);
  assert.equal(stations[0].streamUrl, joy.streamUrl);
  assert.equal(stations[0].homepageUrl, null);
  assert.equal(typeof stations[0].id, 'number');
  assert.equal(stations[0].lastTitle, 'Amakye Dede – Iron Boy');
  assert.deepEqual(stations[0].lastTitleReadAt, new Date('2026-11-28T21:56:00Z'));
  assert.equal(stations[1].lastTitle, null);
});

test('findActiveStationsByTheme : le slug voyage en paramètre, jamais lu comme du SQL', requiresDatabase, async (t) => {
  const db = await setup(t);
  await replaceStationThemes(db, [{ externalId: joy.externalId, themeSlugs: ['highlife'] }]);

  const stations = await findActiveStationsByTheme(db, "' OR 1=1 --");

  assert.deepEqual(stations, []);
});

// Le slug est propre au test, pour ne jamais heurter la liste remplie par
// la migration 003.
test('findThemeBySlug renvoie le thème demandé', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);
  const { rows: [theme] } = await db.query(
    "INSERT INTO themes (slug, name) VALUES ('theme-de-test-themes', 'Highlife de test') RETURNING id",
  );

  assert.deepEqual(await findThemeBySlug(db, 'theme-de-test-themes'), { id: theme.id, name: 'Highlife de test' });
});

test('findThemeBySlug renvoie null pour un slug inconnu, même piégé', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);

  assert.equal(await findThemeBySlug(db, 'theme-inconnu'), null);
  assert.equal(await findThemeBySlug(db, "' OR 1=1 --"), null);
});
