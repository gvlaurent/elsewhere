// Rôle : vérifie l'application Express telle qu'elle est assemblée dans
// app.js : route de santé, route inconnue et lecture du corps JSON.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './app.js';
import { startApp, postJson } from './start-app-for-tests.js';

test('GET /api/health répond 200 avec { status: "ok" }', async (t) => {
  const baseUrl = await startApp(t, createApp());

  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('une route inconnue sous /api répond 404 en JSON', async (t) => {
  const baseUrl = await startApp(t, createApp());

  const response = await fetch(`${baseUrl}/api/nexiste-pas`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: { message: 'Ressource introuvable', details: [] },
  });
});

test('un corps JSON mal formé répond 400', async (t) => {
  const baseUrl = await startApp(t, createApp());

  const { status, json } = await postJson(`${baseUrl}/api/health`, '{ "name": ');

  assert.equal(status, 400);
  assert.deepEqual(json, { error: { message: 'JSON mal formé', details: [] } });
});

test('un corps de plus de 100 ko est refusé avec 413', async (t) => {
  const baseUrl = await startApp(t, createApp());
  const bigBody = JSON.stringify({ text: 'a'.repeat(200_000) });

  const { status, json } = await postJson(`${baseUrl}/api/health`, bigBody);

  assert.equal(status, 413);
  assert.deepEqual(json, { error: { message: 'Requête refusée', details: [] } });
});

test('un encodage de caractères inconnu est refusé avec 415', async (t) => {
  const baseUrl = await startApp(t, createApp());

  const { status, json } = await postJson(
    `${baseUrl}/api/health`,
    '{}',
    'application/json; charset=latin9',
  );

  assert.equal(status, 415);
  assert.deepEqual(json, { error: { message: 'Requête refusée', details: [] } });
});

// En-têtes de sécurité posés par helmet (ELS-28, ADR-0013). Ils protègent
// le navigateur de l'auditeur même si une réponse de l'API était un jour
// affichée hors de l'interface.
test('les réponses de l\'API portent les en-têtes de sécurité de base', async (t) => {
  const baseUrl = await startApp(t, createApp());

  const response = await fetch(`${baseUrl}/api/health`);

  // Le navigateur ne devine pas le type du contenu : du JSON reste du JSON.
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  // Aucune page de l'API ne peut être affichée dans un cadre d'un autre site.
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  // Une seule politique pour tout le site, la même que les pages de
  // l'interface (render.yaml) : un site extérieur ne voit que l'origine,
  // jamais l'adresse complète. Render peut ajouter ses en-têtes aux
  // réponses de /api : deux valeurs différentes se contrediraient.
  assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  // HTTPS imposé au navigateur pendant un an pour cette adresse.
  assert.match(response.headers.get('strict-transport-security'), /max-age=31536000/);
  // L'outil du serveur n'est plus annoncé à un attaquant.
  assert.equal(response.headers.get('x-powered-by'), null);
  // Pas de politique de contenu (CSP) sur l'API (ADR-0013) : elle renvoie
  // du JSON, que le navigateur n'exécute pas ; et sa page de documentation
  // /api/docs/ (Swagger UI, ELS-29) doit rester lisible.
  assert.equal(response.headers.get('content-security-policy'), null);
});

test('une réponse d\'erreur porte aussi les en-têtes de sécurité', async (t) => {
  const baseUrl = await startApp(t, createApp());

  const response = await fetch(`${baseUrl}/api/nexiste-pas`);

  assert.equal(response.status, 404);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
});
