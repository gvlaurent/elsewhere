// Rôle : vérifie l'accès aux données des thèmes (themes-repository.js) sur
// une vraie base PostgreSQL, dans un schéma jetable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findThemeById } from './themes-repository.js';
import { startTestDatabase, requiresDatabase } from '../db/start-database-for-tests.js';

// Le slug est propre au test, pour ne jamais heurter une liste de thèmes
// remplie par migration.
test('findThemeById renvoie le thème demandé', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);
  const { rows: [theme] } = await db.query(
    "INSERT INTO themes (slug, name) VALUES ('theme-de-test-themes', 'Highlife de test') RETURNING id",
  );

  assert.deepEqual(await findThemeById(db, theme.id), { id: theme.id, name: 'Highlife de test' });
});

test('findThemeById renvoie null pour un identifiant inconnu', requiresDatabase, async (t) => {
  const db = await startTestDatabase(t);

  assert.equal(await findThemeById(db, 999_999), null);
});
