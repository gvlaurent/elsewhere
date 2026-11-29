// Rôle : configure Playwright, l'outil des tests de bout en bout d'Elsewhere
// (ELS-28, ADR-0013). Playwright démarre l'API (sur un schéma jetable) et
// l'interface construite, puis pilote un vrai navigateur Chromium, en écran
// de téléphone, comme le ferait un auditeur.
//
// Lancement : npm test dans e2e/ (voir docs/plan-de-tests.md).
import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// En local, l'adresse de la base est dans api/.env, comme pour l'API. En
// CI, elle arrive par le secret DATABASE_URL. Sécurité : ce fichier n'est
// jamais affiché, seulement chargé dans les variables du processus.
const API_ENV_FILE = new URL('../api/.env', import.meta.url);
if (existsSync(API_ENV_FILE)) process.loadEnvFile(API_ENV_FILE);

// Sans base, l'API ne peut pas démarrer : on ne lance aucun serveur, et
// chaque fichier de test se saute lui-même avec un message (voir
// support/fixtures.js), au lieu d'échouer.
export const hasDatabase = Boolean(process.env.DATABASE_URL);

// Ports réservés aux tests, différents de ceux du développement (3000 et
// 5173) : on peut lancer les tests pendant que l'application tourne.
const API_PORT = 3100;
const WEB_PORT = 4173;

export default defineConfig({
  testDir: './tests',
  // Nommage du projet (CONTRIBUTING.md) : un test se termine par .test.js.
  testMatch: '**/*.test.js',
  // Un seul navigateur à la fois : tous les tests partagent la même API et
  // la même base jetable ; en série, un échec se lit sans ambiguïté.
  workers: 1,
  // En CI, un test qui échoue est rejoué une fois : une lenteur passagère
  // du réseau vers Supabase ne doit pas bloquer le déploiement à tort.
  retries: process.env.CI ? 1 : 0,
  // Un test.only oublié ferait sauter tous les autres : refusé en CI.
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // Le rapport HTML est la preuve du ticket : la CI le publie en artefact.
  // « list » écrit aussi chaque test dans le terminal.
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    browserName: 'chromium',
    // Écran de téléphone (390 px, comme les maquettes ELS-7), au toucher.
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
    // En cas d'échec seulement : capture d'écran et trace (chaque étape,
    // l'écran et les requêtes), joints au rapport pour comprendre la panne.
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: hasDatabase
    ? [
        {
          // L'API, sur un schéma jetable (servers/start-api.js).
          command: 'node --env-file-if-exists=.env ../e2e/servers/start-api.js',
          cwd: '../api',
          url: `http://localhost:${API_PORT}/api/health`,
          env: { E2E_API_PORT: String(API_PORT) },
          // Les migrations sur Supabase prennent quelques secondes.
          timeout: 120_000,
          reuseExistingServer: false,
          // SIGTERM laisse au lanceur le temps d'effacer le schéma jetable.
          gracefulShutdown: { signal: 'SIGTERM', timeout: 15_000 },
          stdout: 'pipe',
        },
        {
          // L'interface construite par Vite (dist/), servie comme chez
          // Render, avec /api relayé vers l'API de test.
          command: `npm run build && npx vite preview --port ${WEB_PORT} --strictPort`,
          cwd: '../web',
          url: `http://localhost:${WEB_PORT}`,
          env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
          timeout: 120_000,
          reuseExistingServer: false,
        },
      ]
    : undefined,
});
