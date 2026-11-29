// Rôle : la page Lieux, écran unique de l'ordinateur (ELS-86, ADR-0021),
// dans un vrai navigateur en grand écran (souris et clavier).
// Preuve attendue : on choisit un thème, un lieu et une radio, on écoute et
// on garde un moment sans jamais quitter la page Lieux. Le bandeau de
// lecture porte tout le lecteur (titre récent, commandes, état, « Garder
// ce moment ») et reste lisible en 1280 × 800 et en 1440 × 900 sans faire
// défiler la page. Le filtre « Thème » restreint les menus et le tirage de
// « Surprends-moi ». Les captures de la PR (docs/images/els-86-*.png) sont
// prises ici et jointes au rapport.
// Le jeu de données (support/test-data.js) a deux radios Jazz : Lagos Jazz
// Club (Lagos) et Lisboa Jazz (Lisbonne). Ces tests n'écoutent que des
// radios Jazz : le titre relevé de Lagos Groove, qu'attend un autre test
// (parcours-principal), n'est jamais touché.
import { test, expect, passEntryScreen, registerMember } from '../support/fixtures.js';

// La boîte (position et taille, en pixels) d'un élément de la page.
// Reçoit un « locator » Playwright ; renvoie { x, y, width, height }.
async function boxOf(locator) {
  const box = await locator.boundingBox();
  expect(box, 'l’élément doit être affiché').not.toBeNull();
  return box;
}

// Combien la page dépasse de la fenêtre, en hauteur (0 : pas de défilement).
function verticalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
}

// Les adresses de flux demandées par le lecteur (son simulé, fixtures.js).
function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

// Choisit le thème Jazz, puis Lagos, puis la seule radio Jazz de Lagos,
// et lance l'écoute avec « Écouter ». Reçoit la page ; ne renvoie rien.
async function listenToLagosJazz(page) {
  const themeMenu = page.getByRole('combobox', { name: 'Thème' });
  const placeMenu = page.getByRole('combobox', { name: 'Lieu' });
  const radioMenu = page.getByRole('combobox', { name: 'Radio' });

  await themeMenu.selectOption({ label: 'Jazz' });
  // Seuls les lieux qui ont une radio Jazz restent dans le menu.
  await expect(placeMenu.locator('option')).toHaveText(['Choisir un lieu', 'Nigeria — Lagos', 'Portugal — Lisbonne']);
  // La carte, elle, garde tous ses points.
  await expect(page.getByRole('list', { name: 'Lieux sur la carte' }).getByRole('button')).toHaveCount(2);

  await placeMenu.selectOption({ label: 'Nigeria — Lagos' });
  // Seules les radios Jazz de Lagos : Lagos Jazz Club, sans Lagos Groove.
  await expect(radioMenu.locator('option')).toHaveCount(1);
  await expect(radioMenu.locator('option')).toContainText('Lagos Jazz Club');
  await page.getByRole('button', { name: 'Écouter' }).click();
}

test.describe('en 1280 × 800', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('membre : thème, lieu, radio, écouter, garder ce moment, sans quitter la page Lieux', async ({ page }, testInfo) => {
    const bar = page.getByRole('region', { name: 'Bandeau de lecture' });
    // Un membre connecté (page.request partage les cookies de la page).
    await registerMember(page.request, 'els86');

    await test.step('ouvrir Elsewhere : l’écran d’entrée, puis la page Lieux', async () => {
      await page.goto('/');
      await passEntryScreen(page);
    });

    await test.step('thème Jazz, Lagos, Lagos Jazz Club, « Écouter » : le bandeau porte tout le lecteur', async () => {
      await listenToLagosJazz(page);
      await expect(bar).toContainText('Lagos Jazz Club');
      await expect(bar).toContainText(/Lagos, Nigeria · \d{1,2} h \d{2} heure locale/);
      // Le titre vient de l'API, qui l'a lu dans le flux (simulé).
      await expect(bar).toContainText('Fela Kuti – Water No Get Enemy');
      await expect(bar.getByText('En direct', { exact: true })).toBeVisible();
      await expect(bar.getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' })).toBeVisible();
      await expect(bar.locator('img.pixel-flag')).toHaveAttribute('data-country-code', 'NG');
      expect((await playedSources(page)).at(-1)).toBe('https://flux.e2e.invalid/lagos-jazz-club');
    });

    await test.step('le bandeau tient dans l’écran : pas de défilement, rien sous lui', async () => {
      expect(await verticalOverflow(page)).toBeLessThanOrEqual(0);
      const picker = await boxOf(page.getByRole('region', { name: 'Lieux en direct' }));
      const box = await boxOf(bar);
      expect(picker.y + picker.height).toBeLessThanOrEqual(box.y);
      // Chaque bouton du bandeau fait au moins 24 × 24 px (WCAG 2.5.8).
      for (const button of await bar.getByRole('button').all()) {
        const size = await boxOf(button);
        expect(size.width).toBeGreaterThanOrEqual(24);
        expect(size.height).toBeGreaterThanOrEqual(24);
      }
      const capture = testInfo.outputPath('els-86-jazz-1280x800.png');
      await page.screenshot({ path: capture });
      await testInfo.attach('capture 1280 × 800', { path: capture, contentType: 'image/png' });
    });

    await test.step('« Garder ce moment » depuis le bandeau : le moment est gardé, on reste sur la page Lieux', async () => {
      await bar.getByRole('button', { name: 'Garder ce moment' }).click();
      await expect(bar.getByText('Moment gardé : Lagos Jazz Club, Lagos.')).toBeAttached();
      await expect(page).toHaveURL(/\/lieux$/);
    });

    await test.step('le moment garde le thème du filtre : « Thème d’entrée : Jazz » dans « Mes moments » (ELS-87)', async () => {
      const nav = page.getByRole('navigation', { name: 'Navigation principale' });
      await nav.getByRole('link', { name: 'Passeport' }).click();
      await page.getByRole('link', { name: 'Tous mes moments' }).click();
      const moments = page.getByRole('list', { name: 'Tous mes moments' }).getByRole('listitem');
      await expect(moments).toHaveCount(1);
      await expect(moments.first()).toContainText('Lagos Jazz Club');
      await expect(moments.first()).toContainText('Thème d’entrée : Jazz');
      // Le bandeau garde la radio pendant la navigation.
      await expect(bar).toContainText('Lagos Jazz Club');
    });

    await test.step('au clavier, l’ordre du bandeau : lecture, radio suivante absente (une seule radio Jazz à Lagos), garder', async () => {
      await bar.getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' }).focus();
      await page.keyboard.press('Tab');
      await expect(bar.getByRole('button', { name: 'Garder ce moment' })).toBeFocused();
    });
  });
});

test.describe('en 1440 × 900', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });

  test('visiteur : « Surprends-moi » dans le thème, puis « Garder ce moment » invite à créer un compte, au-dessus du bandeau', async ({ page }, testInfo) => {
    const bar = page.getByRole('region', { name: 'Bandeau de lecture' });
    await page.goto('/lieux');
    await expect(page.getByRole('button', { name: 'Choisir Lagos, Nigeria' })).toBeVisible();

    await test.step('« Surprends-moi » avec le thème Jazz ne tire qu’une radio Jazz', async () => {
      await page.getByRole('combobox', { name: 'Thème' }).selectOption({ label: 'Jazz' });
      const surprise = page.getByRole('button', { name: 'Surprends-moi' });
      // Le tirage du thème est lu d'avance : le bouton attend, puis est prêt.
      await expect(surprise).not.toHaveAttribute('aria-disabled', 'true');
      await surprise.click();
      await expect.poll(async () => (await playedSources(page)).length).toBe(1);
      expect([
        'https://flux.e2e.invalid/lagos-jazz-club',
        'https://flux.e2e.invalid/lisboa-jazz',
      ]).toContain((await playedSources(page))[0]);
      await expect(bar).toContainText(/Lagos Jazz Club|Lisboa Jazz/);
      // Les menus montrent le tirage, et « Écouter » est prêt à le relancer.
      await expect(page.getByRole('combobox', { name: 'Radio' }).locator('option:checked')).toHaveText(/Lagos Jazz Club|Lisboa Jazz/);
      await expect(page.getByRole('button', { name: 'Écouter' })).toBeEnabled();
    });

    await test.step('« Garder ce moment » sans compte : l’invitation s’ouvre au-dessus du bandeau', async () => {
      await bar.getByRole('button', { name: 'Garder ce moment' }).click();
      const proposal = bar.getByRole('region', { name: 'Créez un compte pour garder ce moment' });
      await expect(proposal).toBeVisible();
      await expect(proposal.getByRole('link', { name: 'Créer un compte' })).toBeVisible();
      const proposalBox = await boxOf(proposal);
      const barBox = await boxOf(page.locator('.player-bar'));
      // Au-dessus du bandeau, entièrement dans l'écran.
      expect(proposalBox.y + proposalBox.height).toBeLessThanOrEqual(barBox.y);
      expect(proposalBox.y).toBeGreaterThanOrEqual(0);
      expect(await verticalOverflow(page)).toBeLessThanOrEqual(0);
      await expect(page).toHaveURL(/\/lieux$/);

      const capture = testInfo.outputPath('els-86-garder-ce-moment-1440x900.png');
      await page.screenshot({ path: capture });
      await testInfo.attach('capture 1440 × 900', { path: capture, contentType: 'image/png' });
    });

    await test.step('« Fermer » retire la bulle et rend le focus à « Garder ce moment »', async () => {
      await bar.getByRole('button', { name: 'Fermer' }).click();
      await expect(bar.getByRole('region', { name: 'Créez un compte pour garder ce moment' })).toHaveCount(0);
      await expect(bar.getByRole('button', { name: 'Garder ce moment' })).toBeFocused();
    });
  });
});

test.describe('plus de page Thèmes sur ordinateur (ELS-87), en 1280 × 800', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('pas d’onglet Thèmes, et /themes/jazz ramène à la page Lieux avec Jazz choisi', async ({ page }) => {
    await page.goto('/themes/jazz');
    await expect(page).toHaveURL(/\/lieux$/);
    await expect(page.getByRole('combobox', { name: 'Thème' }).locator('option:checked')).toHaveText('Jazz');
    await expect(page.getByRole('combobox', { name: 'Lieu' }).locator('option')).toHaveText([
      'Choisir un lieu', 'Nigeria — Lagos', 'Portugal — Lisbonne',
    ]);
    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(nav.getByRole('link')).toHaveText(['Lieux', 'Passeport', 'Compte']);
    await expect(page.locator('a[href^="/themes"]')).toHaveCount(0);

    // /themes seul : la page Lieux, sans thème choisi.
    await page.goto('/themes');
    await expect(page).toHaveURL(/\/lieux$/);
    await expect(page.getByRole('combobox', { name: 'Thème' }).locator('option:checked')).toHaveText('Tous les thèmes');
  });
});

