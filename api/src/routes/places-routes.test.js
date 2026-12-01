// Rôle : vérifie les routes publiques des lieux de bout en bout, par HTTP,
// comme le navigateur : GET /api/places et GET /api/places/:id/stations, sur
// l'application assemblée (createApp) branchée à une base jetable. Aucune
// connexion n'est demandée : on écoute sans compte (F1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { startApp, sendRequest } from '../start-app-for-tests.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';
import { upsertPlace } from '../repositories/places-repository.js';
import { upsertStations } from '../repositories/stations-repository.js';
import { replaceStationThemes } from '../repositories/themes-repository.js';
import { MEMO_TTL_MS, createMemoCache } from '../services/memo-cache.js';

// Station minimale ; n donne un identifiant Radio Browser et un flux uniques.
function station(n, name) {
  return {
    externalId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    name,
    streamUrl: `https://stream.example/${n}`,
    homepageUrl: n === 1 ? 'https://teranga.example/' : null,
  };
}

// Démarre l'API sur une base jetable qui contient Dakar (trois stations,
// dont une masquée) et Mexico (aucune station). Reçoit le contexte du test ;
// renvoie { db, url, dakar, mexico }.
async function startPlacesApi(t) {
  const db = await startTestDatabase(t);
  const dakar = await upsertPlace(db, {
    name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar',
    latitude: 14.69, longitude: -17.44,
  });
  const mexico = await upsertPlace(db, {
    name: 'Mexico', countryCode: 'MX', countryName: 'Mexique', timezone: 'America/Mexico_City',
  });
  await upsertStations(db, dakar.id, [
    station(1, 'Radio Teranga'),
    station(2, 'Sabar FM'),
    station(3, 'Station masquée'),
  ]);
  await db.query("UPDATE stations SET status = 'hidden' WHERE name = 'Station masquée'");
  const baseUrl = await startApp(t, createApp({ db }));
  return { db, url: (path) => `${baseUrl}${path}`, dakar, mexico };
}

// Donne à une station un dernier titre lu il y a « minutesAgo » minutes.
async function setLastTitle(db, name, title, minutesAgo) {
  await db.query(
    'UPDATE stations SET last_title = $1, last_title_read_at = now() - make_interval(mins => $2) WHERE name = $3',
    [title, minutesAgo, name],
  );
}

test('GET /api/places liste, sans compte, les lieux qui ont une station active', requiresDatabase, async (t) => {
  const { url, dakar } = await startPlacesApi(t);

  const response = await sendRequest(url('/api/places'));

  assert.equal(response.status, 200);
  // Mexico n'a aucune station : absent. La station masquée n'est pas comptée.
  assert.deepEqual(response.json, {
    places: [{
      id: dakar.id,
      name: 'Dakar',
      countryCode: 'SN',
      countryName: 'Sénégal',
      timezone: 'Africa/Dakar',
      // La position du lieu (ELS-80) : l'antenne de Dakar sur la carte.
      latitude: 14.69,
      longitude: -17.44,
      stationCount: 2,
    }],
  });
});

test('GET /api/places : un lieu sans position renvoie latitude et longitude à null (ELS-80)', requiresDatabase, async (t) => {
  const { db, url, mexico } = await startPlacesApi(t);
  await upsertStations(db, mexico.id, [station(9, 'Radio Centro')]);

  const response = await sendRequest(url('/api/places'));

  const found = response.json.places.find((place) => place.id === mexico.id);
  assert.equal(found.latitude, null);
  assert.equal(found.longitude, null);
});

test('GET /api/places/:id/stations : titre récent montré, vieux titre « indisponible », station masquée absente', requiresDatabase, async (t) => {
  const { db, url, dakar } = await startPlacesApi(t);
  await setLastTitle(db, 'Radio Teranga', 'Youssou N\'Dour – Birima', 2);
  await setLastTitle(db, 'Sabar FM', 'Un titre trop vieux', 6);
  await setLastTitle(db, 'Station masquée', 'Titre caché', 1);

  const response = await sendRequest(url(`/api/places/${dakar.id}/stations`));

  assert.equal(response.status, 200);
  assert.deepEqual(response.json.place, {
    id: dakar.id, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar',
  });
  assert.deepEqual(
    response.json.stations.map(({ name, title }) => ({ name, title })),
    [
      { name: 'Radio Teranga', title: 'Youssou N\'Dour – Birima' },
      { name: 'Sabar FM', title: null },
    ],
  );
  const teranga = response.json.stations[0];
  assert.equal(typeof teranga.id, 'number');
  assert.equal(teranga.streamUrl, 'https://stream.example/1');
  assert.equal(teranga.homepageUrl, 'https://teranga.example/');
  assert.equal('lastTitleReadAt' in teranga, false);
});

test('GET /api/places/:id/stations et /api/places/random disent si chaque station donne ses titres (ELS-90)', requiresDatabase, async (t) => {
  const { db, url, dakar } = await startPlacesApi(t);
  // Radio Teranga : « oui » ; Sabar FM : jamais testée (null, l'état après
  // l'import). Une station « non » est vérifiée dans le test suivant.
  await db.query(
    "UPDATE stations SET gives_titles = true, titles_checked_at = now() WHERE name = 'Radio Teranga'",
  );

  const board = await sendRequest(url(`/api/places/${dakar.id}/stations`));
  const draw = await sendRequest(url('/api/places/random'));

  for (const response of [board, draw]) {
    assert.equal(response.status, 200);
    assert.deepEqual(
      response.json.stations.map(({ name, givesTitles }) => [name, givesTitles]),
      [['Radio Teranga', true], ['Sabar FM', null]],
    );
  }

  await db.query(
    "UPDATE stations SET gives_titles = false, titles_checked_at = now() WHERE name = 'Sabar FM'",
  );
  const after = await sendRequest(url(`/api/places/${dakar.id}/stations`));
  assert.equal(after.json.stations[1].givesTitles, false);
});

test('GET /api/places/:id/stations d\'un lieu existant sans station active : liste vide', requiresDatabase, async (t) => {
  const { url, mexico } = await startPlacesApi(t);

  const response = await sendRequest(url(`/api/places/${mexico.id}/stations`));

  assert.equal(response.status, 200);
  assert.deepEqual(response.json.stations, []);
});

test('GET /api/places/:id/stations d\'un lieu inconnu : 404', requiresDatabase, async (t) => {
  const { url, dakar } = await startPlacesApi(t);

  const response = await sendRequest(url(`/api/places/${dakar.id + 1000}/stations`));

  assert.equal(response.status, 404);
  assert.deepEqual(response.json, { error: { message: 'Lieu introuvable', details: [] } });
});

test('GET /api/places/:id/stations refuse un identifiant qui n\'est pas un entier positif (400)', requiresDatabase, async (t) => {
  const { url } = await startPlacesApi(t);

  for (const id of ['abc', '0', '-3', '1.5', '1%20OR%201=1', '2147483648', '1e3', '0x10', '%201']) {
    const response = await sendRequest(url(`/api/places/${id}/stations`));
    assert.equal(response.status, 400, `identifiant ${id}`);
    assert.equal(response.json.error.message, 'Requête invalide');
    assert.equal(response.json.error.details[0].location, 'params');
    assert.equal(response.json.error.details[0].field, 'id');
  }
});

// --- « Surprends-moi » : GET /api/places/random (ELS-70) ---

test('GET /api/places/random tire, sans compte, une radio active et renvoie le tableau du direct de son lieu', requiresDatabase, async (t) => {
  const { url, dakar } = await startPlacesApi(t);

  // Plusieurs tirages : Mexico (sans radio) et la station masquée ne
  // sortent jamais.
  for (let draw = 0; draw < 5; draw += 1) {
    const response = await fetch(url('/api/places/random'));
    const body = await response.json();

    assert.equal(response.status, 200);
    // Un tirage n'est jamais gardé par le navigateur : chaque demande en
    // refait un.
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(body.place.id, dakar.id);
    assert.deepEqual(body.stations.map((station) => station.name), ['Radio Teranga', 'Sabar FM']);
    assert.ok(body.stations.some((station) => station.id === body.stationId));
  }
});

test('GET /api/places/random sans aucune radio en direct : 404', requiresDatabase, async (t) => {
  const { db, url } = await startPlacesApi(t);
  await db.query("UPDATE stations SET status = 'hidden'");

  const response = await sendRequest(url('/api/places/random'));

  assert.equal(response.status, 404);
  assert.equal(response.json.error.message, 'Aucune radio en direct pour l’instant');
});

test('GET /api/places/random refuse un paramètre inattendu (400)', requiresDatabase, async (t) => {
  const { url } = await startPlacesApi(t);

  const response = await sendRequest(url('/api/places/random?place=1'));

  assert.equal(response.status, 400);
  assert.equal(response.json.error.details[0].location, 'query');
});

// --- Filtre par thème : ?theme=<slug> (ELS-86, ADR-0021) ---

// Range Radio Teranga (Dakar) dans le thème Jazz, et ajoute à Mexico une
// station Salsa : Dakar a une radio Jazz, Mexico n'en a aucune.
async function addThemes(db, mexico) {
  await upsertStations(db, mexico.id, [station(9, 'Radio Centro')]);
  await replaceStationThemes(db, [
    { externalId: station(1).externalId, themeSlugs: ['jazz'] },
    { externalId: station(9).externalId, themeSlugs: ['salsa'] },
  ]);
}

test('GET /api/places?theme=jazz ne garde que les lieux qui ont une radio de ce thème, et ne compte qu\'elles', requiresDatabase, async (t) => {
  const { db, url, dakar, mexico } = await startPlacesApi(t);
  await addThemes(db, mexico);

  const response = await sendRequest(url('/api/places?theme=jazz'));

  assert.equal(response.status, 200);
  assert.deepEqual(
    response.json.places.map(({ id, stationCount }) => ({ id, stationCount })),
    [{ id: dakar.id, stationCount: 1 }],
  );
});

test('GET /api/places/:id/stations?theme=jazz ne garde que les radios du thème', requiresDatabase, async (t) => {
  const { db, url, dakar, mexico } = await startPlacesApi(t);
  await addThemes(db, mexico);

  const jazz = await sendRequest(url(`/api/places/${dakar.id}/stations?theme=jazz`));
  const salsa = await sendRequest(url(`/api/places/${dakar.id}/stations?theme=salsa`));

  assert.equal(jazz.status, 200);
  assert.equal(jazz.json.place.id, dakar.id);
  assert.deepEqual(jazz.json.stations.map((one) => one.name), ['Radio Teranga']);
  // Un lieu sans radio du thème : tableau vide, pas une erreur.
  assert.equal(salsa.status, 200);
  assert.deepEqual(salsa.json.stations, []);
});

test('GET /api/places/random?theme=salsa tire seulement une radio de ce thème', requiresDatabase, async (t) => {
  const { db, url, mexico } = await startPlacesApi(t);
  await addThemes(db, mexico);

  for (let draw = 0; draw < 5; draw += 1) {
    const response = await sendRequest(url('/api/places/random?theme=salsa'));
    assert.equal(response.status, 200);
    assert.equal(response.json.place.id, mexico.id);
    assert.deepEqual(response.json.stations.map((one) => one.name), ['Radio Centro']);
    assert.equal(response.json.stationId, response.json.stations[0].id);
  }
});

test('?theme d\'un thème de la liste sans radio : listes vides, et 404 pour le tirage', requiresDatabase, async (t) => {
  const { url } = await startPlacesApi(t);

  const places = await sendRequest(url('/api/places?theme=fado'));
  const draw = await sendRequest(url('/api/places/random?theme=fado'));

  assert.equal(places.status, 200);
  assert.deepEqual(places.json.places, []);
  assert.equal(draw.status, 404);
  assert.equal(draw.json.error.message, 'Aucune radio en direct pour l’instant');
});

test('?theme hors de la liste fermée : 404 « Thème introuvable » sur les trois routes', requiresDatabase, async (t) => {
  const { url, dakar } = await startPlacesApi(t);

  for (const path of ['/api/places', `/api/places/${dakar.id}/stations`, '/api/places/random']) {
    const response = await sendRequest(url(`${path}?theme=polka`));
    assert.equal(response.status, 404, path);
    assert.deepEqual(response.json, { error: { message: 'Thème introuvable', details: [] } });
  }
});

test('?theme mal formé, ou un autre paramètre : 400 sur les trois routes', requiresDatabase, async (t) => {
  const { url, dakar } = await startPlacesApi(t);

  for (const path of ['/api/places', `/api/places/${dakar.id}/stations`, '/api/places/random']) {
    for (const query of ['theme=Jazz', "theme=jazz'%20OR%201=1", 'theme=', 'place=1']) {
      const response = await sendRequest(url(`${path}?${query}`));
      assert.equal(response.status, 400, `${path}?${query}`);
      assert.equal(response.json.error.details[0].location, 'query');
    }
  }
});

// --- Mémoire courte du serveur (ELS-119, ADR-0029) ---

// Enveloppe la base pour compter ses lectures. Reçoit le pool ; renvoie un
// objet qui a la même méthode query (la seule qu'utilisent ces routes) et
// queries, le nombre de requêtes SQL envoyées.
function countQueries(db) {
  const counted = {
    queries: 0,
    query: (...args) => {
      counted.queries += 1;
      return db.query(...args);
    },
  };
  return counted;
}

// Démarre l'API comme startPlacesApi, mais sur une base qui compte ses
// lectures et, au besoin, avec une mémoire réglée par le test. Reçoit le
// contexte et, en option, memoCache ; renvoie { db, counted, url, dakar,
// mexico }.
async function startCountedPlacesApi(t, memoCache) {
  const { db, dakar, mexico } = await startPlacesApi(t);
  const counted = countQueries(db);
  const baseUrl = await startApp(t, createApp({ db: counted, memoCache }));
  return { db, counted, url: (path) => `${baseUrl}${path}`, dakar, mexico };
}

test('deux GET /api/places ne lisent la base qu’une fois, avec la même réponse et un cache navigateur d’une minute', requiresDatabase, async (t) => {
  const { counted, url } = await startCountedPlacesApi(t);

  const first = await fetch(url('/api/places'));
  const second = await fetch(url('/api/places'));

  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.deepEqual(await second.json(), await first.json());
  assert.equal(counted.queries, 1);
  assert.equal(first.headers.get('cache-control'), 'public, max-age=60');
});

test('GET /api/places : la mémoire expire seule après 5 minutes (horloge simulée)', requiresDatabase, async (t) => {
  let now = 0;
  const memoCache = createMemoCache({ now: () => now });
  const { db, counted, url, dakar } = await startCountedPlacesApi(t, memoCache);

  await sendRequest(url('/api/places'));
  // Une station de plus à Dakar : invisible tant que la mémoire tient.
  await upsertStations(db, dakar.id, [station(20, 'Radio nouvelle')]);
  now = MEMO_TTL_MS - 1;
  const remembered = await sendRequest(url('/api/places'));
  now = MEMO_TTL_MS;
  const fresh = await sendRequest(url('/api/places'));

  assert.equal(remembered.json.places[0].stationCount, 2);
  assert.equal(fresh.json.places[0].stationCount, 3);
  assert.equal(counted.queries, 2);
});

test('GET /api/places : chaque thème a sa mémoire, « sans thème » compris', requiresDatabase, async (t) => {
  const { db, counted, url, dakar, mexico } = await startCountedPlacesApi(t);
  await addThemes(db, mexico);

  const all = await sendRequest(url('/api/places'));
  const salsa = await sendRequest(url('/api/places?theme=salsa'));
  await sendRequest(url('/api/places'));
  await sendRequest(url('/api/places?theme=salsa'));

  assert.deepEqual(all.json.places.map((place) => place.id).sort(), [dakar.id, mexico.id].sort());
  assert.deepEqual(salsa.json.places.map((place) => place.id), [mexico.id]);
  assert.equal(counted.queries, 2);
});

test('GET /api/places : un thème inconnu donne toujours la même 404, sans cache', requiresDatabase, async (t) => {
  const { url } = await startCountedPlacesApi(t);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetch(url('/api/places?theme=polka'));
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: { message: 'Thème introuvable', details: [] } });
    assert.notEqual(response.headers.get('cache-control'), 'public, max-age=60');
  }
});

test('le tableau du direct n’est jamais gardé en mémoire : un nouveau titre se voit tout de suite', requiresDatabase, async (t) => {
  const { db, url, dakar } = await startCountedPlacesApi(t);
  await setLastTitle(db, 'Radio Teranga', 'Avant', 1);

  const before = await fetch(url(`/api/places/${dakar.id}/stations`));
  await setLastTitle(db, 'Radio Teranga', 'Après', 0);
  const after = await sendRequest(url(`/api/places/${dakar.id}/stations`));

  assert.equal((await before.json()).stations.find((one) => one.name === 'Radio Teranga').title, 'Avant');
  assert.equal(after.json.stations.find((one) => one.name === 'Radio Teranga').title, 'Après');
  assert.equal(before.headers.get('cache-control'), null);
});
