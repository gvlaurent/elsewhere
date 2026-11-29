// Rôle : configure ESLint pour les tests de bout en bout, avec les règles
// recommandées de JavaScript. Deux jeux de variables globales : celles de
// Node.js (le test tourne dans Node) et celles du navigateur (window,
// document…), parce que certaines fonctions des tests sont envoyées et
// exécutées dans la page (page.evaluate, page.addInitScript).
import js from '@eslint/js';
import globals from 'globals';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  // Fichiers produits par Playwright : rapports et traces.
  globalIgnores(['playwright-report/', 'test-results/']),
  {
    files: ['**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },
]);
