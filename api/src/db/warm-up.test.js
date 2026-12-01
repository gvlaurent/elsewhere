// Rôle : vérifie la mise en route de la connexion au démarrage (warm-up.js,
// ELS-119) sans vraie base : la base est simulée, et le journal est noté
// dans des tableaux.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { warmUpDatabase } from './warm-up.js';

// Fabrique un faux journal. Ne reçoit rien ; renvoie { info, warn, lines }.
function fakeLogger() {
  const lines = { info: [], warn: [] };
  return { info: (text) => lines.info.push(text), warn: (text) => lines.warn.push(text), lines };
}

test('envoie une seule requête légère (SELECT 1) et note que la base est prête', async () => {
  const sent = [];
  const db = { query: async (sql) => { sent.push(sql); return { rows: [] }; } };
  const logger = fakeLogger();

  await warmUpDatabase(db, logger);

  assert.deepEqual(sent, ['SELECT 1']);
  assert.equal(logger.lines.info.length, 1);
  assert.deepEqual(logger.lines.warn, []);
});

test('base absente : un avertissement, jamais d’erreur qui ferait planter le serveur', async () => {
  const db = { query: async () => { throw new Error('connect ECONNREFUSED'); } };
  const logger = fakeLogger();

  await assert.doesNotReject(warmUpDatabase(db, logger));

  assert.equal(logger.lines.warn.length, 1);
  assert.match(logger.lines.warn[0], /ECONNREFUSED/);
});
