// Rôle : le passeport fermé, l'entrée de l'ordinateur (ELS-101, refonte
// Atlas), dans un vrai navigateur, en 1280 × 800 et en 1440 × 900. À
// l'ouverture par « / », la carte est là, avec la ville suggérée
// sélectionnée, et la colonne montre la couverture. Un seul clic sur
// « Écouter <Ville>, <heure> » lance la radio et ouvre la vue Écoute, avec le
// focus sur son bouton lecture/pause.
//
// La ville suggérée dépend de l'heure de la CI (une ville où c'est le soir,
// sinon une ville avec une radio, au hasard) : le test ne nomme donc pas la
// ville, il vérifie la forme du bouton et ce qui suit le clic.
import { test, expect } from '../support/fixtures.js';

for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
  test.describe(`passeport fermé en ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, isMobile: false, hasTouch: false });

    test('la couverture à « / », puis un seul clic lance la radio et ouvre la vue Écoute', async ({ page }, testInfo) => {
      const column = page.getByRole('region', { name: 'Passeport' });
      const map = page.getByRole('region', { name: 'Carte des lieux' });
      // Ce test ne lit aucun titre (voir carte-atlas.test.js).
      await page.route('**/api/stations/*/now-playing', (route) => route.abort());

      await page.goto('/');

      const listenButton = column.getByRole('button', { name: /^Écouter .+, \d{1,2} h \d{2}$/ });
      await test.step('la couverture : emblème, ELSEWHERE, la phrase, le bouton et la consigne', async () => {
        await expect(column.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeVisible();
        await expect(column.getByText('Écoute ce qui passe ailleurs, maintenant. Sans compte.')).toBeVisible();
        await expect(column.getByText('ou touche une ville sur la carte')).toBeVisible();
        await expect(listenButton).toBeVisible();
        // La carte est là, avec une ville sélectionnée (la suggérée).
        await expect(map.locator('.map-point--selected')).toHaveCount(1);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        const capture = testInfo.outputPath(`els-101-passeport-ferme-${viewport.width}.png`);
        await page.screenshot({ path: capture });
        await testInfo.attach(`passeport fermé ${viewport.width}`, { path: capture, contentType: 'image/png' });
      });

      await test.step('un clic : la radio joue, la colonne passe sur la vue Écoute', async () => {
        await listenButton.click();
        const listen = column.getByRole('region', { name: 'En écoute' });
        await expect(listen).toBeVisible();
        await expect(listen.getByText('En direct', { exact: true })).toBeVisible();
        // Le focus est sur le premier contrôle visible : le bouton lecture/pause.
        await expect(listen.locator('.listen-view__toggle')).toBeFocused();
        await expect(column.getByRole('heading', { name: 'Elsewhere' })).toHaveCount(0);
      });
    });

    test('une ville de la carte, choisie sur la couverture, lance aussi la lecture', async ({ page }) => {
      const column = page.getByRole('region', { name: 'Passeport' });
      await page.route('**/api/stations/*/now-playing', (route) => route.abort());

      await page.goto('/');
      await expect(column.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeVisible();

      // Survol (radios lues d'avance), puis clic : le son part dans le clic.
      const lisbon = page.getByRole('button', { name: 'Lisbonne, Portugal, 2 radios' });
      await lisbon.hover();
      await expect(async () => {
        await lisbon.click();
        await expect(column.getByRole('region', { name: 'En écoute' })).toBeVisible({ timeout: 500 });
      }).toPass();
      await expect(column.getByRole('heading', { level: 2, name: 'Lisbonne' })).toBeVisible();
    });
  });
}
