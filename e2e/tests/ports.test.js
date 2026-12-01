// Tests du réglage des ports des tests de bout en bout (ELS-117,
// support/environment.js). Deux agents qui lancent le bout en bout en même
// temps, chacun dans son dossier, doivent pouvoir choisir des ports
// différents. Ces tests n'ouvrent aucun navigateur et n'ont pas besoin de la
// base : ils importent test de Playwright directement, sans les fixtures qui
// sautent les tests sans base.
import { expect, test } from '@playwright/test';
import { readPort } from '../support/environment.js';

test('sans variable, le port par défaut est gardé', () => {
  expect(readPort('E2E_API_PORT', 3100, {})).toBe(3100);
  // Une variable vide compte comme absente (ligne « E2E_API_PORT= » d'un .env).
  expect(readPort('E2E_API_PORT', 3100, { E2E_API_PORT: '' })).toBe(3100);
});

test('la variable d’environnement choisit le port', () => {
  expect(readPort('E2E_WEB_PORT', 4173, { E2E_WEB_PORT: '4273' })).toBe(4273);
});

test('un port impossible est refusé avec un message qui nomme la variable', () => {
  for (const value of ['abc', '0', '65536', '31.5', '-1', '3100abc']) {
    expect(() => readPort('E2E_API_PORT', 3100, { E2E_API_PORT: value })).toThrow(/E2E_API_PORT/);
  }
});
