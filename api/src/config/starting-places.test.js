// Rôle : vérifie que la liste des lieux de départ respecte les règles de la
// table places (code pays, fuseau IANA) avant même de toucher la base.
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTING_PLACES } from './starting-places.js';

test('les 6 lieux de départ validés le 28/11/2026', () => {
  assert.deepEqual(
    STARTING_PLACES.map((place) => place.name),
    ['Dakar', 'Lagos', 'Accra', 'Bogotá', 'Istanbul', 'Lisbonne'],
  );
});

test('chaque lieu a un code pays ISO, un nom de pays, des alias et un fuseau IANA valide', () => {
  for (const place of STARTING_PLACES) {
    assert.match(place.countryCode, /^[A-Z]{2}$/, place.name);
    assert.ok(place.countryName.trim(), place.name);
    assert.ok(place.stateAliases.length > 0, place.name);
    // Intl refuse un fuseau inconnu (RangeError) : c'est la preuve que le
    // nom IANA existe vraiment.
    assert.doesNotThrow(() => new Intl.DateTimeFormat('fr', { timeZone: place.timezone }), place.name);
  }
});

test('deux lieux n\'ont jamais le même nom dans un même pays (règle UNIQUE de places)', () => {
  const keys = STARTING_PLACES.map((place) => `${place.countryCode}/${place.name}`);
  assert.equal(new Set(keys).size, keys.length);
});

test('chaque lieu a sa position, dans les bornes de la carte, à deux décimales (ELS-80)', () => {
  for (const place of STARTING_PLACES) {
    assert.ok(place.latitude >= -90 && place.latitude <= 90, place.name);
    assert.ok(place.longitude >= -180 && place.longitude <= 180, place.name);
    // Deux décimales au plus : la précision des colonnes de la base.
    assert.equal(Math.round(place.latitude * 100) / 100, place.latitude, place.name);
    assert.equal(Math.round(place.longitude * 100) / 100, place.longitude, place.name);
  }
});

test('les positions sont les mêmes que celles écrites par la migration 004', async () => {
  // La migration remplit les lieux déjà en base, l'import ceux d'une base
  // neuve : les deux doivent donner la même position.
  const sql = await readFile(new URL('../db/migrations/004_place_positions.sql', import.meta.url), 'utf8');
  const fromMigration = [...sql.matchAll(
    /SET latitude = (-?[\d.]+), longitude = (-?[\d.]+) WHERE country_code = '(\w\w)' AND name = '([^']+)'/g,
  )].map(([, latitude, longitude, countryCode, name]) => ({
    name, countryCode, latitude: Number(latitude), longitude: Number(longitude),
  }));

  assert.deepEqual(
    fromMigration,
    STARTING_PLACES.map(({ name, countryCode, latitude, longitude }) => ({ name, countryCode, latitude, longitude })),
  );
});
