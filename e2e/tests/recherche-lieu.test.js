// Rôle : la recherche d'un lieu sur téléphone (ELS-92), dans un vrai
// navigateur en écran de téléphone, avec la vraie liste des lieux de
// départ (environ 200 lieux, ELS-70). La base de test n'en a que trois :
// on remplace ici la seule réponse de GET /api/places par cette liste,
// comme drapeaux.test.js, le reste de l'application tournant pour de vrai.
// Preuve attendue (ticket) : on tape « dak » dans la page Lieux, Dakar
// apparaît seul, et on l'ouvre. La capture d'écran est jointe au rapport
// (docs/images/els-92-recherche-lieu.png).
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
// sans titre : jamais de faux titre). Reçoit la page ; ne renvoie rien.
async function stubPlaces(page) {
  await page.route('**/api/places', (route) => route.fulfill({ json: { places: ALL_PLACES } }));
  await page.route(/\/api\/places\/\d+\/stations$/, (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/')[3]);
    const { name, countryCode, countryName, timezone } = ALL_PLACES.find((candidate) => candidate.id === id);
    const place = { id, name, countryCode, countryName, timezone };
    const station = { id: 1, name: 'Radio de test', streamUrl: 'https://flux.e2e.invalid/test', homepageUrl: null, title: null };
    return route.fulfill({ json: { place, stations: [station] } });
  });
}

test('sur téléphone, on tape « dak » : Dakar apparaît seul, et on l’ouvre', async ({ page }, testInfo) => {
  await stubPlaces(page);
  await page.goto('/');
  await passEntryScreen(page);

  const list = page.getByRole('list', { name: 'Lieux en direct' });
  await expect(list.getByRole('link')).toHaveCount(ALL_PLACES.length);
  const search = page.getByRole('searchbox', { name: 'Chercher un lieu' });

  await test.step('taper « dak » : seul Dakar reste, et le nombre est annoncé', async () => {
    // Lettre par lettre, comme au doigt : la liste suit chaque lettre.
    await search.pressSequentially('dak');
    await expect(list.getByRole('link')).toHaveCount(1);
    await expect(list.getByRole('link', { name: /Dakar, Sénégal/ })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('1 lieu trouvé');

    const capture = testInfo.outputPath('els-92-recherche-lieu.png');
    await page.screenshot({ path: capture });
    await testInfo.attach('capture', { path: capture, contentType: 'image/png' });
  });

  await test.step('ni accents ni majuscules : « BOGOTA » trouve Bogotá, puis la croix vide le champ', async () => {
    await search.fill('BOGOTA');
    await expect(list.getByRole('link')).toHaveCount(1);
    await expect(list.getByRole('link', { name: /Bogotá, Colombie/ })).toBeVisible();
    await page.getByRole('button', { name: 'Effacer la recherche' }).click();
    await expect(search).toHaveValue('');
    await expect(list.getByRole('link')).toHaveCount(ALL_PLACES.length);
  });

  await test.step('aucun résultat : un message clair et un bouton pour tout revoir', async () => {
    await search.fill('atlantide');
    await expect(page.getByText('Aucun lieu ne correspond à « atlantide ».')).toBeVisible();
    await page.getByRole('button', { name: 'Voir tous les lieux' }).click();
    await expect(list.getByRole('link')).toHaveCount(ALL_PLACES.length);
  });

  await test.step('chercher « dak » et ouvrir Dakar : son tableau du direct', async () => {
    await search.pressSequentially('dak');
    await list.getByRole('link', { name: /Dakar, Sénégal/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Dakar' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Radios en direct à Dakar' })).toContainText('Radio de test');
  });
});

test.describe('sur ordinateur, en 1280 × 800', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('pas de champ de recherche : le menu « Lieu » ne change pas', async ({ page }) => {
    await stubPlaces(page);
    await page.goto('/');
    await passEntryScreen(page);
    await expect(page.getByRole('combobox', { name: 'Lieu' })).toBeVisible();
    await expect(page.getByRole('searchbox')).toHaveCount(0);
  });
});
