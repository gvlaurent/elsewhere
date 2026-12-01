// Rôle : vérifie le service des lieux (places-service.js) seul, sans base
// ni serveur : les repositories sont remplacés par des fonctions simulées.
// On y prouve la règle du titre (récent, ou « titre indisponible ») et le
// lieu inconnu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawRandomStation, getPlaceBoard, listPlaces } from './places-service.js';
import { HttpError } from '../errors/http-error.js';
import { THEMES } from '../config/themes.js';
import { createMemoCache } from './memo-cache.js';

const NOW = new Date('2026-11-28T21:58:00Z');
const DAKAR = { id: 1, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar' };

// Station telle que la renvoie le repository, avec son dernier titre lu et,
// en option, son résultat du test des titres (ELS-89 ; null par défaut,
// « pas encore testée »).
function stationRow(id, name, lastTitle, minutesAgo, givesTitles = null) {
  return {
    id,
    name,
    streamUrl: `https://stream.example/${id}`,
    homepageUrl: null,
    givesTitles,
    lastTitle,
    lastTitleReadAt: minutesAgo === null ? null : new Date(NOW.getTime() - minutesAgo * 60 * 1000),
  };
}

// Repositories simulés : chaque fonction renvoie ce que le test a prévu et
// note l'identifiant demandé.
function fakeRepositories({ places = [], place = DAKAR, stations = [] } = {}) {
  const calls = [];
  return {
    calls,
    findPlacesWithActiveStations: async (db, options) => {
      calls.push(['places', db]);
      if (options?.themeSlug) calls.push(['theme', options.themeSlug]);
      return places;
    },
    findPlaceById: async (db, id) => {
      calls.push(['place', id]);
      return place;
    },
    findActiveStationsByPlace: async (db, placeId, options) => {
      calls.push(['stations', placeId]);
      if (options?.themeSlug) calls.push(['theme', options.themeSlug]);
      return stations;
    },
  };
}

test('listPlaces renvoie les lieux tels que le repository les donne', async () => {
  const places = [{ ...DAKAR, stationCount: 7 }];
  const repositories = fakeRepositories({ places });

  assert.deepEqual(await listPlaces('pool', { repositories }), places);
  assert.deepEqual(repositories.calls, [['places', 'pool']]);
});

test('listPlaces trie les lieux par pays en français (accents compris), puis par nom (ELS-70)', async () => {
  const place = (id, name, countryName) => ({ id, name, countryName });
  const repositories = fakeRepositories({
    places: [
      place(1, 'Madrid', 'Espagne'),
      place(2, 'Lagos', 'Nigeria'),
      place(3, 'Le Caire', 'Égypte'),
      place(4, 'Abuja', 'Nigeria'),
      place(5, 'Copenhague', 'Danemark'),
    ],
  });

  const names = (await listPlaces('pool', { repositories })).map((found) => found.name);

  // « Égypte » se range à E, entre Danemark et Espagne, et non après Z.
  assert.deepEqual(names, ['Copenhague', 'Le Caire', 'Madrid', 'Abuja', 'Lagos']);
});

test('le tableau du direct montre le titre lu il y a moins de 5 minutes', async () => {
  const repositories = fakeRepositories({
    stations: [stationRow(10, 'Radio Teranga', 'Youssou N\'Dour – Birima', 2)],
  });

  const board = await getPlaceBoard('pool', 1, { repositories, now: NOW });

  assert.deepEqual(board, {
    place: DAKAR,
    stations: [{
      id: 10,
      name: 'Radio Teranga',
      streamUrl: 'https://stream.example/10',
      homepageUrl: null,
      givesTitles: null,
      title: 'Youssou N\'Dour – Birima',
    }],
  });
});

test('le tableau du direct dit, pour chaque station, si elle donne ses titres (ELS-90)', async () => {
  const repositories = fakeRepositories({
    stations: [
      stationRow(13, 'Oui FM', null, null, true),
      stationRow(14, 'Non FM', null, null, false),
      stationRow(15, 'Pas testée FM', null, null, null),
    ],
  });

  const board = await getPlaceBoard('pool', 1, { repositories, now: NOW });

  assert.deepEqual(board.stations.map((s) => [s.name, s.givesTitles]), [
    ['Oui FM', true],
    ['Non FM', false],
    ['Pas testée FM', null],
  ]);
});

test('un titre lu il y a plus de 5 minutes, ou jamais lu, est « titre indisponible » (null)', async () => {
  const repositories = fakeRepositories({
    stations: [
      stationRow(11, 'Sabar FM', 'Vieux titre', 6),
      stationRow(12, 'Corniche Radio', null, null),
    ],
  });

  const board = await getPlaceBoard('pool', 1, { repositories, now: NOW });

  assert.deepEqual(board.stations.map((s) => s.title), [null, null]);
  // L'heure de lecture et le titre brut ne sortent jamais du service.
  for (const station of board.stations) {
    assert.equal('lastTitle' in station, false);
    assert.equal('lastTitleReadAt' in station, false);
  }
});

test('un lieu inconnu lève une HttpError 404, sans chercher ses stations', async () => {
  const repositories = fakeRepositories({ place: null });

  await assert.rejects(
    getPlaceBoard('pool', 999, { repositories, now: NOW }),
    (error) => error instanceof HttpError && error.status === 404 && error.message === 'Lieu introuvable',
  );
  assert.deepEqual(repositories.calls, [['place', 999]]);
});

test('un lieu sans station active a un tableau vide', async () => {
  const board = await getPlaceBoard('pool', 1, { repositories: fakeRepositories(), now: NOW });

  assert.deepEqual(board, { place: DAKAR, stations: [] });
});

// --- « Surprends-moi » : une radio tirée au hasard (ELS-70) ---

test('drawRandomStation tire un lieu qui a des radios, puis une de ses radios, avec son tableau du direct', async () => {
  const lagos = { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos' };
  const repositories = fakeRepositories({
    places: [{ ...DAKAR, stationCount: 1 }, { ...lagos, stationCount: 2 }],
    place: lagos,
    stations: [stationRow(20, 'Cool FM', 'Fela Kuti - Zombie', 1), stationRow(21, 'Wazobia FM', null, null)],
  });
  // 0,7 : le 2e des 2 lieux (Lagos), puis la 2e de ses 2 radios.
  const result = await drawRandomStation('pool', { repositories, random: () => 0.7, now: NOW });

  assert.deepEqual(repositories.calls, [['places', 'pool'], ['place', 2], ['stations', 2]]);
  assert.equal(result.place, lagos);
  assert.equal(result.stationId, 21);
  // Le tableau du direct complet : « Radio suivante » reste dans le lieu.
  // Le titre suit la même règle que le tableau du direct (moins de 5 min).
  assert.deepEqual(result.stations.map((station) => [station.id, station.title]), [[20, 'Fela Kuti - Zombie'], [21, null]]);
});

test('drawRandomStation sans aucune radio en direct : HttpError 404', async () => {
  const repositories = fakeRepositories({ places: [] });

  await assert.rejects(
    drawRandomStation('pool', { repositories, random: () => 0 }),
    (error) => error instanceof HttpError && error.status === 404,
  );
});

test('drawRandomStation : un lieu dont la dernière radio vient d\'être masquée donne aussi un 404', async () => {
  const repositories = fakeRepositories({ places: [{ ...DAKAR, stationCount: 1 }], stations: [] });

  await assert.rejects(
    drawRandomStation('pool', { repositories, random: () => 0 }),
    (error) => error instanceof HttpError && error.status === 404,
  );
});

// --- Filtre par thème (ELS-86, ADR-0021) ---

test('le thème du filtre est transmis aux repositories, pour la liste, le tableau et le tirage', async () => {
  const repositories = fakeRepositories({ places: [{ ...DAKAR, stationCount: 1 }], stations: [stationRow(7, 'Jazz FM', null, null)] });

  await listPlaces('pool', { themeSlug: 'jazz', repositories });
  await getPlaceBoard('pool', 1, { themeSlug: 'jazz', repositories, now: NOW });
  await drawRandomStation('pool', { themeSlug: 'jazz', repositories, random: () => 0, now: NOW });

  assert.equal(repositories.calls.filter(([kind]) => kind === 'theme').length, 4);
  assert.ok(repositories.calls.filter(([kind]) => kind === 'theme').every(([, slug]) => slug === 'jazz'));
});

test('un thème hors de la liste fermée lève une HttpError 404, sans rien demander à la base', async () => {
  const repositories = fakeRepositories({ places: [{ ...DAKAR, stationCount: 1 }] });
  const isThemeNotFound = (error) => error instanceof HttpError && error.status === 404 && error.message === 'Thème introuvable';

  await assert.rejects(listPlaces('pool', { themeSlug: 'polka', repositories }), isThemeNotFound);
  await assert.rejects(getPlaceBoard('pool', 1, { themeSlug: 'polka', repositories }), isThemeNotFound);
  await assert.rejects(drawRandomStation('pool', { themeSlug: 'polka', repositories }), isThemeNotFound);
  assert.deepEqual(repositories.calls, []);
});

// --- Mémoire courte (ELS-119, ADR-0029) : c'est le service qui décide ce
// qui est gardé et la forme des clés ; la mémoire lui est fournie.

test('listPlaces avec une mémoire : deux demandes, une seule lecture ; une clé par thème', async () => {
  const repositories = fakeRepositories({ places: [DAKAR] });
  const memo = createMemoCache();

  await listPlaces('db', { repositories, memo });
  await listPlaces('db', { repositories, memo });
  await listPlaces('db', { themeSlug: 'jazz', repositories, memo });

  assert.equal(repositories.calls.filter(([kind]) => kind === 'places').length, 2);
  assert.equal(memo.size(), 2);
});

test('borne de la mémoire : un thème inventé ne crée aucune entrée, et il n’y a jamais plus de clés que « sans thème » + les thèmes connus', async () => {
  const repositories = fakeRepositories({ places: [DAKAR] });
  const memo = createMemoCache();

  for (const slug of [null, ...THEMES.map((theme) => theme.slug)]) {
    await listPlaces('db', { themeSlug: slug, repositories, memo });
  }
  for (const invented of ['polka', 'zouk-love', 'abc']) {
    await assert.rejects(listPlaces('db', { themeSlug: invented, repositories, memo }), { status: 404 });
  }

  assert.equal(memo.size(), 1 + THEMES.length);
});
