// Rôle : choisir, écouter et garder un moment sur ordinateur (ELS-86,
// ADR-0021), dans un vrai navigateur en grand écran (souris et clavier).
// Depuis la refonte Atlas (ELS-97), le lecteur est dans la vue Écoute de la
// colonne passeport, à droite de la carte, et non plus dans un bandeau en
// bas de l'écran.
// Preuve attendue : on choisit un thème (puces au-dessus de la carte,
// ELS-99), une radio dans la recherche, on écoute et on garde un moment
// sans quitter /lieux. La vue Écoute porte tout le lecteur (titre récent,
// commandes, état, « Tamponner ce moment », qui est l'action « Garder ce
// moment », ELS-100) et tient en 1280 × 800 et en 1440 × 900 sans faire
// défiler la page. Le thème restreint la recherche et reste actif quand on
// change de ville ; le moment gardé l'enregistre (ELS-87).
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

// La puce d'un thème, au-dessus de la carte (ELS-99). Reçoit la page et
// le nom ; renvoie le bouton.
function themeChip(page, name) {
  return page.getByRole('group', { name: 'Thèmes' }).getByRole('button', { name, exact: true });
}

// Choisit la puce Jazz, cherche « lagos », puis lance la seule radio Jazz
// de Lagos depuis les suggestions. Reçoit la page ; ne renvoie rien.
async function listenToLagosJazz(page) {
  await themeChip(page, 'Jazz').click();
  await expect(themeChip(page, 'Jazz')).toHaveAttribute('aria-pressed', 'true');
  // Les deux villes du jeu de données ont une radio Jazz : elles restent.
  await expect(page.getByRole('list', { name: 'Villes en direct sur la carte' }).getByRole('button')).toHaveCount(2);

  await page.getByRole('combobox', { name: 'Chercher une ville ou une radio' }).fill('lagos');
  const suggestions = page.getByRole('listbox', { name: 'Suggestions' }).getByRole('option');
  // Seules les radios Jazz de Lagos : Lagos Jazz Club, sans Lagos Groove.
  await expect(suggestions).toHaveText(['Lagos, Nigeria', 'Lagos Jazz Club — Lagos, Nigeria']);
  await suggestions.nth(1).click();
}

test.describe('en 1280 × 800', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('membre : thème, lieu, radio, écouter, garder ce moment, sans quitter /lieux', async ({ page }, testInfo) => {
    const column = page.getByRole('region', { name: 'Passeport' });
    const bar = column.getByRole('region', { name: 'En écoute' });
    // Un membre connecté (page.request partage les cookies de la page).
    await registerMember(page.request, 'els86');

    await test.step('ouvrir Elsewhere : l’écran d’entrée, puis la page Lieux', async () => {
      await page.goto('/');
      await passEntryScreen(page);
    });

    await test.step('puce Jazz, recherche « lagos », Lagos Jazz Club : la vue Écoute porte tout le lecteur', async () => {
      await listenToLagosJazz(page);
      await expect(bar).toContainText('Lagos Jazz Club');
      await expect(bar).toContainText(/Nigeria, \d{1,2} h \d{2}/);
      // Le titre vient de l'API, qui l'a lu dans le flux (simulé).
      await expect(bar).toContainText('Fela Kuti – Water No Get Enemy');
      await expect(bar.getByText('En direct', { exact: true })).toBeVisible();
      await expect(bar.getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' })).toBeVisible();
      await expect(bar.locator('img.pixel-flag')).toHaveAttribute('data-country-code', 'NG');
      expect((await playedSources(page)).at(-1)).toBe('https://flux.e2e.invalid/lagos-jazz-club');
    });

    await test.step('tout tient dans l’écran : pas de défilement, la colonne à droite de la carte', async () => {
      expect(await verticalOverflow(page)).toBeLessThanOrEqual(0);
      const map = await boxOf(page.locator('.places-map'));
      const box = await boxOf(column);
      expect(map.x + map.width).toBeLessThanOrEqual(box.x);
      // Chaque bouton de la vue Écoute fait au moins 44 × 44 px.
      for (const button of await bar.getByRole('button').all()) {
        const size = await boxOf(button);
        expect(size.width).toBeGreaterThanOrEqual(44);
        expect(size.height).toBeGreaterThanOrEqual(44);
      }
      const capture = testInfo.outputPath('els-97-jazz-1280x800.png');
      await page.screenshot({ path: capture });
      await testInfo.attach('capture 1280 × 800', { path: capture, contentType: 'image/png' });
    });

    await test.step('« Tamponner ce moment » depuis la vue Écoute : le moment est gardé, on reste sur /lieux', async () => {
      await bar.getByRole('button', { name: 'Tamponner ce moment' }).click();
      await expect(bar.getByText('Moment tamponné : Lagos Jazz Club, Lagos.')).toBeAttached();
      await expect(page).toHaveURL(/\/lieux$/);
    });

    await test.step('le moment garde le thème du filtre (ELS-87), et il est dans « Mes moments »', async () => {
      // La ligne de la vue Mes moments (ELS-104) ne montre plus le thème :
      // c'est l'API qui dit qu'il a été gardé.
      const { moments: kept } = await (await page.request.get('/api/moments')).json();
      expect(kept.map((moment) => [moment.stationName, moment.themeName])).toEqual([['Lagos Jazz Club', 'Jazz']]);
      await bar.getByRole('link', { name: 'Tout le passeport' }).click();
      await page.getByRole('link', { name: 'Tous mes moments' }).click();
      const moments = page.getByRole('list', { name: 'Tous mes moments' }).getByRole('listitem');
      await expect(moments).toHaveCount(1);
      await expect(moments.first()).toContainText('Lagos Jazz Club');
      // Le mini-lecteur de la colonne garde la radio pendant la navigation.
      await expect(column.getByRole('region', { name: 'Mini-lecteur' })).toContainText('Lagos Jazz Club');
      await column.getByRole('link', { name: 'Retour au passeport' }).click();
      await column.getByRole('link', { name: 'Retour à l’écoute' }).click();
    });

    await test.step('au clavier, l’ordre de la vue Écoute : lecture, radio suivante absente (une seule radio Jazz à Lagos), « Ailleurs », puis le tampon', async () => {
      await bar.getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' }).focus();
      await page.keyboard.press('Tab');
      await expect(bar.getByRole('button', { name: 'Ailleurs' })).toBeFocused();
      await page.keyboard.press('Tab');
      // Déjà tamponné plus haut : le bouton le dit (ELS-100).
      await expect(bar.getByRole('button', { name: 'Moment tamponné' })).toBeFocused();
    });
  });
});

test.describe('en 1440 × 900', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });

  test('visiteur : le thème Jazz reste actif d’une ville à l’autre, puis « Tamponner ce moment » invite à créer un compte', async ({ page }, testInfo) => {
    const bar = page.getByRole('region', { name: 'En écoute' });
    await page.goto('/lieux');
    await expect(page.getByRole('button', { name: 'Lagos, Nigeria, 3 radios' })).toBeVisible();

    await test.step('Jazz, puis Lisbonne puis Lagos sur la carte : chaque clic joue la radio Jazz de la ville, le thème reste', async () => {
      await themeChip(page, 'Jazz').click();
      // Dans le thème, Lisbonne et Lagos n'ont qu'une radio Jazz chacune.
      const lisbon = page.getByRole('button', { name: 'Lisbonne, Portugal, 1 radio' });
      const lagos = page.getByRole('button', { name: 'Lagos, Nigeria, 1 radio' });
      for (const [city, source] of [
        [lisbon, 'https://flux.e2e.invalid/lisboa-jazz'],
        [lagos, 'https://flux.e2e.invalid/lagos-jazz-club'],
      ]) {
        // Le survol lit les radios d'avance ; le clic joue pendant le geste.
        const read = page.waitForResponse((response) => /\/api\/places\/\d+\/stations\?theme=jazz$/.test(response.url()));
        await city.hover();
        await read;
        await city.click();
        await expect.poll(async () => (await playedSources(page)).at(-1)).toBe(source);
        await expect(themeChip(page, 'Jazz')).toHaveAttribute('aria-pressed', 'true');
      }
      await expect(bar).toContainText('Lagos Jazz Club');
    });

    await test.step('« Tamponner ce moment » sans compte : l’invitation s’ouvre dans la vue Écoute', async () => {
      await bar.getByRole('button', { name: 'Tamponner ce moment' }).click();
      const proposal = bar.getByRole('region', { name: 'Crée ton passeport pour tamponner ce moment' });
      await expect(proposal).toBeVisible();
      await expect(proposal.getByRole('link', { name: 'Crée ton passeport' })).toBeVisible();
      // Dans la colonne, qui défile à l'intérieur : la page, elle, ne
      // défile pas.
      await proposal.getByRole('link', { name: 'Crée ton passeport' }).scrollIntoViewIfNeeded();
      await expect(proposal.getByRole('link', { name: 'Crée ton passeport' })).toBeInViewport();
      expect(await verticalOverflow(page)).toBeLessThanOrEqual(0);
      await expect(page).toHaveURL(/\/lieux$/);

      const capture = testInfo.outputPath('els-97-garder-ce-moment-1440x900.png');
      await page.screenshot({ path: capture });
      await testInfo.attach('capture 1440 × 900', { path: capture, contentType: 'image/png' });
    });
  });
});

test.describe('plus de page Thèmes sur ordinateur (ELS-87), en 1280 × 800', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('pas d’onglets, et /themes/jazz ramène à /lieux avec Jazz choisi', async ({ page }) => {
    await page.goto('/themes/jazz');
    await expect(page).toHaveURL(/\/lieux$/);
    await expect(themeChip(page, 'Jazz')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Lagos, Nigeria, 1 radio' })).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await expect(page.locator('a[href^="/themes"]')).toHaveCount(0);

    // /themes seul : la page Lieux, sans thème choisi.
    await page.goto('/themes');
    await expect(page).toHaveURL(/\/lieux$/);
    await expect(themeChip(page, 'Tout')).toHaveAttribute('aria-pressed', 'true');
  });
});

