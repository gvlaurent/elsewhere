// Rôle : vérifie le test des titres à l'import (ELS-89, ADR-0022) : une
// station est marquée « oui » si son flux donne un titre accepté par la
// classification stricte, « non » sinon (textes refusés, flux injoignable),
// avec au plus 10 lectures en même temps. Le lecteur ICY est simulé : aucun
// vrai flux n'est ouvert.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkStationTitles,
  summarizeStationTitles,
  TITLES_RECHECK_AFTER_DAYS,
} from './titles-check-service.js';
import { upsertPlace } from '../repositories/places-repository.js';
import { saveTitlesCheck, upsertStations } from '../repositories/stations-repository.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';

const NOW = new Date('2026-11-30T09:00:00.000Z');
const clock = () => NOW;

// Station simulée n° n de Lagos, avec son flux https://stream.example/n.
function station(n, name = `Station ${n}`) {
  return {
    externalId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    name,
    streamUrl: `https://stream.example/${n}`,
    homepageUrl: null,
  };
}

// Prépare une base jetable avec Lagos et ses stations. Reçoit le contexte
// du test et les stations ; renvoie db.
async function setup(t, stations) {
  const db = await startTestDatabase(t);
  const place = await upsertPlace(db, {
    name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  });
  await upsertStations(db, place.id, stations);
  return db;
}

// Faux lecteur ICY : renvoie le texte prévu pour chaque adresse de flux
// (null : pas de titre, comme un flux injoignable).
function fakeReader(textsByUrl) {
  return async (streamUrl) => textsByUrl[streamUrl] ?? null;
}

// Lit l'état de chaque station, par nom.
async function readState(db) {
  const { rows } = await db.query(
    `SELECT name, gives_titles AS "givesTitles", titles_checked_at AS "checkedAt",
            last_title AS "lastTitle", last_title_read_at AS "lastTitleReadAt"
     FROM stations ORDER BY name`,
  );
  return rows;
}

test('le délai avant de retester une station est de 30 jours', () => {
  assert.equal(TITLES_RECHECK_AFTER_DAYS, 30);
});

test('un titre accepté : la station donne ses titres, et ce titre devient son dernier titre', requiresDatabase, async (t) => {
  const db = await setup(t, [station(1, 'Cool FM')]);

  const report = await checkStationTitles(db, {
    readStreamTitle: fakeReader({ 'https://stream.example/1': 'Burna Boy - Last Last' }),
    clock,
  });

  assert.deepEqual(report, { tested: 1, givesTitles: 1 });
  assert.deepEqual(await readState(db), [
    { name: 'Cool FM', givesTitles: true, checkedAt: NOW, lastTitle: 'Burna Boy – Last Last', lastTitleReadAt: NOW },
  ]);
});

test('un flux qui n\'envoie qu\'un texte refusé compte comme « non », sans titre écrit', requiresDatabase, async (t) => {
  const db = await setup(t, [station(1, 'Cool FM')]);

  const report = await checkStationTitles(db, {
    // Nom de la station et numéro interne : refusés par la classification.
    readStreamTitle: fakeReader({ 'https://stream.example/1': 'Cool FM - 23087' }),
    clock,
  });

  assert.deepEqual(report, { tested: 1, givesTitles: 0 });
  assert.deepEqual(await readState(db), [
    { name: 'Cool FM', givesTitles: false, checkedAt: NOW, lastTitle: null, lastTitleReadAt: null },
  ]);
});

test('un flux injoignable compte comme « non »', requiresDatabase, async (t) => {
  const db = await setup(t, [station(1)]);

  // Le vrai lecteur ICY renvoie null pour un flux injoignable ; un lecteur
  // qui lèverait quand même une erreur ne doit pas arrêter le test.
  const report = await checkStationTitles(db, {
    readStreamTitle: async () => { throw new Error('ECONNREFUSED'); },
    clock,
  });

  assert.deepEqual(report, { tested: 1, givesTitles: 0 });
  assert.equal((await readState(db))[0].givesTitles, false);
});

test('seules les stations à tester sont lues : jamais testées, ou testées il y a plus de 30 jours', requiresDatabase, async (t) => {
  const db = await setup(t, [station(1, 'Jamais'), station(2, 'Ancienne'), station(3, 'Récente')]);
  const ids = Object.fromEntries((await db.query('SELECT id, name FROM stations')).rows.map((r) => [r.name, r.id]));
  await saveTitlesCheck(db, ids.Ancienne, true, new Date('2026-10-30T08:00:00.000Z')); // 31 jours
  await saveTitlesCheck(db, ids['Récente'], false, new Date('2026-11-01T10:00:00.000Z')); // 29 jours
  const read = [];

  const report = await checkStationTitles(db, {
    readStreamTitle: async (streamUrl) => { read.push(streamUrl); return null; },
    clock,
  });

  assert.deepEqual(read.sort(), ['https://stream.example/1', 'https://stream.example/2']);
  assert.deepEqual(report, { tested: 2, givesTitles: 0 });
});

test('au plus 10 flux lus en même temps', async () => {
  const stations = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `S${i}`, streamUrl: `https://s.example/${i}` }));
  let running = 0;
  let maxRunning = 0;
  const saved = [];
  const repositories = {
    findStationsToCheckTitles: async () => stations,
    saveTitlesCheck: async (db, id, givesTitles) => { saved.push({ id, givesTitles }); },
    saveStationTitle: async () => {},
  };

  const report = await checkStationTitles(null, {
    repositories,
    clock,
    // Chaque lecture attend un peu : les suivantes s'empilent dans la file.
    readStreamTitle: async () => {
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
      return null;
    },
  });

  assert.equal(maxRunning, 10);
  assert.equal(saved.length, 25);
  assert.deepEqual(report, { tested: 25, givesTitles: 0 });
});

test('une écriture en base qui échoue arrête la file : plus aucune lecture ne part, et l\'erreur le dit', async () => {
  const stations = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `S${i}`, streamUrl: `https://s.example/${i}` }));
  let readsStarted = 0;
  let saves = 0;
  const repositories = {
    findStationsToCheckTitles: async () => stations,
    // La base coupée : la toute première écriture échoue.
    saveTitlesCheck: async () => {
      saves += 1;
      throw new Error('Connection terminated');
    },
    saveStationTitle: async () => {},
  };

  await assert.rejects(
    checkStationTitles(null, {
      repositories,
      clock,
      readStreamTitle: async () => {
        readsStarted += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return null;
      },
    }),
    (error) => {
      assert.match(error.message, /^Test des titres arrêté : écriture en base impossible \(Connection terminated\)/);
      assert.equal(error.cause.message, 'Connection terminated');
      return true;
    },
  );
  // On laisse finir les lectures déjà parties, puis on compte : seules les
  // 10 premières ont été lancées, et une seule écriture a été tentée.
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(readsStarted, 10);
  assert.equal(saves, 1);
});

test('le bilan reçoit ses repositories en paramètre, comme le test', async () => {
  const summary = await summarizeStationTitles(null, {
    repositories: {
      countTitlesByPlace: async () => [
        { name: 'Lagos', countryCode: 'NG', stations: 3, givesTitles: 1, untested: 1 },
        { name: 'Abuja', countryCode: 'NG', stations: 2, givesTitles: 2, untested: 0 },
      ],
    },
    startingPlaces: [{ name: 'Lagos', countryCode: 'NG' }, { name: 'Dakar', countryCode: 'SN' }],
  });

  assert.deepEqual(summary, {
    total: { stations: 5, givesTitles: 3, untested: 1 },
    startingPlaces: [
      { name: 'Lagos', countryCode: 'NG', stations: 3, givesTitles: 1, untested: 1 },
      { name: 'Dakar', countryCode: 'SN', stations: 0, givesTitles: 0, untested: 0 },
    ],
  });
});

test('le bilan compte les stations qui donnent leurs titres, au total et pour les six lieux de départ', requiresDatabase, async (t) => {
  const db = await setup(t, [station(1), station(2), station(3)]);
  const dakar = await upsertPlace(db, {
    name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar',
  });
  const abuja = await upsertPlace(db, {
    name: 'Abuja', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  });
  await upsertStations(db, dakar.id, [station(4)]);
  await upsertStations(db, abuja.id, [station(5)]);
  await checkStationTitles(db, {
    readStreamTitle: fakeReader({
      'https://stream.example/1': 'Burna Boy - Last Last',
      'https://stream.example/5': 'Davido - Fall',
    }),
    clock,
  });

  const summary = await summarizeStationTitles(db);

  // Abuja n'est pas un des six lieux de départ : comptée dans le total seulement.
  assert.deepEqual(summary.total, { stations: 5, givesTitles: 2, untested: 0 });
  assert.deepEqual(
    summary.startingPlaces.map(({ name, stations, givesTitles }) => ({ name, stations, givesTitles })),
    [
      { name: 'Dakar', stations: 1, givesTitles: 0 },
      { name: 'Lagos', stations: 3, givesTitles: 1 },
      { name: 'Accra', stations: 0, givesTitles: 0 },
      { name: 'Bogotá', stations: 0, givesTitles: 0 },
      { name: 'Istanbul', stations: 0, givesTitles: 0 },
      { name: 'Lisbonne', stations: 0, givesTitles: 0 },
    ],
  );
});
