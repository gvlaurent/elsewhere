// Rôle : vérifie les règles des thèmes (theme-rules.js) sans base ni
// réseau : quelles étiquettes de Radio Browser désignent quel thème, et quel
// thème voisin proposer quand un thème est vide.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { themeSlugsForTags, findNeighborWithStations } from './theme-rules.js';
import { THEMES } from '../config/themes.js';

test('une étiquette connue désigne son thème', () => {
  assert.deepEqual(themeSlugsForTags('highlife'), ['highlife']);
  assert.deepEqual(themeSlugsForTags('amapiano'), ['afrobeats']);
  assert.deepEqual(themeSlugsForTags('turkish folk'), ['turku']);
});

test('les majuscules et les espaces autour ne comptent pas', () => {
  assert.deepEqual(themeSlugsForTags('  HighLife ,AFROBEAT  '), ['afrobeats', 'highlife']);
  assert.deepEqual(themeSlugsForTags('TÜRKÜ'), ['turku']);
});

test('une étiquette inconnue, partielle ou vide ne donne aucun thème', () => {
  assert.deepEqual(themeSlugsForTags('pop,news,talk'), []);
  // « contient » ne suffit pas : l'étiquette doit être exactement celle de la liste.
  assert.deepEqual(themeSlugsForTags('jazz rock,salsa romantica'), []);
  assert.deepEqual(themeSlugsForTags(''), []);
  assert.deepEqual(themeSlugsForTags(',, ,'), []);
});

test('plusieurs étiquettes du même thème ne le donnent qu\'une fois, dans l\'ordre de la liste', () => {
  assert.deepEqual(themeSlugsForTags('rock,jazz,highife,hiplife,highlife'), ['highlife', 'jazz', 'rock']);
});

test('la liste fermée compte 11 thèmes, chacun avec un voisin de la liste', () => {
  assert.equal(THEMES.length, 11);
  const slugs = new Set(THEMES.map((theme) => theme.slug));
  for (const theme of THEMES) {
    assert.ok(slugs.has(theme.neighbor), `${theme.slug} : voisin ${theme.neighbor} inconnu`);
    assert.notEqual(theme.neighbor, theme.slug);
  }
});

// Une petite liste de thèmes de test, pour écrire les chaînes de voisins
// qu'on veut : a → b → c → a (une boucle).
const loop = [
  { slug: 'a', name: 'A', tags: [], neighbor: 'b' },
  { slug: 'b', name: 'B', tags: [], neighbor: 'c' },
  { slug: 'c', name: 'C', tags: [], neighbor: 'a' },
];

test('le voisin direct est proposé s\'il a des stations', () => {
  assert.equal(findNeighborWithStations('a', { a: 0, b: 2, c: 5 }, loop)?.slug, 'b');
});

test('voisin vide : on passe au voisin du voisin', () => {
  assert.equal(findNeighborWithStations('a', { a: 0, b: 0, c: 5 }, loop)?.slug, 'c');
});

test('aucun voisin n\'a de station : pas de proposition, et la boucle s\'arrête', () => {
  assert.equal(findNeighborWithStations('a', { a: 0, b: 0, c: 0 }, loop), null);
  // Un compte absent vaut zéro.
  assert.equal(findNeighborWithStations('a', {}, loop), null);
});

test('le thème lui-même n\'est jamais proposé comme son propre voisin', () => {
  // a est le voisin de c, mais c'est le thème de départ : on s'arrête.
  assert.equal(findNeighborWithStations('a', { a: 9, b: 0, c: 0 }, loop), null);
});

test('sur la vraie liste : fado vide renvoie vers arabesk, puis türkü', () => {
  assert.equal(findNeighborWithStations('fado', { arabesk: 4 })?.slug, 'arabesk');
  assert.equal(findNeighborWithStations('fado', { arabesk: 0, turku: 3 })?.slug, 'turku');
});
