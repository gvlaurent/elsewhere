// Rôle : les drapeaux en pixels devant les lieux (ELS-85, ADR-0020), avec
// la vraie liste des lieux de départ (environ 200 lieux, ELS-70). La base de
// test n'en a que trois : on remplace ici la seule réponse de
// GET /api/places par cette liste, comme carte-dense.test.js, le reste de
// l'application tournant pour de vrai.
// Preuve attendue :
// - sur téléphone (390 × 844), chaque lieu de la liste montre le drapeau
//   de son pays, chargé depuis /flags/<code>.svg, et jamais l'antenne ;
// - le navigateur ne demande que les drapeaux proches de l'écran, pas les
//   200 d'un coup ;
// - sur ordinateur (1280 × 800), le drapeau du lieu choisi est devant le
//   menu « Lieu », et la bulle d'un point montre le drapeau de son lieu ;
// - un code sans drapeau garde l'antenne, sans image cassée.
// Les captures d'écran sont jointes au rapport (docs/images/els-85-*).
import { test, expect, passEntryScreen } from '../support/fixtures.js';
import { STARTING_PLACES } from '../../api/src/config/starting-places.js';

// Les lieux tels que les renverrait l'API après l'importation, triés par
// pays en français puis par nom (comme le service des lieux).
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

// Remplace la liste des lieux, et le tableau du direct de chacun (une radio
// sans titre : jamais de faux titre). Reçoit la page et, au besoin, une
// autre liste de lieux ; ne renvoie rien.
async function stubPlaces(page, places = ALL_PLACES) {
  await page.route('**/api/places', (route) => route.fulfill({ json: { places } }));
  await page.route(/\/api\/places\/\d+\/stations$/, (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/')[3]);
    const { name, countryCode, countryName, timezone } = places.find((candidate) => candidate.id === id);
    const place = { id, name, countryCode, countryName, timezone };
    const station = { id: 1, name: 'Radio de test', streamUrl: 'https://flux.e2e.invalid/test', homepageUrl: null, title: null };
    return route.fulfill({ json: { place, stations: [station] } });
  });
}

// Note l'adresse de chaque drapeau demandé par le navigateur. Reçoit la
// page ; renvoie la liste, remplie au fil des requêtes.
function recordFlagRequests(page) {
  const requested = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/flags/')) requested.push(pathname);
  });
  return requested;
}

// Vérifie qu'une image est bien chargée : un fichier absent ou bloqué la
// laisserait à 0 de large. Reçoit le localisateur de l'image.
async function expectLoaded(image) {
  await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth)).toBeGreaterThan(0);
}

test.describe('sur téléphone', () => {
  test('chaque lieu de la liste montre le drapeau de son pays, chargé seulement près de l’écran', async ({ page }, testInfo) => {
    await stubPlaces(page);
    const requested = recordFlagRequests(page);
    await page.goto('/');
    await passEntryScreen(page);

    const list = page.getByRole('list', { name: 'Lieux en direct' });
    await expect(list.getByRole('link')).toHaveCount(ALL_PLACES.length);
    // Aucun lieu n'a l'antenne : tous les pays des lieux ont leur drapeau.
    await expect(list.locator('img.pixel-antenna')).toHaveCount(0);
    await expect(list.locator('img.pixel-flag')).toHaveCount(ALL_PLACES.length);

    // Le premier lieu (Afghanistan, Kaboul) : son drapeau, tiré de
    // flag-icons, est chargé depuis son fichier.
    const first = list.getByRole('link').first();
    await expect(first).toContainText('Kaboul');
    const firstFlag = first.locator('img.pixel-flag');
    await expect(firstFlag).toHaveAttribute('src', '/flags/af.svg');
    await expectLoaded(firstFlag);

    // Chargement à la demande : les drapeaux loin de l'écran ne sont pas
    // demandés. Les 200 lieux font plusieurs écrans de haut.
    expect(requested.length).toBeGreaterThan(0);
    expect(requested.length).toBeLessThan(ALL_PLACES.length / 2);
    // Le nombre exact est noté dans le rapport (preuve de l'ADR-0020).
    testInfo.annotations.push({ type: 'drapeaux demandés à l’ouverture', description: String(requested.length) });

    // En descendant jusqu'au Nigeria, son drapeau (dessiné à la main) se
    // charge à son tour, par le même chemin.
    const lagos = list.getByRole('link', { name: /Lagos, Nigeria/ });
    await lagos.scrollIntoViewIfNeeded();
    await expect(lagos.locator('img.pixel-flag')).toHaveAttribute('src', '/flags/ng.svg');
    await expectLoaded(lagos.locator('img.pixel-flag'));

    await page.evaluate(() => window.scrollTo(0, 0));
    const capture = testInfo.outputPath('els-85-lieux-390x844.png');
    await page.screenshot({ path: capture });
    await testInfo.attach('capture', { path: capture, contentType: 'image/png' });
  });

  test('un pays sans drapeau garde la petite antenne, jamais une image cassée', async ({ page }) => {
    // Un lieu imaginaire au code « XK » (Kosovo) : flag-icons le marque
    // comme code spécial, il n'a donc pas de drapeau dans Elsewhere.
    const places = [{ ...ALL_PLACES[0], id: 1, name: 'Ville de test', countryCode: 'XK', countryName: 'Kosovo' }];
    await stubPlaces(page, places);
    const requested = recordFlagRequests(page);
    await page.goto('/');
    await passEntryScreen(page);

    const card = page.getByRole('link', { name: /Ville de test, Kosovo/ });
    await expect(card.locator('img.pixel-antenna')).toBeVisible();
    await expect(card.locator('img.pixel-flag')).toHaveCount(0);
    expect(requested).toEqual([]);
  });
});

test.describe('sur ordinateur, en 1280 × 800', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('le drapeau du lieu choisi est devant le menu « Lieu », et la bulle d’un point montre celui de son lieu', async ({ page }, testInfo) => {
    await stubPlaces(page);
    await page.goto('/');
    await passEntryScreen(page);

    const placeMenu = page.getByRole('combobox', { name: 'Lieu' });
    const menuFlag = page.locator('.place-picker__place img');
    // Rien de choisi : la petite antenne.
    await expect(menuFlag).toHaveClass(/pixel-antenna/);

    await placeMenu.selectOption({ label: 'Japon — Tokyo' });
    await expect(menuFlag).toHaveAttribute('src', '/flags/jp.svg');
    await expectLoaded(menuFlag);
    await placeMenu.selectOption({ label: 'Brésil — Brasilia' });
    await expect(menuFlag).toHaveAttribute('src', '/flags/br.svg');
    await expectLoaded(menuFlag);
    // Le menu reste en texte : un <select> ne peut pas montrer d'image.
    await expect(placeMenu.locator('img')).toHaveCount(0);

    // Survol d'un point d'Europe (Paris) : un petit drapeau devant son nom.
    await page.getByRole('button', { name: /^Choisir Paris, France/ }).hover();
    const tip = page.getByRole('tooltip');
    await expect(tip).toContainText('Paris, France');
    const tipFlag = tip.locator('img.pixel-flag[data-country-code="FR"]');
    await expect(tipFlag).toHaveAttribute('src', '/flags/fr.svg');
    await expectLoaded(tipFlag);

    const capture = testInfo.outputPath('els-85-lieux-1280x800.png');
    await page.screenshot({ path: capture });
    await testInfo.attach('capture', { path: capture, contentType: 'image/png' });
  });
});
