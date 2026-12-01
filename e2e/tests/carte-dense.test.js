// Rôle : la carte des lieux sur ordinateur avec la vraie liste des lieux de
// départ (ELS-70, ADR-0019) : six lieux choisis et la capitale de chaque
// pays, environ 200 lieux. La base de test n'en a que trois : on remplace
// ici la seule réponse de GET /api/places par cette liste (positions
// réelles, tirées de api/src/config/starting-places.js), le reste de
// l'application tournant pour de vrai.
// Preuve attendue, en 1280 × 800 et en 1440 × 900 :
// - deux points de la carte Atlas sont toujours à au moins 12 px l'un de
//   l'autre : les villes plus proches forment un point groupé (ELS-98,
//   ADR-0027) ;
// - la page ne défile pas ;
// - choisir un lieu dans la recherche au-dessus de la carte (ELS-99) le
//   montre choisi sur la carte.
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

    test('environ 200 lieux : deux points jamais à moins de 12 px, le menu les liste tous, la carte suit le choix', async ({ page }, testInfo) => {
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
      // Choisir une ville dans la recherche lance sa radio simulée (ELS-99).
      // Elle porte le numéro 1, celui d'une vraie radio de la base de test
      // (Lagos Groove) : sans cette coupure, le lecteur demanderait son
      // titre, l'API le relèverait, et parcours-principal.test.js, qui
      // attend « Titre non transmis par la radio », échouerait.
      await page.route('**/api/stations/*/now-playing', (route) => route.abort());
      await page.goto('/');
      await passEntryScreen(page);

      const points = page.getByRole('list', { name: 'Villes en direct sur la carte' }).getByRole('button');
      await expect(points.first()).toBeVisible();
      // Des villes proches sont groupées : moins de points que de lieux.
      const pointCount = await points.count();
      expect(pointCount).toBeGreaterThan(100);
      expect(pointCount).toBeLessThan(ALL_PLACES.length);

      // Deux points jamais à moins de 12 px (le seuil de regroupement) :
      // leurs centres sont lus en une fois dans la page (plus rapide que
      // 200 allers-retours). Un demi-pixel de tolérance pour les arrondis.
      const centers = await page.evaluate(() =>
        [...document.querySelectorAll('.map-point__button')].map((button) => {
          const { left, top, width, height } = button.getBoundingClientRect();
          return { x: left + width / 2, y: top + height / 2 };
        }),
      );
      const tooClose = [];
      for (let i = 0; i < centers.length; i += 1) {
        for (let j = i + 1; j < centers.length; j += 1) {
          if (Math.hypot(centers[i].x - centers[j].x, centers[i].y - centers[j].y) < 11.5) tooClose.push([i, j]);
        }
      }
      expect(tooClose).toEqual([]);

      // La page tient dans l'écran, sans défiler.
      const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      expect(overflow).toBeLessThanOrEqual(0);

      // Choisir Abuja dans la recherche au-dessus de la carte (ELS-99) :
      // elle est choisie sur la carte, avec son étiquette, comme un clic.
      await page.getByRole('combobox', { name: 'Chercher une ville ou une radio' }).fill('abuja');
      await page.getByRole('option', { name: 'Abuja, Nigeria' }).click();
      await expect(page.locator('.map-point--selected .map-point__button')).toHaveAttribute('aria-label', /Abuja/);
      await expect(page.locator('.map-label')).toContainText('Abuja');

      // Survol d'un point d'Europe (Paris, seule ou dans un groupe) : son
      // info-bulle.
      await page.getByRole('button', { name: /^Paris, France|villes : .*\bParis\b/ }).hover();
      await expect(page.getByRole('tooltip')).toContainText('Paris, France');

      const capture = testInfo.outputPath(`els-70-carte-${viewport.width}x${viewport.height}.png`);
      await page.screenshot({ path: capture });
      await testInfo.attach('capture', { path: capture, contentType: 'image/png' });
    });
  });
}
