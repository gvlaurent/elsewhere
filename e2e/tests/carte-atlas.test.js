// Rôle : la carte Atlas de l'ordinateur (ELS-98, ADR-0027) dans un vrai
// navigateur, à 1280 et 1440 px de large (souris et clavier).
// Preuve attendue :
// - la carte remplit la hauteur libre de sa zone, centrée, à ses
//   proportions, sans faire défiler la page ;
// - une ville survolée montre son info-bulle (nom, heure du fuseau de la
//   ville, radios), et ses radios sont lues d'avance ;
// - un clic sur la ville lance une de ses radios (le son part dans le clic)
//   et la vue Écoute de la colonne passeport la montre ;
// - au clavier : un seul arrêt de Tab dans la carte, les flèches passent
//   d'une ville à l'autre, Entrée écoute ;
// - avec les 196 lieux de départ, les villes trop proches (Europe) forment
//   un point groupé dont le clic ouvre une liste : toutes restent
//   atteignables.
// Les captures sont jointes au rapport (et reprises dans la PR, dans
// docs/images/els-98-…).
import { test, expect, passEntryScreen } from '../support/fixtures.js';
import { ALL_PLACES, stubAllPlaces } from '../support/all-places.js';

// Les adresses de flux demandées par le lecteur depuis le chargement de la
// page (son simulé, voir support/fixtures.js).
function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

// La boîte (position et taille, en pixels) d'un élément de la page.
async function boxOf(locator) {
  const box = await locator.boundingBox();
  expect(box, 'l’élément doit être affiché').not.toBeNull();
  return box;
}

// Attend la réponse des radios d'une ville, lues d'avance au survol ou au
// focus. Reçoit la page ; renvoie la promesse de la réponse (à créer avant
// le geste qui la déclenche).
// Reçoit, en option, l'identifiant de la ville attendue.
function boardResponse(page, placeId) {
  const path = placeId === undefined ? /\/api\/places\/\d+\/stations$/ : new RegExp(`/api/places/${placeId}/stations$`);
  return page.waitForResponse((response) => path.test(new URL(response.url()).pathname));
}

for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
  test.describe(`carte Atlas en ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, isMobile: false, hasTouch: false });

    test('la carte remplit sa zone ; survol, clic et clavier lancent une ville', async ({ page }, testInfo) => {
      // Ce test ne lit aucun titre : on coupe la demande du titre en cours
      // (voir carte-des-lieux.test.js).
      await page.route('**/api/stations/*/now-playing', (route) => route.abort());
      await page.goto('/');
      await passEntryScreen(page);
      const points = page.getByRole('list', { name: 'Villes en direct sur la carte' }).getByRole('button');
      const lagos = page.getByRole('button', { name: 'Lagos, Nigeria, 3 radios' });
      const lisbon = page.getByRole('button', { name: 'Lisbonne, Portugal, 2 radios' });
      const listenView = page.getByRole('region', { name: 'En écoute' });

      await test.step('la carte prend toute la hauteur libre, à ses proportions, sans défilement', async () => {
        // Le lieu piégé des tests de sécurité n'a pas de position : pas de point.
        await expect(points).toHaveCount(2);
        const area = await boxOf(page.locator('.places-map'));
        const frame = await boxOf(page.locator('.places-map__frame'));
        const picker = await boxOf(page.getByRole('region', { name: 'Lieux en direct' }));
        // La carte touche un bord de sa zone (en largeur ou en hauteur), et
        // garde ses proportions (360 degrés sur 138).
        const touchesWidth = Math.abs(frame.width - area.width) <= 1;
        const touchesHeight = Math.abs(frame.height - area.height) <= 1;
        expect(touchesWidth || touchesHeight).toBe(true);
        expect(frame.width / frame.height).toBeCloseTo(360 / 138, 1);
        // Plus de vide sous la barre « Lieux en direct » : elle finit près du
        // bas de la fenêtre (marge de la zone, 28 px).
        expect(viewport.height - (picker.y + picker.height)).toBeLessThanOrEqual(40);
        const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
        expect(overflow).toBeLessThanOrEqual(0);
        // La légende, en bas à gauche : sans compte, pas de « Déjà tamponnée ».
        await expect(page.getByRole('list', { name: 'Légende de la carte' })).toContainText('Ville en direct');
        await expect(page.getByRole('list', { name: 'Légende de la carte' })).not.toContainText('Déjà tamponnée');
      });

      await test.step('survol de Lagos : son info-bulle, et ses radios lues d’avance', async () => {
        const read = boardResponse(page);
        await lagos.hover();
        await expect(page.getByRole('tooltip')).toContainText('Lagos, Nigeria');
        await expect(page.getByRole('tooltip')).toContainText(/\d{1,2} h \d{2}, 3 radios/);
        await read;
      });

      await test.step('clic sur Lagos : une radio de Lagos joue, la vue Écoute la montre', async () => {
        await lagos.click();
        await expect.poll(async () => (await playedSources(page)).length).toBe(1);
        expect((await playedSources(page))[0]).toMatch(/^https:\/\/flux\.e2e\.invalid\//);
        await expect(lagos).toHaveAttribute('aria-pressed', 'true');
        await expect(listenView).toContainText('Lagos');
        await expect(page.locator('.map-label')).toContainText(/Lagos\s*\d{1,2} h \d{2}, 3 radios/);
        await expect(page.getByRole('combobox', { name: 'Lieu' }).locator('option:checked')).toHaveText('Nigeria — Lagos');
        await page.mouse.move(5, 5);
        const capture = testInfo.outputPath(`els-98-carte-${viewport.width}.png`);
        await page.screenshot({ path: capture });
        await testInfo.attach('capture', { path: capture, contentType: 'image/png' });
      });

      await test.step('au clavier : un seul arrêt de Tab, les flèches, puis Entrée écoute Lisbonne', async () => {
        await expect(points.and(page.locator('[tabindex="0"]'))).toHaveCount(1);
        await lagos.focus();
        const read = boardResponse(page);
        await page.keyboard.press('ArrowLeft');
        await expect(lisbon).toBeFocused();
        await read;
        await page.keyboard.press('Enter');
        await expect.poll(async () => (await playedSources(page)).length).toBe(2);
        await expect(listenView).toContainText('Lisbonne');
        await expect(lisbon).toBeFocused();
      });
    });
  });
}

test.describe('carte Atlas avec les 196 lieux de départ, en 1440 × 900', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });

  test('les villes trop proches forment des points groupés ; toutes restent atteignables', async ({ page }, testInfo) => {
    // La radio simulée des lieux (stubAllPlaces) porte le numéro 1, celui
    // d'une vraie radio de la base de test : sans cette coupure, le lecteur
    // demanderait son titre, l'API le relèverait, et un test lancé après,
    // qui attend « Titre indisponible » (parcours-principal.test.js),
    // échouerait.
    await page.route('**/api/stations/*/now-playing', (route) => route.abort());
    await stubAllPlaces(page);
    await page.goto('/');
    await passEntryScreen(page);
    const points = page.getByRole('list', { name: 'Villes en direct sur la carte' }).getByRole('button');
    await expect(points.first()).toBeVisible();

    // Chaque ville est dans un seul point : une ville seule, ou un groupe
    // nommé « 3 villes : … ». Les noms sont lus en une fois dans la page.
    const labels = await points.evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label')));
    const groups = labels.filter((label) => /^\d+ villes : /.test(label));
    const reached = labels.reduce((sum, label) => sum + (/^(\d+) villes : /.exec(label)?.[1] * 1 || 1), 0);
    expect(groups.length).toBeGreaterThan(0);
    expect(reached).toBe(ALL_PLACES.filter((place) => place.latitude !== null).length);

    // Bruxelles et Amsterdam sont à moins de 12 px : un point groupé.
    const brussels = ALL_PLACES.find((place) => place.name === 'Bruxelles');
    // Ses radios seront lues d'avance dès qu'elle aura le focus ou la souris.
    const read = boardResponse(page, brussels.id);
    const benelux = page.getByRole('button', { name: /^\d+ villes : .*Bruxelles/ });
    await benelux.click();
    const list = page.getByRole('list', { name: 'Villes de ce groupe' });
    await expect(list.getByRole('button', { name: 'Bruxelles, Belgique, 3 radios' })).toBeVisible();
    await expect(list.getByRole('button').first()).toBeFocused();
    const capture = testInfo.outputPath('els-98-carte-groupe-1440.png');
    await page.screenshot({ path: capture });
    await testInfo.attach('capture', { path: capture, contentType: 'image/png' });

    // Échap ferme la liste et rend le focus au point groupé.
    await page.keyboard.press('Escape');
    await expect(list).toHaveCount(0);
    await expect(benelux).toBeFocused();

    // Choisir Bruxelles dans la liste : elle est choisie et sa radio joue
    // (radios lues d'avance au survol de la ville dans la liste).
    await benelux.click();
    await list.getByRole('button', { name: 'Bruxelles, Belgique, 3 radios' }).hover();
    await read;
    await list.getByRole('button', { name: 'Bruxelles, Belgique, 3 radios' }).click();
    await expect.poll(async () => (await playedSources(page)).length).toBe(1);
    await expect(page.getByRole('region', { name: 'En écoute' })).toContainText('Bruxelles');
  });
});
