// Rôle : la planche de tous les drapeaux en pixels (ELS-85, ADR-0020),
// pour qu'un relecteur repère d'un coup d'œil un drapeau raté. Le test
// affiche chaque drapeau servi par l'interface construite, à son adresse
// /flags/<code>.svg, vérifie qu'il se charge, puis capture la page.
// Preuve attendue : les 249 drapeaux de web/src/components/flag-codes.js
// se chargent (aucun fichier manquant ou illisible).
// Refaire la planche du dépôt : lancer ce test (npm test --
// tests/planche-drapeaux.test.js dans e2e/), puis recopier la capture
// jointe au rapport (test-results/…/els-85-planche-drapeaux.png) dans
// docs/images/.
import { test, expect } from '../support/fixtures.js';
import { FLAG_CODES, HANDMADE_FLAG_CODES } from '../../web/src/components/flag-codes.js';

test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

// La page de la planche. Reçoit l'adresse de l'interface ; renvoie le HTML :
// une grille de vignettes, chaque drapeau affiché trois fois plus grand
// (54 × 36), avec son code, et « ✎ » pour un drapeau fait à la main.
// Les codes viennent de la liste produite par le script, jamais de
// l'extérieur : aucun texte n'est à échapper.
function sheetHtml(baseURL) {
  const cells = FLAG_CODES.map((code) => {
    const mark = HANDMADE_FLAG_CODES.includes(code) ? ' ✎' : '';
    return `<figure><img src="${baseURL}/flags/${code}.svg" alt="" width="54" height="36"><figcaption>${code}${mark}</figcaption></figure>`;
  }).join('');
  return (
    '<!doctype html><html lang="fr"><meta charset="utf-8"><title>Planche des drapeaux</title>' +
    '<style>body{font:12px system-ui;background:#f7f4ec;margin:16px}h1{font-size:16px;margin:0 0 4px}' +
    'p{margin:0 0 12px}div{display:grid;grid-template-columns:repeat(18,1fr);gap:8px 6px}' +
    'figure{margin:0;text-align:center}img{image-rendering:pixelated;box-shadow:0 0 0 1px #0002;display:block;margin:auto}' +
    'figcaption{margin-top:2px}</style>' +
    `<h1>Elsewhere · ELS-85 · ${FLAG_CODES.length} drapeaux en pixels (18 × 12, affichés ×3)</h1>` +
    '<p>Tirés de flag-icons 7.6.0 (MIT) par web/scripts/build-pixel-flags.js ; ✎ = dessiné à la main (ADR-0015).</p>' +
    `<div>${cells}</div></html>`
  );
}

test('chaque drapeau de la liste se charge depuis /flags/, et la planche est jointe au rapport', async ({ page, baseURL }, testInfo) => {
  // La page est ouverte sur l'adresse de l'interface, puis remplacée par la
  // planche : les drapeaux viennent du même site, comme dans l'application.
  await page.goto('/flags/LICENSE');
  await page.setContent(sheetHtml(baseURL));

  const images = page.locator('img');
  await expect(images).toHaveCount(FLAG_CODES.length);
  // Toutes les images chargées et lisibles : une seule lecture dans la page.
  await expect
    .poll(() => page.evaluate(() => [...document.images].filter((image) => !image.complete || image.naturalWidth === 0).length))
    .toBe(0);

  const capture = testInfo.outputPath('els-85-planche-drapeaux.png');
  await page.screenshot({ path: capture, fullPage: true });
  await testInfo.attach('planche', { path: capture, contentType: 'image/png' });
});
