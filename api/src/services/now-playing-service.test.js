// Rôle : vérifie les règles du titre en cours relevé pendant l'écoute
// (now-playing-service.js) sans base ni réseau : la base est simulée par un
// petit objet en mémoire, le flux par une fausse fonction readStreamTitle,
// et l'heure par une horloge que le test avance à la main.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNowPlayingService } from './now-playing-service.js';
import { HttpError } from '../errors/http-error.js';

const T0 = Date.parse('2026-11-29T10:15:00.000Z');

// Fausse base : des stations en mémoire, lues et écrites par les deux
// fonctions du repository. Reçoit la liste des stations ; renvoie
// { repositories, stations, saves } : saves note chaque écriture.
function fakeDatabase(list) {
  const stations = new Map(list.map((station) => [station.id, {
    status: 'active', lastTitle: null, lastTitleReadAt: null, ...station,
  }]));
  const saves = [];
  const repositories = {
    findStationForNowPlaying: async (db, id) => {
      const station = stations.get(id);
      return station ? { ...station } : null;
    },
    saveStationTitle: async (db, id, title, readAt) => {
      saves.push({ id, title, readAt });
      Object.assign(stations.get(id), { lastTitle: title, lastTitleReadAt: title === null ? null : readAt });
    },
  };
  return { repositories, stations, saves };
}

// Fausse lecture de flux : répond le texte prévu pour chaque adresse et
// note les adresses lues. Reçoit { adresse: texte }.
function fakeStream(answers) {
  const reads = [];
  const readStreamTitle = async (url) => {
    reads.push(url);
    return answers[url] ?? null;
  };
  return { readStreamTitle, reads };
}

// Horloge réglable : clock() renvoie l'instant courant, advance(ms) l'avance.
function fakeClock() {
  let now = T0;
  return { clock: () => new Date(now), advance: (ms) => { now += ms; } };
}

const teranga = { id: 7, name: 'Radio Teranga', streamUrl: 'https://stream.example/teranga' };
const sabar = { id: 8, name: 'Sabar FM', streamUrl: 'https://stream.example/sabar' };

test('lit le flux enregistré en base, classe le texte, écrit le titre et le renvoie', async () => {
  const db = fakeDatabase([teranga]);
  const stream = fakeStream({ [teranga.streamUrl]: "Now On Air:Youssou N'Dour - Birima" });
  const { clock } = fakeClock();
  const service = createNowPlayingService({ repositories: db.repositories, readStreamTitle: stream.readStreamTitle, clock });

  const result = await service.getNowPlaying(null, 7);

  assert.deepEqual(result, { stationId: 7, title: "Youssou N'Dour – Birima", readAt: '2026-11-29T10:15:00.000Z' });
  assert.deepEqual(stream.reads, [teranga.streamUrl]);
  assert.deepEqual(db.saves, [{ id: 7, title: "Youssou N'Dour – Birima", readAt: new Date(T0) }]);
});

test('un texte refusé ou absent efface l\'ancien titre, et la réponse est sans titre', async () => {
  const db = fakeDatabase([{ ...teranga, lastTitle: 'Ancien – Titre', lastTitleReadAt: new Date(T0 - 60_000) }]);
  const stream = fakeStream({ [teranga.streamUrl]: '23087 - 20956' });
  const { clock } = fakeClock();
  const service = createNowPlayingService({ repositories: db.repositories, readStreamTitle: stream.readStreamTitle, clock });

  const result = await service.getNowPlaying(null, 7);

  assert.deepEqual(result, { stationId: 7, title: null, readAt: null });
  assert.deepEqual(db.saves, [{ id: 7, title: null, readAt: new Date(T0) }]);
  assert.equal(db.stations.get(7).lastTitle, null);
});

test('relue il y a moins de 25 s : la valeur en base est renvoyée sans relire le flux', async () => {
  const db = fakeDatabase([teranga]);
  const stream = fakeStream({ [teranga.streamUrl]: 'Fela Kuti - Zombie' });
  const { clock, advance } = fakeClock();
  const service = createNowPlayingService({ repositories: db.repositories, readStreamTitle: stream.readStreamTitle, clock });

  await service.getNowPlaying(null, 7);
  advance(24_000);
  const cached = await service.getNowPlaying(null, 7);
  advance(1_000);
  await service.getNowPlaying(null, 7);

  assert.deepEqual(cached, { stationId: 7, title: 'Fela Kuti – Zombie', readAt: '2026-11-29T10:15:00.000Z' });
  // Une lecture au départ, puis une autre une fois les 25 s écoulées.
  assert.equal(stream.reads.length, 2);
});

test('une station relue sans titre n\'est pas relue non plus avant 25 s', async () => {
  const db = fakeDatabase([teranga]);
  const stream = fakeStream({});
  const { clock, advance } = fakeClock();
  const service = createNowPlayingService({ repositories: db.repositories, readStreamTitle: stream.readStreamTitle, clock });

  await service.getNowPlaying(null, 7);
  advance(10_000);
  assert.deepEqual(await service.getNowPlaying(null, 7), { stationId: 7, title: null, readAt: null });

  assert.equal(stream.reads.length, 1);
});

test('plusieurs auditeurs en même temps sur une station : une seule lecture du flux', async () => {
  const db = fakeDatabase([teranga]);
  const stream = fakeStream({ [teranga.streamUrl]: 'Fela Kuti - Zombie' });
  const { clock } = fakeClock();
  const service = createNowPlayingService({ repositories: db.repositories, readStreamTitle: stream.readStreamTitle, clock });

  const results = await Promise.all([1, 2, 3].map(() => service.getNowPlaying(null, 7)));

  assert.equal(stream.reads.length, 1);
  for (const result of results) assert.equal(result.title, 'Fela Kuti – Zombie');
});

test('au-delà de la limite de lectures simultanées, la valeur en base est renvoyée sans lire', async () => {
  const db = fakeDatabase([teranga, { ...sabar, lastTitle: 'Baaba Maal – Yela', lastTitleReadAt: new Date(T0 - 60_000) }]);
  const reads = [];
  let releaseTeranga;
  // La lecture de Teranga reste en cours jusqu'à ce que le test la libère.
  const readStreamTitle = (url) => {
    reads.push(url);
    return new Promise((resolve) => { releaseTeranga = () => resolve('Fela Kuti - Zombie'); });
  };
  const { clock } = fakeClock();
  const service = createNowPlayingService({
    repositories: db.repositories, readStreamTitle, clock, maxConcurrentReads: 1,
  });

  const terangaPending = service.getNowPlaying(null, 7);
  // Laisse la première requête atteindre la lecture du flux.
  await new Promise((resolve) => setImmediate(resolve));
  const sabarResult = await service.getNowPlaying(null, 8);
  releaseTeranga();
  await terangaPending;

  assert.deepEqual(sabarResult, { stationId: 8, title: 'Baaba Maal – Yela', readAt: '2026-11-29T10:14:00.000Z' });
  assert.deepEqual(reads, [teranga.streamUrl]);
  assert.equal(db.saves.some((save) => save.id === 8), false);
});

test('la valeur en base passe par la règle des 5 minutes', async () => {
  const db = fakeDatabase([{ ...teranga, lastTitle: 'Vieux – Titre', lastTitleReadAt: new Date(T0 - 6 * 60_000) }]);
  const { clock } = fakeClock();
  const service = createNowPlayingService({
    repositories: db.repositories, readStreamTitle: async () => assert.fail('pas de lecture'), clock, maxConcurrentReads: 0,
  });

  assert.deepEqual(await service.getNowPlaying(null, 7), { stationId: 7, title: null, readAt: null });
});

test('station inconnue ou masquée : 404, sans lire aucun flux', async () => {
  const db = fakeDatabase([{ ...teranga, status: 'hidden' }]);
  const stream = fakeStream({ [teranga.streamUrl]: 'Fela Kuti - Zombie' });
  const service = createNowPlayingService({ repositories: db.repositories, readStreamTitle: stream.readStreamTitle });

  for (const id of [7, 999]) {
    await assert.rejects(service.getNowPlaying(null, id), (error) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 404);
      assert.equal(error.message, 'Station introuvable');
      return true;
    });
  }
  assert.equal(stream.reads.length, 0);
});

test('chaque service a sa propre mémoire des relevés', async () => {
  const db = fakeDatabase([teranga]);
  const stream = fakeStream({});
  const options = { repositories: db.repositories, readStreamTitle: stream.readStreamTitle, clock: fakeClock().clock };

  await createNowPlayingService(options).getNowPlaying(null, 7);
  await createNowPlayingService(options).getNowPlaying(null, 7);

  assert.equal(stream.reads.length, 2);
});

test('le service exige qu\'on lui fournisse la lecture du flux (createApp branche le client ICY)', () => {
  assert.throws(() => createNowPlayingService(), TypeError);
});
