// Rôle : vérifie le service d'importation des stations de bout en bout, sur
// une base jetable, avec un annuaire Radio Browser simulé : aucun appel
// réseau réel. Couvre le rattachement au lieu, l'absence de doublon à la
// seconde importation, et un annuaire en erreur ou trop lent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchStationsByCountry, importStations } from './stations-import-service.js';
import {
  createRadioBrowserClient,
  RadioBrowserUnavailableError,
} from '../clients/radio-browser-client.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';

const lagos = {
  name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  stateAliases: ['Lagos'],
};
const accra = {
  name: 'Accra', countryCode: 'GH', countryName: 'Ghana', timezone: 'Africa/Accra',
  stateAliases: ['Accra'],
};

// Stations simulées, telles que les renverrait Radio Browser.
function rbStation(n, overrides) {
  return {
    stationuuid: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    name: `Station ${n}`,
    url: `https://stream.example/${n}`,
    url_resolved: `https://stream.example/${n}`,
    homepage: '',
    countrycode: 'NG',
    state: 'Lagos',
    lastcheckok: 1,
    votes: 0,
    tags: '',
    ...overrides,
  };
}

const directory = {
  NG: [
    rbStation(1, { name: 'Cool FM', state: 'Lagos State' }),
    rbStation(2, { name: 'Beat FM' }),
    rbStation(3, { url_resolved: 'http://stream.example/3' }), // pas en HTTPS
    rbStation(4, { lastcheckok: 0 }), // hors ligne
    rbStation(5, { name: 'Cool FM', votes: -1 }), // doublon de nom
    rbStation(6, { state: 'Kano' }), // lieu inconnu
  ],
  GH: [rbStation(7, { name: 'Joy FM', countrycode: 'GH', state: 'Greater Accra' })],
};

// Faux client : répond avec l'annuaire simulé, sans réseau.
const fakeClient = {
  searchStationsByCountry: async (countryCode) => directory[countryCode] ?? [],
};

test('importe les stations, les rattache à leur lieu et rend compte de chaque écart', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);

  const report = await importStations(db, { client: fakeClient, places: [lagos, accra] });

  assert.deepEqual(report.places, [
    {
      name: 'Lagos', countryCode: 'NG', kept: 2, inserted: 2, updated: 0, unchanged: 0,
      discarded: { offline: 1, notHttps: 1, duplicate: 1 },
    },
    {
      name: 'Accra', countryCode: 'GH', kept: 1, inserted: 1, updated: 0, unchanged: 0,
      discarded: { offline: 0, notHttps: 0, duplicate: 0 },
    },
  ]);
  assert.deepEqual(report.countries, [
    { countryCode: 'NG', received: 6, unknownPlace: 1, invalid: 0 },
    { countryCode: 'GH', received: 1, unknownPlace: 0, invalid: 0 },
  ]);

  const { rows } = await db.query(
    `SELECT s.name AS station, p.name AS place, p.timezone
     FROM stations s JOIN places p ON p.id = s.place_id
     ORDER BY s.name`,
  );
  assert.deepEqual(rows, [
    { station: 'Beat FM', place: 'Lagos', timezone: 'Africa/Lagos' },
    { station: 'Cool FM', place: 'Lagos', timezone: 'Africa/Lagos' },
    { station: 'Joy FM', place: 'Accra', timezone: 'Africa/Accra' },
  ]);
});

test('une seconde importation ne crée aucun doublon', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);
  await importStations(db, { client: fakeClient, places: [lagos, accra] });

  const report = await importStations(db, { client: fakeClient, places: [lagos, accra] });

  assert.equal(report.places[0].inserted, 0);
  assert.equal(report.places[0].unchanged, 2);
  const stations = await db.query('SELECT count(*) AS total FROM stations');
  const places = await db.query('SELECT count(*) AS total FROM places');
  assert.equal(stations.rows[0].total, '3');
  assert.equal(places.rows[0].total, '2');
});

test('un pays demandé une seule fois, même s\'il a plusieurs lieux', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);
  const calls = [];
  const client = {
    searchStationsByCountry: async (countryCode) => {
      calls.push(countryCode);
      return directory[countryCode] ?? [];
    },
  };
  const ikeja = { ...lagos, name: 'Ikeja', stateAliases: ['Ikeja'] };

  await importStations(db, { client, places: [lagos, ikeja] });

  assert.deepEqual(calls, ['NG']);
});

test('annuaire en erreur : l\'importation échoue et la base n\'est pas touchée', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);
  const client = createRadioBrowserClient({
    resolveServers: async () => ['de1.api.radio-browser.info'],
    fetchImpl: async () => new Response('panne', { status: 503 }),
  });

  await assert.rejects(
    importStations(db, { client, places: [lagos, accra] }),
    RadioBrowserUnavailableError,
  );
  const { rows } = await db.query('SELECT (SELECT count(*) FROM places) AS places, (SELECT count(*) FROM stations) AS stations');
  assert.deepEqual(rows[0], { places: '0', stations: '0' });
});

test('annuaire trop lent : l\'importation abandonne et le cache précédent reste intact', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);
  await importStations(db, { client: fakeClient, places: [lagos] });
  const slowClient = createRadioBrowserClient({
    resolveServers: async () => ['de1.api.radio-browser.info'],
    timeoutMs: 30,
    // Ne répond jamais : seul le délai maximal peut l'arrêter.
    fetchImpl: (url, { signal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      }),
  });

  await assert.rejects(
    importStations(db, { client: slowClient, places: [lagos] }),
    RadioBrowserUnavailableError,
  );
  const { rows } = await db.query('SELECT count(*) AS total FROM stations');
  assert.equal(rows[0].total, '2');
});

// Thèmes (ELS-24) : l'importation rattache chaque station gardée aux thèmes
// que désignent ses étiquettes, dans la même transaction.

// Compte les stations de chaque thème dans la base, thèmes vides exclus.
async function stationsPerTheme(db) {
  const { rows } = await db.query(
    `SELECT t.slug, count(*)::int AS total
     FROM station_themes st JOIN themes t ON t.id = st.theme_id
     GROUP BY t.slug ORDER BY t.slug`,
  );
  return Object.fromEntries(rows.map((row) => [row.slug, row.total]));
}

// Fabrique un faux client à partir d'un annuaire donné.
function clientFor(stationsByCountry) {
  return { searchStationsByCountry: async (countryCode) => stationsByCountry[countryCode] ?? [] };
}

test('rattache chaque station gardée à ses thèmes et les compte dans le rapport', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);
  const client = clientFor({
    NG: [
      rbStation(11, { name: 'Afro FM', tags: 'Afrobeats, HIGHLIFE ,news' }),
      rbStation(12, { name: 'Talk FM', tags: 'news,talk' }),
      // Écartée (pas en HTTPS) : ses étiquettes ne comptent pas.
      rbStation(13, { name: 'Old FM', tags: 'highlife', url_resolved: 'http://old.example/' }),
    ],
    GH: [rbStation(14, { name: 'Joy FM', countrycode: 'GH', state: 'Accra', tags: 'highife' })],
  });

  const report = await importStations(db, { client, places: [lagos, accra] });

  assert.deepEqual(await stationsPerTheme(db), { afrobeats: 1, highlife: 2 });
  // Les 11 thèmes, dans l'ordre de la liste, même vides.
  assert.equal(report.themes.length, 11);
  assert.deepEqual(report.themes.slice(0, 2), [
    { slug: 'afrobeats', name: 'Afrobeats', stations: 1 },
    { slug: 'highlife', name: 'Highlife', stations: 2 },
  ]);
  assert.deepEqual(report.themes.at(-1), { slug: 'fado', name: 'Fado', stations: 0 });
});

test('une station dont les étiquettes changent perd les thèmes qui ne s\'appliquent plus', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);
  await importStations(db, {
    client: clientFor({ NG: [rbStation(21, { name: 'Afro FM', tags: 'afrobeats,jazz' })] }),
    places: [lagos],
  });
  assert.deepEqual(await stationsPerTheme(db), { afrobeats: 1, jazz: 1 });

  await importStations(db, {
    client: clientFor({ NG: [rbStation(21, { name: 'Afro FM', tags: 'afrobeats,rock' })] }),
    places: [lagos],
  });

  assert.deepEqual(await stationsPerTheme(db), { afrobeats: 1, rock: 1 });
});

test('annuaire en erreur : les thèmes déjà rattachés restent intacts', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);
  await importStations(db, {
    client: clientFor({ NG: [rbStation(31, { name: 'Afro FM', tags: 'afrobeats' })] }),
    places: [lagos],
  });
  const broken = { searchStationsByCountry: async () => { throw new RadioBrowserUnavailableError('panne'); } };

  await assert.rejects(importStations(db, { client: broken, places: [lagos] }), RadioBrowserUnavailableError);

  assert.deepEqual(await stationsPerTheme(db), { afrobeats: 1 });
});

test('écrit la position de chaque lieu donnée par la liste des lieux de départ (ELS-80)', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);

  await importStations(db, {
    client: fakeClient,
    places: [{ ...lagos, latitude: 6.45, longitude: 3.39 }, accra],
  });

  // Accra n'a pas de position ici : elle reste vide, sans erreur.
  const { rows } = await db.query(
    `SELECT name, latitude::float8 AS latitude, longitude::float8 AS longitude
     FROM places ORDER BY name`,
  );
  assert.deepEqual(rows, [
    { name: 'Accra', latitude: null, longitude: null },
    { name: 'Lagos', latitude: 6.45, longitude: 3.39 },
  ]);
});

// --- Environ 200 pays (ELS-70) ---

test('fetchStationsByCountry : un appel par pays, jamais plus de 3 à la fois, résultat dans l\'ordre des pays', async () => {
  let running = 0;
  let maxRunning = 0;
  const calls = [];
  const client = {
    searchStationsByCountry: async (countryCode) => {
      calls.push(countryCode);
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      // Asynchrone : une courte attente, pour que les appels se chevauchent.
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
      return [{ countrycode: countryCode }];
    },
  };
  const places = ['NG', 'GH', 'NG', 'SN', 'CO', 'PT', 'TR', 'FR'].map((countryCode) => ({ countryCode }));

  const result = await fetchStationsByCountry(client, places);

  assert.equal(maxRunning, 3);
  assert.deepEqual(calls.toSorted(), ['CO', 'FR', 'GH', 'NG', 'PT', 'SN', 'TR']);
  assert.deepEqual(Object.keys(result), ['NG', 'GH', 'SN', 'CO', 'PT', 'TR', 'FR']);
  assert.deepEqual(result.SN, [{ countrycode: 'SN' }]);
});

test('fetchStationsByCountry : un pays en erreur fait échouer la lecture entière', async () => {
  const client = {
    searchStationsByCountry: async (countryCode) => {
      if (countryCode === 'GH') throw new RadioBrowserUnavailableError('panne');
      return [];
    },
  };

  await assert.rejects(
    fetchStationsByCountry(client, [{ countryCode: 'NG' }, { countryCode: 'GH' }]),
    RadioBrowserUnavailableError,
  );
});
