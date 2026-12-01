// Rôle : la refonte Atlas aux quatre tailles d'ordinateur courantes
// (ELS-107) : 1024 × 768, 1280 × 800, 1440 × 900 et 1920 × 1080. Pour
// chacune : la page ne défile pas de côté, la carte et la colonne se
// voient en entier, toutes les puces de thèmes se voient (depuis ELS-107,
// elles passent à la ligne au lieu de défiler), le bouton de la couverture
// n'est pas coupé, le mini-lecteur reste visible hors de la vue Écoute, et
// chaque zone cliquable fait au moins 44 × 44 px.
// Une capture par taille est jointe au rapport.
import { test, expect, waitForBoard } from '../support/fixtures.js';
import { expectFullyInViewport, expectNoHorizontalScroll } from '../support/accessibilite.js';

const SIZES = [
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

for (const viewport of SIZES) {
  const size = `${viewport.width}x${viewport.height}`;

  test.describe(`en ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, isMobile: false, hasTouch: false });

    test('rien ne déborde : carte, colonne, puces de thèmes et mini-lecteur visibles en entier', async ({ page }, testInfo) => {
      const column = page.getByRole('region', { name: 'Passeport' });
      const map = page.getByRole('region', { name: 'Carte des lieux' });
      // Ce test ne lit aucun titre (voir carte-atlas.test.js).
      await page.route('**/api/stations/*/now-playing', (route) => route.abort());

      // Les radios de Lisbonne : lues à l'ouverture si elle est la ville
      // suggérée, sinon au survol. Attente créée avant les deux.
      const lisbonBoard = waitForBoard(page, 'Lisbonne');

      await test.step('la couverture : carte et colonne côte à côte, rien de coupé', async () => {
        await page.goto('/');
        const listenButton = column.getByRole('button', { name: /^Écouter .+, \d{1,2} h \d{2}$/ });
        await expect(listenButton).toBeVisible();
        await expectNoHorizontalScroll(page);
        await expectFullyInViewport(column, 'colonne');
        await expectFullyInViewport(listenButton, 'bouton « Écouter »');
        await expectFullyInViewport(page.locator('.places-map__frame'), 'carte');
        // La carte reste lisible : au moins 500 px de large et 200 de haut.
        const frame = await page.locator('.places-map__frame').boundingBox();
        expect(frame.width).toBeGreaterThanOrEqual(500);
        expect(frame.height).toBeGreaterThanOrEqual(200);
        // Chaque puce de thème se voit en entier, sans défilement, quel que
        // soit leur nombre (« Tout » et au moins un thème).
        const chips = map.getByRole('group', { name: 'Thèmes' }).getByRole('button');
        await expect(chips.nth(1)).toBeVisible();
        for (const chip of await chips.all()) await expectFullyInViewport(chip, `puce « ${await chip.textContent()} »`);
        const capture = testInfo.outputPath(`els-107-couverture-${size}.png`);
        await page.screenshot({ path: capture });
        await testInfo.attach(`couverture ${size}`, { path: capture, contentType: 'image/png' });
      });

      await test.step('une ville jouée, puis la vue Connexion : le mini-lecteur est visible en entier', async () => {
        const lisbon = page.getByRole('button', { name: 'Lisbonne, Portugal, 2 radios' });
        await lisbon.hover();
        await lisbonBoard;
        await lisbon.click();
        await expect(column.getByRole('region', { name: 'En écoute' }).getByText('En direct', { exact: true })).toBeVisible();
        await expectNoHorizontalScroll(page);
        await expectFullyInViewport(column.getByRole('button', { name: 'Tamponner ce moment' }), 'Tamponner ce moment');

        // Un visiteur : le bouton rond mène à la vue Connexion, hors de
        // l'Écoute, où le mini-lecteur prend le relais.
        await column.getByRole('link', { name: 'Me connecter' }).click();
        await expect(page).toHaveURL(/\/connexion$/);
        const mini = column.getByRole('region', { name: 'Mini-lecteur' });
        await expectFullyInViewport(mini, 'mini-lecteur');
        await expectNoHorizontalScroll(page);
        // La page elle-même ne défile pas : seule la colonne défile dedans.
        const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
        expect(overflow).toBeLessThanOrEqual(0);
        // Zones cliquables d'au moins 44 × 44 px (règle de la refonte),
        // sauf les points de la carte (24 px, exception « équivalent » de
        // WCAG 2.5.8, ELS-98) et la case du consentement (son libellé est
        // cliquable). Un champ compte avec sa pilule ou son cadre.
        const small = await page.evaluate(() =>
          [...document.querySelectorAll('.atlas a[href], .atlas button, .atlas input')]
            .filter((element) => element.getClientRects().length > 0)
            .filter((element) => !element.matches('.map-point__button, input[type="checkbox"]'))
            .map((element) => {
              const box = (element.closest('.atlas-search__field') ?? element).getBoundingClientRect();
              const name = (element.getAttribute('aria-label') || element.textContent).trim();
              return { name, width: Math.round(box.width), height: Math.round(box.height) };
            })
            .filter(({ width, height }) => width < 44 || height < 44),
        );
        expect(small, 'zones cliquables de moins de 44 px').toEqual([]);
        const capture = testInfo.outputPath(`els-107-mini-lecteur-${size}.png`);
        await page.screenshot({ path: capture });
        await testInfo.attach(`mini-lecteur ${size}`, { path: capture, contentType: 'image/png' });
      });
    });
  });
}

// Moins d'animations, si l'appareil le demande (RGAA 13.8, réglage du
// système « réduire les animations ») : la couverture apparaît sans fondu,
// et les villes de la carte grossissent sans transition au survol.
test.describe('en 1280 × 800, avec « réduire les animations »', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false, reducedMotion: 'reduce' });

  test('ni fondu de la couverture, ni transition des villes', async ({ page }) => {
    await page.route('**/api/stations/*/now-playing', (route) => route.abort());
    await page.goto('/');
    const cover = page.locator('.closed-passport');
    await expect(cover).toBeVisible();
    expect(await cover.evaluate((element) => getComputedStyle(element).animationName)).toBe('none');
    const city = page.getByRole('list', { name: 'Villes en direct sur la carte' }).getByRole('button').first();
    const transition = await city.evaluate((element) => getComputedStyle(element, '::before').transitionDuration);
    expect(transition).toBe('0s');
  });
});
