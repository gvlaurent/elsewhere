// Rôle : la recherche d'un lieu sur téléphone (ELS-92), dans un vrai
// navigateur en écran de téléphone, avec la vraie liste des 196 lieux de
// départ (ELS-70 ; en ligne, environ 140 ont au moins une radio). La base
// de test n'en a que trois : on remplace la seule réponse de
// GET /api/places par cette liste (support/all-places.js), comme
// drapeaux.test.js, le reste de l'application tournant pour de vrai.
// Preuve attendue (ticket) : on tape « dak » dans la page Lieux, Dakar
// apparaît seul, et on l'ouvre. La capture d'écran est jointe au rapport
// (docs/images/els-92-recherche-lieu.png).
import { test, expect, passEntryScreen } from '../support/fixtures.js';
import { ALL_PLACES, stubAllPlaces } from '../support/all-places.js';

test('sur téléphone, on tape « dak » : Dakar apparaît seul, et on l’ouvre', async ({ page }, testInfo) => {
  await stubAllPlaces(page);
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

  test('pas ce champ : la recherche au-dessus de la carte (ELS-99) trouve « dak » avec la même règle', async ({ page }) => {
    await stubAllPlaces(page);
    await page.goto('/');
    await passEntryScreen(page);
    await expect(page.getByRole('searchbox', { name: 'Chercher un lieu' })).toHaveCount(0);
    await page.getByRole('combobox', { name: 'Chercher une ville ou une radio' }).fill('dak');
    await expect(page.getByRole('listbox', { name: 'Suggestions' }).getByRole('option')).toHaveText(['Dakar, Sénégal']);
  });
});
