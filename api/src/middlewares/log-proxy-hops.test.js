// Rôle : vérifie le diagnostic des relais (ELS-93, ADR-0025) : coupé par
// défaut ; allumé par LOG_PROXY_HOPS=true, il ne note que les demandes
// marquées d'un repère ?relais=<étiquette>, avec l'étiquette et le nombre
// d'adresses de X-Forwarded-For, jamais les adresses elles-mêmes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { startApp } from '../start-app-for-tests.js';
import { MAX_LOGGED_LINES } from './log-proxy-hops.js';

// Démarre l'API avec le diagnostic allumé ou non, et remplace console.info
// pour lire ce qui est noté. TRUST_PROXY_HOPS=1 évite l'avertissement
// d'express-rate-limit, sans rapport avec ces tests. Reçoit le contexte du
// test et logProxyHops ('true' ou 'false'). Renvoie { ask, lines } : ask(query,
// forwardedFor) demande /api/health avec la fin d'adresse et l'en-tête
// donnés ; lines() renvoie les lignes notées.
async function startDiagnosedApi(t, logProxyHops) {
  const infos = t.mock.method(console, 'info', () => {});
  const baseUrl = await startApp(
    t,
    createApp({ env: { LOG_PROXY_HOPS: logProxyHops, TRUST_PROXY_HOPS: '1' } }),
  );
  const ask = async (query, forwardedFor) => {
    const headers = forwardedFor === undefined ? {} : { 'X-Forwarded-For': forwardedFor };
    const response = await fetch(`${baseUrl}/api/health${query}`, { headers });
    await response.arrayBuffer();
    assert.equal(response.status, 200);
  };
  const lines = () => infos.mock.calls.map((call) => call.arguments.join(' '));
  return { ask, lines };
}

test('diagnostic coupé par défaut : rien n\'est noté, même avec un repère', async (t) => {
  const { ask, lines } = await startDiagnosedApi(t, 'false');

  await ask('?relais=site', '203.0.113.7, 10.0.0.5');

  assert.deepEqual(lines(), []);
});

test('diagnostic allumé : une demande sans repère n\'est pas notée', async (t) => {
  const { ask, lines } = await startDiagnosedApi(t, 'true');

  // Le contrôle de santé de Render et les vrais visiteurs n'ont pas de repère.
  await ask('', '203.0.113.7, 10.0.0.5');
  await ask('?autre=site', '203.0.113.7');

  assert.deepEqual(lines(), []);
});

test('diagnostic allumé : chaque demande marquée note son étiquette et son nombre d\'adresses', async (t) => {
  const { ask, lines } = await startDiagnosedApi(t, 'true');

  await ask('?relais=site', '203.0.113.7, 10.0.0.5');
  await ask('?relais=direct', '203.0.113.7');
  await ask('?relais=direct', '203.0.113.7');
  await ask('?relais=vide');

  assert.deepEqual(lines(), [
    '[relais] site : X-Forwarded-For contient 2 adresse(s)',
    '[relais] direct : X-Forwarded-For contient 1 adresse(s)',
    '[relais] direct : X-Forwarded-For contient 1 adresse(s)',
    '[relais] vide : X-Forwarded-For contient 0 adresse(s)',
  ]);
});

test('diagnostic allumé : une étiquette invalide est ignorée', async (t) => {
  const { ask, lines } = await startDiagnosedApi(t, 'true');

  // Majuscule, chiffre, signe, vide, trop longue (13 lettres), en double.
  for (const query of ['?relais=Site', '?relais=site1', '?relais=s%20ite', '?relais=',
    '?relais=abcdefghijklm', '?relais=site&relais=direct']) {
    await ask(query, '203.0.113.7');
  }
  // 12 lettres : la plus longue acceptée.
  await ask('?relais=abcdefghijkl', '203.0.113.7');

  assert.deepEqual(lines(), ['[relais] abcdefghijkl : X-Forwarded-For contient 1 adresse(s)']);
});

test('diagnostic allumé : aucune adresse n\'est notée, et les lignes sont plafonnées', async (t) => {
  const { ask, lines } = await startDiagnosedApi(t, 'true');

  for (let n = 0; n < MAX_LOGGED_LINES + 5; n += 1) {
    await ask('?relais=site', `198.51.100.${n}, 203.0.113.7, 2001:db8::1`);
  }

  assert.equal(MAX_LOGGED_LINES, 20);
  assert.equal(lines().length, MAX_LOGGED_LINES);
  for (const line of lines()) {
    // Ni IPv4, ni IPv6 (deux-points), ni morceau d'adresse.
    assert.doesNotMatch(line, /\d+\.\d+|::|db8/);
  }
});
