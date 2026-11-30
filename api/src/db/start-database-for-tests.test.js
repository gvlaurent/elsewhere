// Rôle : vérifie l'outil des schémas jetables (start-database-for-tests.js)
// sur ce qui compte pour la limite de 15 connexions de Supabase (ELS-94,
// ADR-0024) : nombre de connexions borné et connu, pool toujours fermé, et
// message clair quand la limite est atteinte malgré tout.
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TEST_POOL_SIZE,
  explainConnectionErrors,
  explainConnectionLimit,
  requiresDatabase,
  startTestDatabase,
} from './start-database-for-tests.js';

// Budget de connexions des tests de l'API pour une CI (calcul dans
// l'ADR-0024) : 3 fichiers en parallèle × 1 connexion.
const API_TESTS_CONNECTION_BUDGET = 3;

// Une erreur du relais de Supabase, telle que pg la reçoit.
const LIMIT_REACHED =
  '(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15';

test('les tests de l’API ouvrent au plus 3 connexions à la fois', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
  // Sans --test-concurrency, node --test lance autant de fichiers que de
  // cœurs moins un : 7 sur un ordinateur à 8 cœurs, d'où le réglage fixe.
  const concurrency = Number(packageJson.scripts.test.match(/--test-concurrency=(\d+)/)?.[1]);

  assert.equal(TEST_POOL_SIZE, 1);
  assert.ok(concurrency * TEST_POOL_SIZE <= API_TESTS_CONNECTION_BUDGET, `${concurrency} fichiers × ${TEST_POOL_SIZE}`);
});

test('EMAXCONNSESSION devient une phrase qui accuse la limite de Supabase, pas le code', () => {
  const original = new Error(LIMIT_REACHED);

  const explained = explainConnectionLimit(original);

  assert.match(explained.message, /limite de 15 connexions de Supabase/);
  assert.match(explained.message, /pas le code/);
  // L'erreur d'origine reste attachée, pour qui veut le détail.
  assert.equal(explained.cause, original);
});

test('une autre erreur de connexion est rendue telle quelle', () => {
  const original = Object.assign(new Error('password authentication failed'), { code: '28P01' });

  assert.equal(explainConnectionLimit(original), original);
});

test('le pool d’un schéma jetable a une seule connexion, gardée jusqu’à la fin', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);

  assert.equal(db.options.max, TEST_POOL_SIZE);
  // 0 : une connexion inactive n'est jamais refermée puis rouverte en cours
  // de test, ce qui serait une occasion de plus de buter sur la limite.
  assert.equal(db.options.idleTimeoutMillis, 0);
});


test('une reconnexion refusée en plein test donne aussi le message clair', async () => {
  // Faux pool : connect échoue comme le relais quand la limite est atteinte,
  // dans ses deux formes (rappel, utilisé par pool.query ; promesse).
  const fakePool = {
    connect(callback) {
      const error = new Error(LIMIT_REACHED);
      if (callback) return callback(error);
      return Promise.reject(error);
    },
  };
  const pool = explainConnectionErrors(fakePool);

  const viaCallback = await new Promise((resolve) => pool.connect((error) => resolve(error)));
  assert.match(viaCallback.message, /limite de 15 connexions de Supabase/);
  await assert.rejects(pool.connect(), /limite de 15 connexions de Supabase/);
});

test('le pool est fermé même si l’effacement du schéma échoue', requiresDatabase, async () => {
  // Faux contexte de test : on garde l'effacement pour le lancer nous-mêmes.
  const cleanups = [];
  const db = await startTestDatabase({ after: (cleanup) => cleanups.push(cleanup) });
  const { rows } = await db.query('SELECT current_schema() AS schema');
  // On efface le schéma avant l'outil : son DROP SCHEMA échouera.
  await db.query(`DROP SCHEMA ${rows[0].schema} CASCADE`);

  await assert.rejects(cleanups[0]());

  assert.equal(db.ended, true);
});
