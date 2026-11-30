// Rôle : vérifie la lecture des réglages des relais (ELS-93, ADR-0025) :
// nombre de relais à croire (TRUST_PROXY_HOPS) et diagnostic
// (LOG_PROXY_HOPS). Valeur par défaut sûre, valeur invalide refusée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readProxyConfig, MAX_TRUST_PROXY_HOPS } from './proxy.js';

test('sans variable : aucun relais cru et diagnostic coupé', () => {
  assert.deepEqual(readProxyConfig({}), { trustProxyHops: 0, logProxyHops: false });
});

test('une variable vide vaut comme absente', () => {
  assert.deepEqual(readProxyConfig({ TRUST_PROXY_HOPS: '', LOG_PROXY_HOPS: '' }), {
    trustProxyHops: 0,
    logProxyHops: false,
  });
});

test('TRUST_PROXY_HOPS : un nombre de relais entre 0 et le plafond est lu en nombre', () => {
  assert.equal(readProxyConfig({ TRUST_PROXY_HOPS: '0' }).trustProxyHops, 0);
  assert.equal(readProxyConfig({ TRUST_PROXY_HOPS: '2' }).trustProxyHops, 2);
  assert.equal(
    readProxyConfig({ TRUST_PROXY_HOPS: String(MAX_TRUST_PROXY_HOPS) }).trustProxyHops,
    MAX_TRUST_PROXY_HOPS,
  );
});

test('TRUST_PROXY_HOPS invalide : refusé avec un message qui nomme la variable', () => {
  // « true » est refusé exprès : c'est le réglage qui croit le client.
  for (const value of ['true', 'abc', '-1', '1.5', ' 1', '1e1', '0x1', String(MAX_TRUST_PROXY_HOPS + 1)]) {
    assert.throws(() => readProxyConfig({ TRUST_PROXY_HOPS: value }), /TRUST_PROXY_HOPS/, `valeur ${value}`);
  }
});

test('LOG_PROXY_HOPS : « true » allume le diagnostic, « false » le coupe', () => {
  assert.equal(readProxyConfig({ LOG_PROXY_HOPS: 'true' }).logProxyHops, true);
  assert.equal(readProxyConfig({ LOG_PROXY_HOPS: 'false' }).logProxyHops, false);
});

test('LOG_PROXY_HOPS invalide : refusé avec un message qui nomme la variable', () => {
  for (const value of ['oui', '1', 'TRUE', 'yes']) {
    assert.throws(() => readProxyConfig({ LOG_PROXY_HOPS: value }), /LOG_PROXY_HOPS/, `valeur ${value}`);
  }
});
