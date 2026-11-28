// Rôle : vérifie la règle « jamais de faux titre » à la lecture
// (fresh-title.js) : un titre de moins de 5 minutes est montré, sinon null.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshTitle, TITLE_MAX_AGE_MS } from './fresh-title.js';

const now = new Date('2026-11-28T21:58:00Z');

test('un titre lu il y a moins de 5 minutes est montré', () => {
  assert.equal(freshTitle('Amakye Dede – Iron Boy', '2026-11-28T21:56:00Z', now), 'Amakye Dede – Iron Boy');
});

test('un titre de 5 minutes ou plus est « indisponible »', () => {
  const fiveMinutesAgo = new Date(now.getTime() - TITLE_MAX_AGE_MS);
  assert.equal(freshTitle('Ancien titre', fiveMinutesAgo, now), null);
});

test('sans titre ou sans heure de lecture : indisponible', () => {
  assert.equal(freshTitle(null, null, now), null);
  assert.equal(freshTitle('Titre', null, now), null);
});

test('une heure de lecture dans le futur n\'est pas crue', () => {
  assert.equal(freshTitle('Titre', '2026-11-28T22:00:00Z', now), null);
});
