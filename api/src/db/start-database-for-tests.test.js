// Rôle : vérifie l'outil des schémas jetables (start-database-for-tests.js)
// sur ce qui compte pour la limite de connexions de Supabase (ELS-94,
// ADR-0024) : nombre de connexions borné et connu, chaque connexion dirigée
// vers le schéma jetable ou refusée, pool toujours fermé, et message clair
// quand la limite est atteinte malgré tout.
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from 'yaml';
import {
  TEST_POOL_SIZE,
  explainConnectionLimit,
  prepareConnections,
  requiresDatabase,
  startTestDatabase,
} from './start-database-for-tests.js';

// Une erreur du relais de Supabase, telle que pg la reçoit.
const LIMIT_REACHED =
  '(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15';

test('deux CI tiennent ensemble sous la limite de Supabase', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
  // Seule source du nombre de fichiers lancés à la fois. Sans ce réglage,
  // node --test en lance autant que de cœurs moins un : 7 sur 8 cœurs.
  const concurrency = Number(packageJson.scripts.test.match(/--test-concurrency=(\d+)/)?.[1]);
  assert.ok(Number.isInteger(concurrency), 'npm test doit fixer --test-concurrency');

  // Une CI : les fichiers de l'API × TEST_POOL_SIZE, plus 1 schéma jetable
  // pour le bout en bout. Deux CI doivent rester sous les 15 connexions du
  // relais de Supabase en mode session (fait extérieur, ADR-0024).
  const oneCi = concurrency * TEST_POOL_SIZE + TEST_POOL_SIZE;
  assert.ok(2 * oneCi < 15, `2 CI × ${oneCi} connexions`);
});

test('les travaux API de toutes les CI passent un à la fois, sans en annuler aucun', async () => {
  // Le fichier de la CI, à la racine du dépôt : seule source de ce réglage
  // (ELS-117, ADR-0028).
  const workflow = parse(await readFile(new URL('../../../.github/workflows/ci.yml', import.meta.url), 'utf8'));
  const { api, web, e2e } = workflow.jobs;

  // Un seul groupe pour tout le dépôt : un nom fixe, sans ${{ github.ref }},
  // sinon chaque branche aurait sa propre file et deux CI se croiseraient.
  assert.equal(typeof api.concurrency?.group, 'string');
  assert.doesNotMatch(api.concurrency.group, /\$\{\{/);
  // Le travail en cours n'est jamais annulé par celui qui arrive…
  assert.equal(api.concurrency['cancel-in-progress'], false);
  // … et la file garde jusqu'à 100 travaux en attente, au lieu d'un seul.
  assert.equal(api.concurrency.queue, 'max');

  // L'interface et le bout en bout restent en parallèle.
  assert.equal(web.concurrency, undefined);
  assert.equal(e2e.concurrency, undefined);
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

// Fabrique un faux pool, pour tester prepareConnections sans base. Reçoit
// ce que doit faire connect() (une fonction qui renvoie une promesse) ;
// renvoie le faux pool, au format de pg (connect sans rappel = promesse).
function fakePool(connect) {
  return { connect };
}

// Fabrique une fausse connexion. Reçoit ce que doit faire query(sql) ;
// renvoie la connexion, qui note ses requêtes et l'erreur reçue par release.
function fakeClient(query = async () => {}) {
  const client = {
    queries: [],
    releasedWith: 'pas rendue',
    async query(sql) {
      client.queries.push(sql);
      return query(sql);
    },
    release(error) {
      client.releasedWith = error;
    },
  };
  return client;
}

// Appelle pool.connect comme le fait pool.query (avec un rappel). Reçoit le
// pool ; renvoie une promesse de { error, client }.
function connectWithCallback(pool) {
  return new Promise((resolve) => pool.connect((error, client) => resolve({ error, client })));
}

test('une reconnexion refusée en plein test donne aussi le message clair', async () => {
  // Le relais refuse la connexion, comme quand la limite est atteinte.
  const pool = prepareConnections(
    fakePool(() => Promise.reject(new Error(LIMIT_REACHED))),
    'test_abc',
  );

  const { error } = await connectWithCallback(pool);
  assert.match(error.message, /limite de 15 connexions de Supabase/);
  await assert.rejects(pool.connect(), /limite de 15 connexions de Supabase/);
});

test('chaque nouvelle connexion vise le schéma jetable, une seule fois', async () => {
  const client = fakeClient();
  const pool = prepareConnections(fakePool(async () => client), 'test_abc');

  const first = await connectWithCallback(pool);
  // La même connexion, reprise par la requête suivante : pas de second SET.
  await pool.connect();

  assert.equal(first.client, client);
  assert.deepEqual(client.queries, ['SET search_path TO test_abc, public']);
});

test('si le schéma jetable ne peut être réglé, la connexion est refusée et détruite', async () => {
  const setFailed = new Error('connexion coupée');
  const client = fakeClient(() => Promise.reject(setFailed));
  const pool = prepareConnections(fakePool(async () => client), 'test_abc');

  // Par pool.query (rappel) : le test reçoit l'erreur, et aucune requête
  // ne part sans schéma jetable, donc jamais vers les vraies tables.
  const { error, client: given } = await connectWithCallback(pool);
  assert.match(error.message, /schéma jetable test_abc/);
  assert.equal(error.cause, setFailed);
  assert.equal(given, undefined);
  // release(erreur) : pg détruit la connexion au lieu de la rendre au pool.
  assert.equal(client.releasedWith, setFailed);

  await assert.rejects(pool.connect(), /schéma jetable test_abc/);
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
