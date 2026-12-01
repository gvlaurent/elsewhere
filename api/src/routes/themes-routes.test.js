// Rôle : vérifie l'entrée par thème (F2) de bout en bout, par HTTP, comme le
// navigateur, sur l'application assemblée (createApp) branchée à une base
// jetable : la liste des thèmes, les stations d'un thème, le thème vide et
// son voisin, le thème inconnu. Ces routes sont publiques : on écoute sans
// compte, aucun cookie n'est envoyé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { startApp, sendRequest } from '../start-app-for-tests.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';
import { upsertPlace } from '../repositories/places-repository.js';
import { upsertStations } from '../repositories/stations-repository.js';
import { replaceStationThemes } from '../repositories/themes-repository.js';
import { THEMES } from '../config/themes.js';

const ACCRA = { name: 'Accra', countryCode: 'GH', countryName: 'Ghana', timezone: 'Africa/Accra' };
const ISTANBUL = { name: 'Istanbul', countryCode: 'TR', countryName: 'Turquie', timezone: 'Europe/Istanbul' };

let counter = 0;
// Fabrique une station au format de upsertStations.
function station(name) {
  counter += 1;
  return {
    externalId: `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`,
    name,
    streamUrl: `https://stream.example/${counter}`,
    homepageUrl: `https://radio.example/${counter}`,
  };
}

// Démarre l'API sur une base jetable et y range les stations données.
// Reçoit le contexte du test et une liste de { place, station, themes }.
// Renvoie { db, url }, url complétant un chemin en adresse complète.
async function startThemesApi(t, entries = []) {
  const db = await startTestDatabase(t);
  for (const { place, station: s, themes } of entries) {
    const saved = await upsertPlace(db, place);
    await upsertStations(db, saved.id, [s]);
    await replaceStationThemes(db, [{ externalId: s.externalId, themeSlugs: themes }]);
  }
  const baseUrl = await startApp(t, createApp({ db }));
  return { db, url: (path) => `${baseUrl}${path}` };
}

test('GET /api/themes : les 11 thèmes dans l\'ordre de la liste, avec leurs stations actives, sans compte', requiresDatabase, async (t) => {
  const joy = station('Joy FM');
  const hidden = station('Radio masquée');
  const { db, url } = await startThemesApi(t, [
    { place: ACCRA, station: joy, themes: ['highlife', 'afrobeats'] },
    { place: ACCRA, station: hidden, themes: ['highlife'] },
  ]);
  await db.query("UPDATE stations SET status = 'hidden' WHERE external_id = $1", [hidden.externalId]);

  const response = await sendRequest(url('/api/themes'));

  assert.equal(response.status, 200);
  assert.deepEqual(response.json.themes.map((theme) => theme.slug), THEMES.map((theme) => theme.slug));
  assert.deepEqual(response.json.themes[0], { slug: 'afrobeats', name: 'Afrobeats', stationCount: 1 });
  // La station masquée n'est pas comptée.
  assert.deepEqual(response.json.themes[1], { slug: 'highlife', name: 'Highlife', stationCount: 1 });
  // Un thème vide reste dans la liste.
  assert.deepEqual(response.json.themes.at(-1), { slug: 'fado', name: 'Fado', stationCount: 0 });
});

test('GET /api/themes/:slug/stations : le thème et ses stations de tous les lieux, titre seulement s\'il est frais', requiresDatabase, async (t) => {
  const joy = station('Joy FM');
  const fresh = station('Arabesk FM');
  const { db, url } = await startThemesApi(t, [
    { place: ACCRA, station: joy, themes: ['jazz'] },
    { place: ISTANBUL, station: fresh, themes: ['jazz'] },
  ]);
  // Titre lu il y a une minute : montré. Titre lu il y a une heure : jamais
  // montré, la station est « titre indisponible ».
  await db.query(
    "UPDATE stations SET last_title = 'Müslüm Gürses – Nilüfer', last_title_read_at = now() - interval '1 minute' WHERE external_id = $1",
    [fresh.externalId],
  );
  await db.query(
    "UPDATE stations SET last_title = 'Vieux titre', last_title_read_at = now() - interval '1 hour' WHERE external_id = $1",
    [joy.externalId],
  );

  const response = await sendRequest(url('/api/themes/jazz/stations'));

  assert.equal(response.status, 200);
  assert.deepEqual(response.json.theme, { slug: 'jazz', name: 'Jazz', stationCount: 2 });
  assert.equal(response.json.neighbor, null);
  const [first, second] = response.json.stations;
  assert.deepEqual(Object.keys(first).sort(), ['countryCode', 'countryName', 'givesTitles', 'homepageUrl', 'id', 'name', 'placeName', 'streamUrl', 'timezone', 'title']);
  // Deux lettres majuscules (ISO 3166-1), pour le drapeau de la station (ELS-78).
  assert.match(first.countryCode, /^[A-Z]{2}$/);
  assert.equal(first.countryCode, 'GH');
  // Le fuseau du lieu sert au lecteur, qui affiche l'heure locale (ELS-25).
  assert.deepEqual(
    { name: first.name, placeName: first.placeName, countryName: first.countryName, timezone: first.timezone, title: first.title },
    { name: 'Joy FM', placeName: 'Accra', countryName: 'Ghana', timezone: 'Africa/Accra', title: null },
  );
  assert.equal(first.streamUrl, joy.streamUrl);
  assert.equal(first.homepageUrl, joy.homepageUrl);
  assert.deepEqual(
    { name: second.name, placeName: second.placeName, title: second.title },
    { name: 'Arabesk FM', placeName: 'Istanbul', title: 'Müslüm Gürses – Nilüfer' },
  );
});

test('GET /api/themes/:slug/stations dit si chaque station donne ses titres : oui, non ou pas encore testée (ELS-90)', requiresDatabase, async (t) => {
  const yes = station('Oui FM');
  const no = station('Non FM');
  const untested = station('Pas testée FM');
  const { db, url } = await startThemesApi(t, [
    { place: ACCRA, station: yes, themes: ['jazz'] },
    { place: ACCRA, station: no, themes: ['jazz'] },
    { place: ACCRA, station: untested, themes: ['jazz'] },
  ]);
  await db.query('UPDATE stations SET gives_titles = true, titles_checked_at = now() WHERE external_id = $1', [yes.externalId]);
  await db.query('UPDATE stations SET gives_titles = false, titles_checked_at = now() WHERE external_id = $1', [no.externalId]);

  const response = await sendRequest(url('/api/themes/jazz/stations'));

  assert.equal(response.status, 200);
  assert.deepEqual(
    response.json.stations.map(({ name, givesTitles }) => [name, givesTitles]),
    [['Non FM', false], ['Oui FM', true], ['Pas testée FM', null]],
  );
});

test('thème vide : aucune station, et le voisin qui en a est proposé', requiresDatabase, async (t) => {
  const { url } = await startThemesApi(t, [
    { place: ISTANBUL, station: station('Arabesk FM'), themes: ['arabesk'] },
  ]);

  const response = await sendRequest(url('/api/themes/fado/stations'));

  assert.equal(response.status, 200);
  assert.deepEqual(response.json, {
    theme: { slug: 'fado', name: 'Fado', stationCount: 0 },
    stations: [],
    neighbor: { slug: 'arabesk', name: 'Arabesk', stationCount: 1 },
  });
});

test('thème vide dont le voisin est vide aussi : le voisin du voisin est proposé', requiresDatabase, async (t) => {
  const { url } = await startThemesApi(t, [
    { place: ISTANBUL, station: station('Türkü FM'), themes: ['turku'] },
  ]);

  const response = await sendRequest(url('/api/themes/fado/stations'));

  // fado → arabesk (vide) → türkü.
  assert.deepEqual(response.json.neighbor, { slug: 'turku', name: 'Türkü', stationCount: 1 });
});

test('aucun thème de la chaîne n\'a de station : pas de proposition', requiresDatabase, async (t) => {
  const { url } = await startThemesApi(t, [
    // Seul highlife a une station, mais il n'est pas sur la chaîne de fado.
    { place: ACCRA, station: station('Joy FM'), themes: ['highlife'] },
  ]);

  const response = await sendRequest(url('/api/themes/fado/stations'));

  assert.equal(response.status, 200);
  assert.deepEqual(response.json.stations, []);
  assert.equal(response.json.neighbor, null);
});

test('un thème hors de la liste répond 404', requiresDatabase, async (t) => {
  const { url } = await startThemesApi(t);

  const response = await sendRequest(url('/api/themes/polka/stations'));

  assert.equal(response.status, 404);
  assert.equal(response.json.error.message, 'Thème introuvable');
});

test('un slug mal formé est refusé avant d\'atteindre la base (400)', requiresDatabase, async (t) => {
  const { url } = await startThemesApi(t);

  const response = await sendRequest(url(`/api/themes/${encodeURIComponent("' OR 1=1 --")}/stations`));

  assert.equal(response.status, 400);
  assert.equal(response.json.error.details[0].field, 'slug');
});

test('deux GET /api/themes ne lisent la base qu’une fois, avec un cache navigateur d’une minute (ELS-119)', requiresDatabase, async (t) => {
  const { db } = await startThemesApi(t, [{ place: ACCRA, station: station('Joy FM'), themes: ['highlife'] }]);
  // Compte les requêtes SQL : la route des thèmes n'utilise que query.
  let queries = 0;
  const counted = { query: (...args) => { queries += 1; return db.query(...args); } };
  const baseUrl = await startApp(t, createApp({ db: counted }));

  const first = await fetch(`${baseUrl}/api/themes`);
  const second = await fetch(`${baseUrl}/api/themes`);

  assert.deepEqual(await second.json(), await first.json());
  assert.equal(queries, 1);
  assert.equal(first.headers.get('cache-control'), 'public, max-age=60');
});

test('les stations d’un thème ne sont jamais gardées en mémoire (titres frais, ELS-119)', requiresDatabase, async (t) => {
  const joy = station('Joy FM');
  const { db, url } = await startThemesApi(t, [{ place: ACCRA, station: joy, themes: ['highlife'] }]);

  await sendRequest(url('/api/themes/highlife/stations'));
  await db.query("UPDATE stations SET last_title = 'Nouveau', last_title_read_at = now() WHERE external_id = $1", [joy.externalId]);
  const after = await fetch(url('/api/themes/highlife/stations'));

  assert.equal((await after.json()).stations[0].title, 'Nouveau');
  assert.equal(after.headers.get('cache-control'), null);
});
