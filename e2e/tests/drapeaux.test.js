// Rôle : les drapeaux en pixels devant les lieux (ELS-85, ADR-0020), avec
// la vraie liste des 196 lieux de départ (ELS-70). La base de test n'en a
// que trois : on remplace la seule réponse de GET /api/places par cette
// liste (support/all-places.js), le reste de l'application tournant pour
// de vrai.
// Preuve attendue :
// - sur téléphone (390 × 844), chaque lieu de la liste montre le drapeau
//   de son pays, chargé depuis /flags/<code>.svg, et jamais l'antenne ;
// - le navigateur ne demande que les drapeaux proches de l'écran, pas les
//   196 d'un coup ;
// - sur ordinateur (1280 × 800), chaque suggestion de la recherche
//   au-dessus de la carte (ELS-99) montre le drapeau de son pays, et la
//   bulle d'un point montre le drapeau de son lieu ;
// - un code sans drapeau garde l'antenne, sans image cassée.
// Les captures d'écran sont jointes au rapport (docs/images/els-85-*).
import { test, expect, passEntryScreen } from '../support/fixtures.js';
import { ALL_PLACES, stubAllPlaces } from '../support/all-places.js';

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
    await stubAllPlaces(page);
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
    // demandés. Les 196 lieux font plusieurs écrans de haut.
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
    await stubAllPlaces(page, places);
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

  test('chaque suggestion de la recherche montre son drapeau, et la bulle d’un point celui de son lieu', async ({ page }, testInfo) => {
    await stubAllPlaces(page);
    await page.goto('/');
    await passEntryScreen(page);

    const search = page.getByRole('combobox', { name: 'Chercher une ville ou une radio' });
    const suggestions = page.getByRole('listbox', { name: 'Suggestions' });
    await search.fill('tokyo');
    const tokyoFlag = suggestions.getByRole('option', { name: 'Tokyo, Japon' }).locator('img');
    await expect(tokyoFlag).toHaveAttribute('src', '/flags/jp.svg');
    await expectLoaded(tokyoFlag);
    await search.fill('brasilia');
    const brasiliaFlag = suggestions.getByRole('option', { name: 'Brasilia, Brésil' }).locator('img');
    await expect(brasiliaFlag).toHaveAttribute('src', '/flags/br.svg');
    await expectLoaded(brasiliaFlag);
    await search.press('Escape');
    await expect(suggestions).toHaveCount(0);

    // Survol d'un point d'Europe (Paris, seule ou dans un point groupé,
    // ELS-98) : un petit drapeau devant son nom.
    await page.getByRole('button', { name: /^Paris, France|villes : .*\bParis\b/ }).hover();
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
