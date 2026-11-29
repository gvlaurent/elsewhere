// Rôle : la carte des lieux sur ordinateur avec la vraie liste des lieux de
// départ (ELS-70, ADR-0019) : six lieux choisis et la capitale de chaque
// pays, environ 200 lieux. La base de test n'en a que trois : on remplace
// ici la seule réponse de GET /api/places par cette liste (positions
// réelles, tirées de api/src/config/starting-places.js), le reste de
// l'application tournant pour de vrai.
// Preuve attendue, en 1280 × 800 et en 1440 × 900 :
// - aucun point ne chevauche un autre ;
// - la page ne défile pas ;
// - le menu « Lieu » liste tous les lieux, triés par pays ;
// - choisir un lieu dans le menu montre son animation sur la carte.
// Les captures d'écran sont jointes au rapport (docs/images/els-70-*).
import { test, expect, passEntryScreen } from '../support/fixtures.js';
import { STARTING_PLACES } from '../../api/src/config/starting-places.js';

// Les lieux tels que les renverrait l'API après l'importation : chacun avec
// un identifiant et quelques radios, triés par pays en français puis par
// nom (comme le service des lieux).
const FRENCH_ORDER = new Intl.Collator('fr');
const ALL_PLACES = STARTING_PLACES.map((place, index) => ({
  id: 1000 + index,
  name: place.name,
  countryCode: place.countryCode,
  countryName: place.countryName,
  timezone: place.timezone,
  latitude: place.latitude,
  longitude: place.longitude,
  stationCount: 3,
})).sort((a, b) => FRENCH_ORDER.compare(a.countryName, b.countryName) || FRENCH_ORDER.compare(a.name, b.name));

for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
  test.describe(`carte dense en ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, isMobile: false, hasTouch: false });

    test('environ 200 lieux : aucun point ne se chevauche, le menu les liste tous, l’animation suit le choix', async ({ page }, testInfo) => {
      // La liste des lieux est simulée, et le tableau du direct de ces lieux
      // aussi (la base de test ne les a pas) : une radio sans titre, jamais
      // de faux titre. Le reste passe par l'API de test.
      await page.route('**/api/places', (route) => route.fulfill({ json: { places: ALL_PLACES } }));
      await page.route(/\/api\/places\/\d+\/stations$/, (route) => {
        const id = Number(new URL(route.request().url()).pathname.split('/')[3]);
        const { name, countryCode, countryName, timezone } = ALL_PLACES.find((candidate) => candidate.id === id);
        const place = { id, name, countryCode, countryName, timezone };
        const station = { id: 1, name: 'Radio de test', streamUrl: 'https://flux.e2e.invalid/test', homepageUrl: null, title: null };
        return route.fulfill({ json: { place, stations: [station] } });
      });
      await page.goto('/');
      await passEntryScreen(page);

      const dots = page.getByRole('list', { name: 'Lieux sur la carte' }).getByRole('button');
      await expect(dots.first()).toBeVisible();
      // Plusieurs lieux peuvent partager une case : moins de points que de lieux.
      const dotCount = await dots.count();
      expect(dotCount).toBeGreaterThan(150);
      expect(dotCount).toBeLessThanOrEqual(ALL_PLACES.length);

      // Aucun chevauchement : chaque point occupe sa propre case. Toutes
      // les boîtes sont lues en une fois dans la page (plus rapide que 200
      // allers-retours).
      const boxes = await page.evaluate(() =>
        [...document.querySelectorAll('.map-dot__button')].map((button) => {
          const { left, top, right, bottom } = button.getBoundingClientRect();
          return { left, top, right, bottom };
        }),
      );
      const overlaps = [];
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i];
          const b = boxes[j];
          // Un demi-pixel de tolérance : deux cases voisines se touchent.
          const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (width > 0.5 && height > 0.5) overlaps.push([i, j]);
        }
      }
      expect(overlaps).toEqual([]);

      // La page tient dans l'écran, sans défiler.
      const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      expect(overflow).toBeLessThanOrEqual(0);

      // Le menu liste tous les lieux, le pays d'abord, dans l'ordre de l'API.
      const placeMenu = page.getByRole('combobox', { name: 'Lieu' });
      const options = await placeMenu.locator('option').allTextContents();
      expect(options).toHaveLength(ALL_PLACES.length + 1);
      expect(options.slice(1, 3)).toEqual(ALL_PLACES.slice(0, 2).map((place) => `${place.countryName} — ${place.name}`));

      // Choisir Abuja dans le menu : son animation apparaît sur la carte.
      await placeMenu.selectOption({ label: 'Nigeria — Abuja' });
      await expect(page.locator('.map-dot--selected .map-dot__signal')).toBeVisible();
      await expect(page.locator('.map-dot--selected .map-dot__button')).toHaveAttribute('aria-label', /Abuja, Nigeria/);
      await expect(page.getByRole('combobox', { name: 'Radio' })).toHaveValue('1');

      // Survol d'un point d'Europe (Paris) : sa bulle et son animation.
      await page.getByRole('button', { name: /^Choisir Paris, France/ }).hover();
      await expect(page.getByRole('tooltip')).toContainText('Paris, France');

      const capture = testInfo.outputPath(`els-70-carte-${viewport.width}x${viewport.height}.png`);
      await page.screenshot({ path: capture });
      await testInfo.attach('capture', { path: capture, contentType: 'image/png' });
    });
  });
}
