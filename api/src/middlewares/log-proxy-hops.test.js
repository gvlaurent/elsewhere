// Rôle : vérifie le diagnostic des relais (ELS-93, ADR-0025) : coupé par
// défaut ; allumé par LOG_PROXY_HOPS=true, il note une fois chaque nombre
// d'adresses vu dans X-Forwarded-For, jamais les adresses elles-mêmes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { startApp } from '../start-app-for-tests.js';

// Demande la route de santé avec l'en-tête X-Forwarded-For donné (ou sans
// en-tête si forwardedFor est absent). Renvoie la réponse, lue en entier.
async function askHealth(baseUrl, forwardedFor) {
  const headers = forwardedFor === undefined ? {} : { 'X-Forwarded-For': forwardedFor };
  const response = await fetch(`${baseUrl}/api/health`, { headers });
  await response.arrayBuffer();
  return response;
}

test('diagnostic coupé par défaut : rien n\'est noté', async (t) => {
  const infos = t.mock.method(console, 'info', () => {});
  // TRUST_PROXY_HOPS=1 évite l'avertissement d'express-rate-limit, sans
  // rapport avec ce test.
  const baseUrl = await startApp(t, createApp({ env: { TRUST_PROXY_HOPS: '1' } }));

  await askHealth(baseUrl, '203.0.113.7, 10.0.0.5');

  assert.equal(infos.mock.callCount(), 0);
});

test('diagnostic allumé : chaque nombre d\'adresses est noté une fois, sans aucune adresse', async (t) => {
  const infos = t.mock.method(console, 'info', () => {});
  const baseUrl = await startApp(t, createApp({ env: { LOG_PROXY_HOPS: 'true', TRUST_PROXY_HOPS: '1' } }));

  await askHealth(baseUrl, '203.0.113.7, 10.0.0.5');
  await askHealth(baseUrl, '198.51.100.1, 10.0.0.6');
  await askHealth(baseUrl, '203.0.113.7');
  await askHealth(baseUrl);

  const lines = infos.mock.calls.map((call) => call.arguments.join(' '));
  assert.equal(lines.length, 3, lines.join('\n'));
  assert.match(lines[0], /X-Forwarded-For : 2 adresse/);
  assert.match(lines[1], /X-Forwarded-For : 1 adresse/);
  assert.match(lines[2], /X-Forwarded-For : 0 adresse/);
  // Aucune donnée personnelle : ni adresse IPv4 ni morceau d'adresse.
  for (const line of lines) {
    assert.doesNotMatch(line, /\d+\.\d+\.\d+/);
  }
});
