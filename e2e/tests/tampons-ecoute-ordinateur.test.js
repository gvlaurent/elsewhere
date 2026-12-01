// Rôle : les tampons de la semaine sous la vue Écoute, sur ordinateur
// (ELS-116, refonte Atlas), dans un vrai navigateur, en 1280 × 800 et en
// 1440 × 900. Preuve attendue (spec : « vérifie avec 12 tampons ou plus ») :
// avec 14 villes dans la semaine et une radio qui joue, la colonne défile
// jusqu'au dernier tampon, que rien ne recouvre (pas de mini-lecteur dans la
// vue Écoute) ; la page elle-même ne défile pas.
//
// Les 14 moments sont simulés dans le navigateur (GET /api/moments seul) :
// en garder 14 vrais demanderait 14 lieux dans le jeu de données. Le reste
// (session, lieux, radios) vient de la vraie API.
import { test, expect, passEntryScreen, registerMember } from '../support/fixtures.js';

const DAY = 24 * 60 * 60 * 1000;

// 14 moments, un par ville, gardés ces derniers jours (du plus récent au
// plus ancien, comme l'API). Reçoit l'instant présent ; renvoie la liste.
function fourteenMoments(now) {
  return Array.from({ length: 14 }, (_, index) => ({
    id: 1000 + index,
    stationId: 1,
    themeId: null,
    stationName: `Radio ${index + 1}`,
    placeName: `Ville ${index + 1}`,
    countryCode: 'SN',
    countryName: 'Sénégal',
    themeName: null,
    trackTitle: null,
    keptAt: new Date(now - index * 0.4 * DAY).toISOString(),
    localTime: '2026-11-30T10:00:00',
  }));
}

for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
  test.describe(`en ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, isMobile: false, hasTouch: false });

    test('14 tampons sous la vue Écoute : la colonne défile jusqu’au dernier, que rien ne recouvre', async ({ page }) => {
      const column = page.getByRole('region', { name: 'Passeport' });
      const listen = page.getByRole('region', { name: 'En écoute' });
      await registerMember(page.request, `els116-${viewport.width}`);
      // Ce test ne lit aucun titre (voir carte-atlas.test.js).
      await page.route('**/api/stations/*/now-playing', (route) => route.abort());
      const moments = fourteenMoments(Date.now());
      // Seule la lecture des moments est simulée ; tout le reste passe.
      await page.route('**/api/moments', (route) =>
        route.request().method() === 'GET' ? route.fulfill({ json: { moments } }) : route.continue(),
      );

      await page.goto('/');
      await passEntryScreen(page);

      await test.step('une radio joue : survol de Lagos (radios lues d’avance), puis clic', async () => {
        const lagos = page.getByRole('button', { name: 'Lagos, Nigeria, 3 radios' });
        const board = page.waitForResponse(/\/api\/places\/\d+\/stations$/);
        await lagos.hover();
        await board;
        await lagos.click();
        await expect(listen.getByRole('heading', { level: 2, name: 'Lagos' })).toBeVisible();
      });

      await test.step('les 14 tampons, sans mini-lecteur', async () => {
        const week = listen.getByRole('region', { name: 'Cette semaine, 14 villes' });
        const stamps = week.getByRole('listitem');
        await expect(stamps).toHaveCount(14);
        // Ces villes simulées ne sont pas sur la carte : leur tampon le dit,
        // sans bouton (les boutons nommés sont vérifiés par
        // web/src/components/ListenView.test.jsx).
        await expect(stamps.first()).toContainText('Ville 1');
        await expect(stamps.last()).toContainText('Ville 14');
        await expect(stamps.last()).toContainText('Plus sur la carte');
        await expect(column.getByRole('region', { name: 'Mini-lecteur' })).toHaveCount(0);
      });

      await test.step('la colonne défile jusqu’au dernier tampon ; la page, elle, ne défile pas', async () => {
        const view = page.locator('#contenu');
        const sizes = await view.evaluate((element) => ({ scroll: element.scrollHeight, client: element.clientHeight }));
        // La grille dépasse la hauteur de la colonne : elle doit défiler.
        expect(sizes.scroll).toBeGreaterThan(sizes.client);
        const last = listen.getByRole('listitem').last();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport();
        // Le centre du dernier tampon n'est recouvert par rien.
        const box = await last.boundingBox();
        const covered = await page.evaluate(
          ({ x, y, text }) => !document.elementFromPoint(x, y)?.closest('li')?.textContent.includes(text),
          { x: box.x + box.width / 2, y: box.y + box.height / 2, text: 'Ville 14' },
        );
        expect(covered).toBe(false);
        const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
        expect(overflow).toBeLessThanOrEqual(0);
      });
    });
  });
}
