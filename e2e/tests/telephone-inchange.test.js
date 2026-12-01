// Rôle : la version téléphone ne change pas avec la refonte de
// l'ordinateur (ELS-107, vérification de la refonte Atlas), en 360 × 740
// (le plus petit Android courant) et en 390 × 844 (iPhone, maquettes). Au
// vrai toucher (tap) : l'antenne de l'écran d'entrée, la liste des lieux,
// la recherche, un lieu, une radio qui joue dans le geste, et les quatre
// onglets. Les adresses de l'application ouvrent toutes leur écran, et la
// page ne défile jamais de côté.
//
// Le parcours complet du téléphone (garder un moment, compte, passeport)
// reste celui de parcours-principal.test.js (ELS-28), en 390 px.
import { test, expect } from '../support/fixtures.js';
import { expectNoHorizontalScroll } from '../support/accessibilite.js';

// Les adresses de flux demandées par le lecteur (son simulé, fixtures.js).
function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

for (const viewport of [{ width: 360, height: 740 }, { width: 390, height: 844 }]) {
  test.describe(`téléphone en ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test('antenne, lieux, recherche, une radio jouée au toucher, et les onglets', async ({ page }, testInfo) => {
      const tabs = page.getByRole('navigation', { name: 'Navigation principale' });

      await test.step('l’écran d’entrée : on touche l’antenne, la liste des lieux arrive', async () => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Touchez l’antenne pour commencer' }).tap();
        await expect(page).toHaveURL(/\/lieux$/);
        await expect(page.getByRole('link', { name: /Lagos, Nigeria/ })).toBeVisible();
        await expect(page.getByRole('link', { name: /Lisbonne, Portugal/ })).toBeVisible();
        // Ni la carte ni la colonne de l'ordinateur.
        await expect(page.getByRole('region', { name: 'Carte des lieux' })).toHaveCount(0);
        await expect(page.getByRole('region', { name: 'Passeport' })).toHaveCount(0);
        await expectNoHorizontalScroll(page);
      });

      await test.step('la recherche filtre la liste', async () => {
        const search = page.getByRole('searchbox', { name: 'Chercher un lieu' });
        await search.tap();
        await search.pressSequentially('lis');
        await expect(page.getByRole('link', { name: /Lisbonne, Portugal/ })).toBeVisible();
        await expect(page.getByRole('link', { name: /Lagos, Nigeria/ })).toHaveCount(0);
        await page.getByRole('button', { name: 'Effacer la recherche' }).tap();
        await expect(page.getByRole('link', { name: /Lagos, Nigeria/ })).toBeVisible();
      });

      await test.step('un lieu, puis une radio touchée : le son part dans le geste, le mini-lecteur s’affiche', async () => {
        await page.getByRole('link', { name: /Lagos, Nigeria/ }).tap();
        await expect(page.getByRole('heading', { level: 1, name: 'Lagos' })).toBeVisible();
        expect(await playedSources(page)).toHaveLength(0);
        await page.getByRole('button', { name: 'Écouter Eko Highlife' }).tap();
        const mini = page.getByRole('region', { name: 'Mini-lecteur' });
        await expect(mini).toContainText('Eko Highlife');
        expect(await playedSources(page)).toEqual(['https://flux.e2e.invalid/eko-highlife']);
        // Jamais de faux titre.
        await expect(mini).not.toContainText('Titre indisponible');
        await expectNoHorizontalScroll(page);
        const capture = testInfo.outputPath(`els-107-telephone-${viewport.width}.png`);
        await page.screenshot({ path: capture });
        await testInfo.attach(`téléphone ${viewport.width}`, { path: capture, contentType: 'image/png' });
      });

      await test.step('les onglets : Thèmes, Passeport, Compte, Lieux ; le son continue', async () => {
        for (const [name, url, heading] of [
          ['Thèmes', /\/themes$/, 'Thèmes'],
          ['Passeport', /\/passeport$/, 'Passeport'],
          ['Compte', /\/connexion$/, null],
          ['Lieux', /\/lieux$/, 'Elsewhere'],
        ]) {
          await tabs.getByRole('link', { name }).tap();
          await expect(page).toHaveURL(url);
          if (heading) await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
          await expect(page.getByRole('region', { name: 'Mini-lecteur' })).toContainText('Eko Highlife');
          await expectNoHorizontalScroll(page);
        }
        // Un seul play() : changer d'onglet ne relance ni ne coupe le son.
        expect(await playedSources(page)).toHaveLength(1);
      });
    });

    test('les adresses de l’application ouvrent leur écran : /lieux, /passeport, /moments, /compte', async ({ page }) => {
      for (const [path, url] of [
        ['/lieux', /\/lieux$/],
        ['/passeport', /\/passeport$/],
        ['/moments', /\/moments$/],
        ['/compte', /\/(compte|connexion)$/],
      ]) {
        await page.goto(path);
        await expect(page).toHaveURL(url);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
        await expectNoHorizontalScroll(page);
      }
    });
  });
}
