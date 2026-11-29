// Rôle : la version ordinateur d'Elsewhere (ELS-79, ADR-0016) dans un vrai
// navigateur en grand écran (1280 × 800, souris et clavier). Au-delà de
// 1024 px de large, la même barre d'onglets devient un menu à gauche, le
// contenu passe en deux colonnes, et le mini-lecteur devient une barre de
// lecture fixe en bas, sur toute la largeur. Depuis ELS-86 (ADR-0021), la
// page Lieux est l'écran unique : la barre devient le bandeau de lecture,
// qui porte tout le lecteur, et l'écran Lecteur n'existe plus sur
// ordinateur (/lecteur ramène à /lieux).
// Preuve attendue : le menu latéral est visible et seul (pas de barre
// d'onglets en bas), le bandeau apparaît pendant l'écoute et ne cache
// jamais le contenu, et le parcours lieu → station → lecture → pause
// → radio suivante marche avec lui, au clavier compris. En dessous de
// 1024 px (fenêtre étroite, ou zoom du navigateur à 200 %), l'interface
// redevient celle du téléphone, sans rien couper.
import { test, expect, passEntryScreen } from '../support/fixtures.js';

const WIDE = { width: 1280, height: 800 };

// Un écran d'ordinateur : pas de toucher, une souris et un clavier.
test.use({ viewport: WIDE, isMobile: false, hasTouch: false });

// La boîte (position et taille, en pixels) d'un élément de la page.
// Reçoit un « locator » Playwright ; renvoie { x, y, width, height }.
async function boxOf(locator) {
  const box = await locator.boundingBox();
  expect(box, 'l’élément doit être affiché').not.toBeNull();
  return box;
}

test('en grand écran : menu à gauche, deux colonnes, barre de lecture en bas, de l’accueil à la pause', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  const bar = page.getByRole('region', { name: 'Bandeau de lecture' });

  await test.step('l’accueil : une seule navigation, en menu latéral, avec le logo et le nom', async () => {
    await page.goto('/');
    // À la souris, la consigne de l'écran d'entrée dit « Cliquez », et
    // non « Touchez » : elle nomme aussi le bouton.
    await expect(page.getByRole('button', { name: 'Cliquez sur l’antenne pour commencer' })).toBeVisible();
    await passEntryScreen(page);
    // Un seul jeu de liens dans la page : la barre d'onglets a changé de
    // forme, elle n'a pas été doublée.
    await expect(page.getByRole('navigation')).toHaveCount(1);
    // Pas d'onglet Thèmes sur ordinateur (ELS-87) : le filtre « Thème » de
    // la page Lieux le remplace.
    await expect(nav.getByRole('link')).toHaveText(['Lieux', 'Passeport', 'Compte']);
    await expect(nav.getByRole('link', { name: 'Lieux' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByText('Elsewhere')).toBeVisible();

    // Collé à gauche, sur toute la hauteur : un menu latéral, et non une
    // barre d'onglets en bas de l'écran.
    const menu = await boxOf(nav);
    expect(menu.x).toBe(0);
    expect(menu.y).toBe(0);
    expect(menu.width).toBeLessThan(320);
    expect(menu.height).toBe(WIDE.height);
  });

  await test.step('les lieux : « Elsewhere » n’est dessiné qu’une fois, dans le menu, mais reste le titre de la page', async () => {
    // Le <h1> existe toujours pour un lecteur d'écran, masqué visuellement
    // (une boîte d'un pixel) : le menu montre déjà le logo et le nom.
    const title = page.getByRole('heading', { level: 1, name: 'Elsewhere' });
    await expect(title).toHaveCount(1);
    expect((await boxOf(title)).width).toBeLessThanOrEqual(1);
    await expect(page.getByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeVisible();
  });

  await test.step('les lieux : la carte du monde en grand, la barre « Lieux en direct » dessous (ELS-80)', async () => {
    const map = await boxOf(page.locator('.places-map'));
    const picker = await boxOf(page.getByRole('region', { name: 'Lieux en direct' }));
    expect(picker.y).toBeGreaterThanOrEqual(map.y + map.height);
    // La carte est grande : plus large que tout l'écran d'un téléphone.
    expect(map.width).toBeGreaterThan(430);
  });

  await test.step('écouter depuis la page Lieux : le bandeau de lecture s’affiche en bas, sur toute la largeur', async () => {
    // Sur ordinateur, tout se fait ici (ELS-86) : le point du lieu, la
    // radio dans le menu, puis « Écouter ».
    await page.getByRole('button', { name: 'Choisir Lagos, Nigeria' }).click();
    const radioMenu = page.getByRole('combobox', { name: 'Radio' });
    // Le texte de l'option dépend du titre en cours : on choisit par valeur.
    const groove = radioMenu.locator('option', { hasText: 'Lagos Groove' });
    await radioMenu.selectOption(await groove.getAttribute('value'));
    await page.getByRole('button', { name: 'Écouter' }).click();
    await expect(bar).toContainText('Lagos Groove');
    await expect(bar).toContainText('Lagos, Nigeria');
    // Le titre vient de l'API, qui l'a lu dans le flux (simulé) : jamais inventé.
    await expect(bar).toContainText('Burna Boy – Last Last');
    // Le bandeau est le lecteur : aucun lien vers un écran Lecteur.
    await expect(bar.getByRole('link')).toHaveCount(0);

    const box = await boxOf(bar);
    expect(box.x).toBe(0);
    expect(box.width).toBe(WIDE.width);
    expect(box.y + box.height).toBe(WIDE.height);
    // Le menu s'arrête au-dessus de la barre : rien ne se chevauche.
    const menu = await boxOf(nav);
    expect(menu.y + menu.height).toBeLessThanOrEqual(box.y);
  });

  await test.step('le contenu ne passe jamais sous le bandeau, et la page ne défile pas', async () => {
    const picker = await boxOf(page.getByRole('region', { name: 'Lieux en direct' }));
    const box = await boxOf(bar);
    expect(picker.y + picker.height).toBeLessThanOrEqual(box.y);
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  await test.step('pause et reprise depuis la barre, au clavier', async () => {
    const pause = bar.getByRole('button', { name: 'Mettre en pause Lagos Groove' });
    await pause.focus();
    await page.keyboard.press('Enter');
    await expect(bar).toContainText('En pause');
    await expect(bar.getByRole('button', { name: 'Écouter Lagos Groove' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(bar).toContainText('Burna Boy – Last Last');
  });

  await test.step('radio suivante depuis la barre : elle reste dans le lieu', async () => {
    // Ordre du tableau : Eko Highlife, Lagos Groove, Lagos Jazz Club.
    await bar.getByRole('button', { name: 'Radio suivante' }).click();
    await expect(bar).toContainText('Lagos Jazz Club');
    const sources = await page.evaluate(() => window.__e2eAudio.sources);
    expect(sources.at(-1)).toBe('https://flux.e2e.invalid/lagos-jazz-club');
  });

  await test.step('/lecteur ramène à la page Lieux, où le bandeau garde la radio en cours', async () => {
    // Navigation interne, sans recharger la page (page.goto rechargerait
    // tout, et la radio avec) : on change l'adresse comme le ferait un lien,
    // puis on prévient React Router par l'événement popstate.
    await page.evaluate(() => {
      window.history.pushState({}, '', '/lecteur');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page).toHaveURL(/\/lieux$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeVisible();
    await expect(bar).toContainText('Lagos Jazz Club');
    await expect(bar.getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' })).toBeVisible();
  });
});

test('au clavier : d’abord le lien d’évitement, puis le menu, puis le contenu', async ({ page }) => {
  await page.goto('/lieux');
  await expect(page.getByRole('button', { name: 'Choisir Lagos, Nigeria' })).toBeVisible();

  // Le lien d'évitement est caché jusqu'à ce qu'il reçoive le focus.
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Aller au contenu' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Lieux' })).toBeFocused();

  // Le lien d'évitement saute le menu : le Tab suivant va dans le contenu.
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  // Les points de la carte sont hors de l'ordre de tabulation (ELS-70,
  // ADR-0019) : le premier arrêt est le menu « Thème » (ELS-86), puis le
  // menu « Lieu », qui offre le même choix que les points.
  await expect(page.getByRole('main').getByRole('combobox', { name: 'Thème' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('main').getByRole('combobox', { name: 'Lieu' })).toBeFocused();
});

test('sous 1024 px de large, ou zoomé à 200 %, l’interface redevient celle du téléphone, sans rien couper', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  await page.goto('/lieux');
  await expect(page.getByRole('button', { name: 'Choisir Lagos, Nigeria' })).toBeVisible();

  // 1024 px : encore la version ordinateur (menu à gauche).
  await page.setViewportSize({ width: 1024, height: 768 });
  expect((await boxOf(nav)).y).toBe(0);

  // 1023 px : la barre d'onglets revient en bas de l'écran.
  await page.setViewportSize({ width: 1023, height: 768 });
  const tabs = await boxOf(nav);
  expect(tabs.y + tabs.height).toBe(768);
  // La page des lieux redevient celle du téléphone : la liste, sans les
  // points de la carte ni les menus (ELS-80).
  await expect(page.getByRole('link', { name: /Lagos, Nigeria/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choisir Lagos, Nigeria' })).toHaveCount(0);

  // Un écran de 1280 × 800 zoomé à 200 % se comporte comme une fenêtre de
  // 640 × 400 : la version téléphone, sans défilement de côté.
  await page.setViewportSize({ width: 640, height: 400 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
  await expect(nav.getByRole('link', { name: 'Compte' })).toBeInViewport();
});
