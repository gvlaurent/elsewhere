// Rôle : la vue Mes moments de la colonne, sur ordinateur (ELS-104,
// refonte Atlas), dans un vrai navigateur, en 1280 × 800 et en 1440 × 900.
// Preuve attendue (spec : « teste le défilement avec 15 moments ou plus ») :
// avec 16 moments, la liste défile dans la colonne jusqu'à la dernière
// ligne, que le mini-lecteur ne recouvre pas, et la page ne défile pas.
// Un clic sur une ligne (après survol) relance sa radio pendant le clic,
// sans quitter la vue. La corbeille retire la ligne ; « Annuler » la
// remet ; sans annulation, le moment est vraiment supprimé de l'API.
//
// Deux moments sont vrais (gardés par l'API) : Lagos Jazz Club puis Lisboa
// Jazz, la plus récente. Les 14 autres sont ajoutés dans le navigateur, à
// la suite de la vraie réponse de GET /api/moments : en garder 14 vrais
// demanderait 14 lieux dans le jeu de données. Le reste (session, lieux,
// radios, suppression) passe par la vraie API.
import { test, expect, keepMomentViaApi, registerMember } from '../support/fixtures.js';

const DAY = 24 * 60 * 60 * 1000;

// 14 moments plus anciens, dans des villes simulées (absentes de la carte).
// Reçoit l'instant présent ; renvoie la liste.
function olderMoments(now) {
  return Array.from({ length: 14 }, (_, index) => ({
    id: 900000 + index,
    stationId: 1,
    themeId: null,
    stationName: `Radio ${index + 1}`,
    placeName: `Ville ${index + 1}`,
    countryCode: 'SN',
    countryName: 'Sénégal',
    themeName: null,
    trackTitle: null,
    keptAt: new Date(now - (index + 2) * DAY).toISOString(),
    localTime: '2026-11-20T10:00:00',
  }));
}

// Les adresses de flux demandées par le lecteur (son simulé, fixtures.js).
function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
  const size = `${viewport.width}x${viewport.height}`;

  test.describe(`en ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, isMobile: false, hasTouch: false });

    test('16 moments : la liste défile dans la colonne, une ligne relance sa radio, la corbeille s’annule ou supprime', async ({ page }, testInfo) => {
      const column = page.getByRole('region', { name: 'Passeport' });
      await registerMember(page.request, `els104-${viewport.width}`);
      await keepMomentViaApi(page.request, 'Lagos Jazz Club');
      await keepMomentViaApi(page.request, 'Lisboa Jazz');
      // Ce test ne lit aucun titre (voir carte-atlas.test.js).
      await page.route('**/api/stations/*/now-playing', (route) => route.abort());
      const older = olderMoments(Date.now());
      // La vraie liste, suivie des 14 moments simulés ; la suppression
      // (DELETE) passe, elle, par la vraie API.
      await page.route('**/api/moments', async (route) => {
        if (route.request().method() !== 'GET') return route.continue();
        const response = await route.fetch();
        const { moments } = await response.json();
        return route.fulfill({ response, json: { moments: [...moments, ...older] } });
      });

      const list = column.getByRole('list', { name: 'Tous mes moments' });
      const rows = list.getByRole('listitem');

      await test.step('la vue : titre, sous-titre, 16 lignes du plus récent au plus ancien', async () => {
        await page.goto('/moments');
        await expect(column.getByRole('heading', { level: 1, name: 'Mes moments' })).toBeVisible();
        await expect(column.getByText('16 tampons, du plus récent au plus ancien. Toi seul les vois.')).toBeVisible();
        await expect(rows).toHaveCount(16);
        await expect(rows.nth(0)).toContainText('Lisboa Jazz');
        await expect(rows.nth(1)).toContainText('Lagos Jazz Club');
        // Le tampon rond porte le code du pays ; l'heure sur place suit la ville.
        await expect(rows.nth(1).locator('.moment-stamp')).toHaveText('NG');
        await expect(rows.nth(1)).toContainText(/Lagos, \d{1,2} \S+, \d{1,2} h \d{2}/);
        // Gardés sans titre vu : jamais de titre inventé.
        await expect(rows.nth(1).locator('em')).toHaveText('Titre non transmis');
        // Chaque corbeille fait au moins 44 × 44 px.
        const box = await column.getByRole('button', { name: 'Supprimer le moment de Lagos Jazz Club' }).boundingBox();
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      });

      await test.step('survol puis clic sur Lagos Jazz Club : la radio joue, Lagos est choisie, la vue reste ouverte', async () => {
        const line = column.getByRole('button', { name: /^Réécouter Lagos Jazz Club,/ });
        const board = page.waitForResponse(/\/api\/places\/\d+\/stations$/);
        await line.hover();
        await board;
        await line.click();
        await expect(column.getByRole('region', { name: 'Mini-lecteur' })).toContainText('Lagos Jazz Club');
        expect(await playedSources(page)).toHaveLength(1);
        await expect(page.getByRole('list', { name: 'Villes en direct sur la carte' })
          .getByRole('button', { name: /^Lagos, Nigeria, / })).toHaveAttribute('aria-pressed', 'true');
        await expect(page).toHaveURL(/\/moments$/);
      });

      await test.step('la liste défile jusqu’à la dernière ligne, que le mini-lecteur ne recouvre pas ; la page ne défile pas', async () => {
        const sizes = await list.evaluate((element) => ({ scroll: element.scrollHeight, client: element.clientHeight }));
        expect(sizes.scroll).toBeGreaterThan(sizes.client);
        const last = rows.last();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport();
        const lastBox = await last.boundingBox();
        const covered = await page.evaluate(
          ({ x, y }) => !document.elementFromPoint(x, y)?.closest('li')?.textContent.includes('Radio 14'),
          { x: lastBox.x + lastBox.width / 2, y: lastBox.y + lastBox.height / 2 },
        );
        expect(covered).toBe(false);
        const miniBox = await column.getByRole('region', { name: 'Mini-lecteur' }).boundingBox();
        expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(miniBox.y);
        const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
        expect(overflow).toBeLessThanOrEqual(0);
        await list.evaluate((element) => element.scrollTo(0, 0));
        const capture = testInfo.outputPath(`els-104-moments-${size}.png`);
        await page.screenshot({ path: capture });
        await testInfo.attach(`capture ${size}`, { path: capture, contentType: 'image/png' });
      });

      await test.step('corbeille puis « Annuler » : la ligne revient, rien n’est supprimé', async () => {
        await column.getByRole('button', { name: 'Supprimer le moment de Lisboa Jazz' }).click();
        await expect(rows).toHaveCount(15);
        const deletion = column.getByTestId('moment-deletion');
        await expect(deletion).toContainText('Moment supprimé');
        const capture = testInfo.outputPath(`els-104-annuler-${size}.png`);
        await page.screenshot({ path: capture });
        await testInfo.attach(`capture « Annuler » ${size}`, { path: capture, contentType: 'image/png' });
        await deletion.getByRole('button', { name: 'Annuler' }).click();
        await expect(rows).toHaveCount(16);
        await expect(rows.nth(0)).toContainText('Lisboa Jazz');
      });

      await test.step('corbeille sans annuler : DELETE part après 5 s, et le moment n’est plus dans l’API', async () => {
        const deleted = page.waitForResponse(
          (response) => response.request().method() === 'DELETE' && /\/api\/moments\/\d+$/.test(response.url()),
        );
        await column.getByRole('button', { name: 'Supprimer le moment de Lisboa Jazz' }).click();
        expect((await deleted).status()).toBe(204);
        const { moments } = await (await page.request.get('/api/moments')).json();
        expect(moments.map((moment) => moment.stationName)).toEqual(['Lagos Jazz Club']);
      });
    });
  });
}
