// Rôle : vérifie le réglage du chiffrement de la connexion à la base
// (buildSslConfig dans pool.js) et la taille du pool (createPool), sans
// se connecter à aucune base.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildSslConfig, createPool } from './pool.js';

test('une base locale se connecte sans chiffrement', () => {
  assert.equal(buildSslConfig('postgres://dev@localhost:5432/elsewhere'), false);
  assert.equal(buildSslConfig('postgres://dev@127.0.0.1:5432/elsewhere'), false);
});

test('une base distante sans certificat est refusée', () => {
  assert.throws(
    () => buildSslConfig('postgres://u@aws-0-eu-west-3.pooler.supabase.com:5432/postgres'),
    /DATABASE_CA_CERT manquant/,
  );
});

test('une base distante est vérifiée avec le certificat fourni', () => {
  // N'importe quel fichier lisible fait l'affaire : on vérifie seulement
  // que son contenu est bien transmis à pg.
  const ssl = buildSslConfig(
    'postgres://u@aws-0-eu-west-3.pooler.supabase.com:5432/postgres',
    // fileURLToPath, et non new URL(…).pathname : pathname garde les
    // caractères encodés (« é » devient « %C3%A9 ») et le fichier serait
    // introuvable dans un dossier au nom accentué (ELS-72).
    fileURLToPath(import.meta.url),
  );

  assert.match(ssl.ca, /buildSslConfig/);
});

// Remplace DATABASE_URL par une base locale le temps d'un test (aucune
// connexion n'est ouverte : pg ne se connecte qu'à la première requête).
// Reçoit le contexte du test (t), où elle programme le retour de l'ancienne
// valeur à la fin du test ; ne renvoie rien.
function withLocalDatabaseUrl(t) {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgres://dev@localhost:5432/elsewhere';
  t.after(() => {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  });
}

test('sans option, le pool garde les réglages de pg (API en ligne inchangée)', async (t) => {
  withLocalDatabaseUrl(t);
  const pool = createPool();
  t.after(() => pool.end());

  assert.equal(pool.options.max, 10);
  assert.equal(pool.options.idleTimeoutMillis, 10000);
});

test('les tests peuvent borner le pool à une seule connexion', async (t) => {
  withLocalDatabaseUrl(t);
  const pool = createPool({ max: 1, idleTimeoutMillis: 0 });
  t.after(() => pool.end());

  assert.equal(pool.options.max, 1);
  assert.equal(pool.options.idleTimeoutMillis, 0);
});
