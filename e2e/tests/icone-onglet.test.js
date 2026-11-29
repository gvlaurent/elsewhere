// Rôle : vérifier l'icône de l'onglet du navigateur (ELS-84). Elle était
// l'éclair violet de Vite, laissé par le modèle de départ ; c'est
// désormais le logo en onde d'Elsewhere, fabriqué par
// web/scripts/build-pixel-art.js et servi tel quel depuis web/public/.
// Preuve attendue : la page déclare /favicon.svg, l'adresse répond une
// image SVG, et c'est bien le dessin d'Elsewhere (27 × 27 pixels, bleu
// nuit), pas celui de Vite.
import { test, expect } from '../support/fixtures.js';

test('l’onglet montre le logo d’Elsewhere, pas celui de Vite', async ({ page, request }) => {
  await page.goto('/');

  // La page déclare l'icône, au format SVG.
  const icon = page.locator('link[rel="icon"]');
  await expect(icon).toHaveAttribute('href', '/favicon.svg');
  await expect(icon).toHaveAttribute('type', 'image/svg+xml');

  // L'adresse répond l'image, et c'est le dessin d'Elsewhere : sa grille
  // de 27 × 27 pixels et son bleu nuit, sans le violet de Vite (#863bff).
  const response = await request.get('/favicon.svg');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('image/svg+xml');
  const svg = await response.text();
  expect(svg).toContain('viewBox="0 0 27 27"');
  expect(svg).toContain('#0f2747');
  expect(svg).not.toContain('#863bff');
});
