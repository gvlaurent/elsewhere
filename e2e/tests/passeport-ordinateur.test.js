// Rôle : la vue Passeport de la colonne, sur ordinateur (ELS-103, refonte
// Atlas), dans un vrai navigateur, en 1280 × 800 et en 1440 × 900.
// Preuve attendue : un membre qui a gardé deux moments cette semaine voit
// « Cette semaine, 2 villes » et deux tampons penchés (nom de la ville,
// heure sur place, drapeau), « Tout le passeport » (ses pays), et le pied
// « 2 pays traversés » / « 2 moments gardés ». Un clic sur un tampon ouvre
// /lieux avec la ville choisie sur la carte, sans lancer le son. Sans
// compte, la vue invite à créer son passeport, et montre le moment en
// attente en tampon, avec la date et l'heure sur place au toucher. Les captures sont jointes
// au rapport (et rangées dans docs/images/els-103-passeport-*.png).
import { test, expect, keepMomentViaApi, registerMember } from '../support/fixtures.js';

// Les adresses de flux demandées par le lecteur (son simulé, fixtures.js).
function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
  const size = `${viewport.width}x${viewport.height}`;

  test.describe(`en ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, isMobile: false, hasTouch: false });

    test('membre : les tampons de la semaine, tout le passeport, les compteurs, puis un tampon choisit sa ville', async ({ page }, testInfo) => {
      const column = page.getByRole('region', { name: 'Passeport' });
      await registerMember(page.request, `els103-${viewport.width}`);
      // Deux moments, gardés maintenant : Lagos puis Lisbonne (la plus récente).
      await keepMomentViaApi(page.request, 'Lagos Jazz Club');
      await keepMomentViaApi(page.request, 'Lisboa Jazz');

      await test.step('les tampons de la semaine, la ville la plus récente d’abord', async () => {
        await page.goto('/passeport');
        const week = column.getByRole('region', { name: 'Cette semaine, 2 villes' });
        await expect(week).toBeVisible();
        const stamps = week.getByRole('listitem');
        await expect(stamps).toHaveCount(2);
        await expect(stamps.nth(0)).toContainText('Lisbonne');
        await expect(stamps.nth(1)).toContainText('Lagos');
        // L'heure sur place en petit, et le drapeau du pays.
        await expect(stamps.nth(1)).toContainText(/\d{1,2} \S+, \d{1,2} h \d{2}/);
        await expect(stamps.nth(1).locator('img.pixel-flag')).toHaveAttribute('data-country-code', 'NG');
        // Big Shoulders Display, en majuscules par le CSS.
        const name = stamps.nth(1).locator('.stamp__name');
        await expect(name).toHaveCSS('text-transform', 'uppercase');
        await expect(name).toHaveCSS('font-family', /Big Shoulders Display/);
        // Chaque tampon est un bouton d'au moins 44 × 44 px.
        for (const button of await week.getByRole('button').all()) {
          const box = await button.boundingBox();
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
      });

      await test.step('« Tout le passeport » et le pied de la vue', async () => {
        await expect(column.getByRole('link', { name: 'Tout le passeport' })).toHaveAttribute('href', '#tout-le-passeport');
        const countries = column.getByRole('list', { name: 'Pays de mon passeport' }).getByRole('link');
        await expect(countries).toHaveCount(2);
        await expect(column.getByText('2 pays traversés')).toBeVisible();
        await expect(column.getByText('2 moments gardés')).toBeVisible();
        // La page elle-même ne défile pas : seule la vue défile dans la colonne.
        const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
        expect(overflow).toBeLessThanOrEqual(0);
        const capture = testInfo.outputPath(`els-103-passeport-${size}.png`);
        await page.screenshot({ path: capture });
        await testInfo.attach(`capture ${size}`, { path: capture, contentType: 'image/png' });
      });

      await test.step('un clic sur le tampon de Lagos : /lieux, Lagos choisi sur la carte, aucun son lancé', async () => {
        await column.getByRole('button', { name: /^Lagos, .* : choisir sur la carte$/ }).click();
        await expect(page).toHaveURL(/\/lieux$/);
        // Lagos est la ville choisie sur la carte (ELS-99 : plus de menu « Lieu »).
        await expect(page.getByRole('list', { name: 'Villes en direct sur la carte' })
          .getByRole('button', { name: /^Lagos, Nigeria, / })).toHaveAttribute('aria-pressed', 'true');
        await expect(column.getByRole('region', { name: 'En écoute' })).toBeVisible();
        expect(await playedSources(page)).toEqual([]);
      });
    });
  });
}

test.describe('visiteur, en 1440 × 900', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });

  test('sans compte : aucun tampon, et « Crée ton passeport pour les garder » mène à la vue Connexion', async ({ page }, testInfo) => {
    const column = page.getByRole('region', { name: 'Passeport' });
    await page.goto('/passeport');
    await expect(column.getByText('Aucun tampon pour l’instant.')).toBeVisible();
    const capture = testInfo.outputPath('els-103-passeport-visiteur-1440x900.png');
    await page.screenshot({ path: capture });
    await testInfo.attach('capture visiteur', { path: capture, contentType: 'image/png' });
    await column.getByRole('link', { name: 'Crée ton passeport pour les garder' }).click();
    await expect(page).toHaveURL(/\/inscription$/);
  });

  test('sans compte, avec un moment en attente : son tampon, avec la date et l’heure sur place', async ({ page }, testInfo) => {
    const column = page.getByRole('region', { name: 'Passeport' });
    await page.goto('/lieux');
    // Une radio de Lagos par la recherche au-dessus de la carte (ELS-99),
    // qui remplace les menus « Lieu », « Radio » et « Écouter » : Eko
    // Highlife, la première du tableau de Lagos, comme le menu « Radio ».
    await page.getByRole('combobox', { name: 'Chercher une ville ou une radio' }).fill('lagos');
    await page.getByRole('listbox', { name: 'Suggestions' })
      .getByRole('option', { name: 'Eko Highlife — Lagos, Nigeria' }).click();
    await column.getByRole('button', { name: 'Tamponner ce moment' }).click();
    // Sous la vue Écoute, le tampon en attente apparaît aussitôt (ELS-116).
    await expect(column.getByRole('region', { name: 'Cette semaine, 1 ville' }).getByRole('button', { name: /^Lagos, .*En attente : choisir sur la carte$/ })).toBeVisible();
    // Le visiteur n'a pas de lien « Tout le passeport » (ELS-116) : on ouvre
    // la vue Passeport par son adresse (le moment en attente est gardé dans
    // sessionStorage).
    await page.goto('/passeport');

    const week = column.getByRole('region', { name: 'Cette semaine, 1 ville' });
    const stamp = week.getByRole('button', { name: /^Lagos, \d{1,2} \S+, \d{1,2} h \d{2}, En attente : choisir sur la carte$/ });
    await expect(stamp).toBeVisible();
    await expect(stamp.locator('img.pixel-flag')).toHaveAttribute('data-country-code', 'NG');
    await expect(column.getByRole('link', { name: 'Crée ton passeport pour les garder' })).toBeVisible();
    const capture = testInfo.outputPath('els-103-passeport-visiteur-en-attente-1440x900.png');
    await page.screenshot({ path: capture });
    await testInfo.attach('capture visiteur, moment en attente', { path: capture, contentType: 'image/png' });
  });
});
