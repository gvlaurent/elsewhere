// Rôle : vérifie l'outil de comparaison des textes (lib/normalize-text.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeText } from './normalize-text.js';

test('normalizeText ignore majuscules, accents et espaces autour', () => {
  assert.equal(normalizeText('  Bogotá D.C. '), 'bogota d.c.');
  assert.equal(normalizeText('Chișinău'), 'chisinau');
});
