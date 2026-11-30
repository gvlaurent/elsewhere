// Rôle : vérifie le texte du rapport affiché par npm run stations:import,
// à partir d'un rapport simulé (sans base ni réseau), et la lecture de ses
// options (ELS-89).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTitlesReader,
  formatImportReport,
  formatTitlesReport,
  parseImportOptions,
} from './import-stations.js';

const report = {
  places: [
    {
      name: 'Lagos', countryCode: 'NG', kept: 12, inserted: 10, updated: 1, unchanged: 1,
      discarded: { offline: 3, notHttps: 20, duplicate: 2 },
    },
    {
      name: 'Accra', countryCode: 'GH', kept: 0, inserted: 0, updated: 0, unchanged: 0,
      discarded: { offline: 0, notHttps: 0, duplicate: 0 },
    },
  ],
  countries: [
    { countryCode: 'NG', received: 140, unknownPlace: 100, invalid: 3 },
    { countryCode: 'GH', received: 0, unknownPlace: 0, invalid: 0 },
  ],
  themes: [
    { slug: 'highlife', name: 'Highlife', stations: 7 },
    { slug: 'fado', name: 'Fado', stations: 0 },
  ],
};

test('le rapport donne, lieu par lieu, les stations gardées et écartées raison par raison', () => {
  const text = formatImportReport(report);

  assert.match(text, /Lagos \(NG\) : 12 gardées \(10 nouvelles, 1 mises à jour, 1 inchangées\), 25 écartées/);
  assert.match(text, /hors ligne : 3/);
  assert.match(text, /pas en HTTPS : 20/);
  assert.match(text, /doublon : 2/);
  assert.match(text, /Accra \(GH\) : 0 gardées/);
});

test('le rapport donne, pays par pays, les stations sans lieu connu ou invalides', () => {
  const text = formatImportReport(report);

  assert.match(text, /NG : 140 reçues de Radio Browser, 100 lieu inconnu, 3 invalides/);
});

test('le rapport se termine par les totaux', () => {
  const text = formatImportReport(report);

  // 12 gardées ; écartées : 25 (Lagos) + 100 lieu inconnu + 3 invalides.
  assert.match(text, /Total : 12 stations gardées, 128 écartées/);
});

test('le rapport donne le nombre de stations gardées par thème, thèmes vides compris', () => {
  const text = formatImportReport(report);

  assert.match(text, /Stations par thème :\n- Highlife : 7\n- Fado : 0/);
});

test('le rapport commence par le bilan : pays demandés, lieux avec au moins une station, stations gardées (ELS-70)', () => {
  const text = formatImportReport(report);

  // 2 pays demandés ; Lagos a 12 stations, Accra aucune ; 12 gardées en tout.
  assert.match(
    text,
    /^Bilan : 2 pays demandés à Radio Browser, 1 lieux sur 2 avec au moins une station, 12 stations gardées\.\n/,
  );
});

test('le rapport liste à part les lieux restés sans station, qui ne s\'affichent pas', () => {
  const text = formatImportReport(report);

  assert.match(text, /Lieux sans station \(1\), absents de l'écran des lieux : Accra \(GH\)/);
});

// --- Test des titres (ELS-89, ADR-0022) ---

const summary = {
  total: { stations: 2600, givesTitles: 820, untested: 0 },
  startingPlaces: [
    { name: 'Dakar', countryCode: 'SN', stations: 9, givesTitles: 4, untested: 0 },
    { name: 'Lagos', countryCode: 'NG', stations: 12, givesTitles: 5, untested: 1 },
  ],
};

test('le rapport des titres dit combien de stations ont été testées et combien donnent leurs titres', () => {
  const text = formatTitlesReport({ check: { tested: 2600, givesTitles: 820 }, summary });

  assert.match(text, /^Test des titres : 2600 stations testées pendant cette exécution, dont 820 donnent leurs titres\./);
  assert.match(text, /En tout : 820 stations sur 2600 donnent leurs titres \(0 pas encore testées\)\./);
  assert.match(text, /Six lieux de départ :\n- Dakar \(SN\) : 4 sur 9\n- Lagos \(NG\) : 5 sur 12 \(1 pas encore testées\)/);
});

test('le rapport des titres dit quand le test a été sauté', () => {
  const text = formatTitlesReport({ check: null, summary });

  assert.match(text, /^Test des titres sauté \(--sans-test-des-titres\)\./);
  assert.match(text, /En tout : 820 stations sur 2600 donnent leurs titres/);
});

test('sans option, la commande importe puis teste les titres', () => {
  assert.deepEqual(parseImportOptions([]), { runImport: true, runTitlesCheck: true });
});

test('--sans-test-des-titres importe sans tester ; --titres-seulement teste sans importer', () => {
  assert.deepEqual(parseImportOptions(['--sans-test-des-titres']), { runImport: true, runTitlesCheck: false });
  assert.deepEqual(parseImportOptions(['--titres-seulement']), { runImport: false, runTitlesCheck: true });
});

test('une option inconnue, ou les deux options ensemble, sont refusées', () => {
  assert.throws(() => parseImportOptions(['--vite']), /Option inconnue : --vite/);
  assert.throws(
    () => parseImportOptions(['--sans-test-des-titres', '--titres-seulement']),
    /ne vont pas ensemble/,
  );
});

test('le test des titres lit chaque flux 5 secondes et 64 Ko au plus, passés explicitement au lecteur ICY', () => {
  const received = [];
  const readStreamTitle = async () => null;
  const createClient = (options) => {
    received.push(options);
    return { readStreamTitle };
  };

  assert.equal(createTitlesReader(createClient), readStreamTitle);
  assert.deepEqual(received, [{ timeoutMs: 5_000, maxBytes: 64 * 1024 }]);
});
