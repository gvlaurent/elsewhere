// Rôle : la page des lieux de la version ordinateur (ELS-80, ADR-0017) dans
// un vrai navigateur en grand écran (1280 × 800, souris et clavier).
// Preuve attendue :
// - l'écran d'entrée s'affiche à chaque ouverture par « / » (et non plus
//   une fois par séance, comme sur téléphone) ;
// - la carte Atlas (ELS-98) tient dans sa zone sans faire défiler la page,
//   avec un bouton par ville qui a une position, son info-bulle au survol
//   (le détail de la carte est dans carte-atlas.test.js) ;
// - un clic sur Lagos choisit Lagos et lance une de ses radios ;
// - dans la recherche au-dessus de la carte (ELS-99), les flèches
//   parcourent les suggestions sans aucun son, Entrée lance la radio et
//   fait apparaître le lecteur dans la vue Écoute de la colonne passeport
//   (ELS-97) ;
// - plus de menus « Thème », « Lieu », « Radio », ni « Écouter », ni
//   « Surprends-moi » (« Ailleurs » le remplace, ELS-100), ni aucun lien
//   vers le tableau du direct (ELS-86, ADR-0021).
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

// Les adresses de flux demandées par le lecteur depuis le chargement de la
// page (son simulé, voir support/fixtures.js).
function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

test('sur ordinateur : l’entrée à chaque visite, la carte et ses points, la recherche au clavier', async ({ page }) => {
  const search = page.getByRole('combobox', { name: 'Chercher une ville ou une radio' });
  // Le lecteur : la vue Écoute de la colonne passeport (ELS-97).
  const bar = page.getByRole('region', { name: 'En écoute' });

  // Ce test ne lit aucun titre : on coupe la demande du titre en cours.
  // Sinon l'API relèverait en base le titre de la radio jouée, et un test lancé
  // après, qui attend « Titre non transmis par la radio » sur une radio encore jamais
  // écoutée (parcours-principal.test.js), échouerait selon le tirage.
  await page.route('**/api/stations/*/now-playing', (route) => route.abort());

  await test.step('l’écran d’entrée s’affiche à « / », puis à chaque nouvelle ouverture par « / »', async () => {
    await page.goto('/');
    await passEntryScreen(page);
    // Même onglet, nouvelle ouverture : sur téléphone, il ne reviendrait pas.
    // Sur ordinateur, c'est le passeport fermé (ELS-101).
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeVisible();
    await passEntryScreen(page);
  });

  await test.step('la carte est à gauche de la colonne passeport, sous la recherche et les thèmes ; la page ne défile pas', async () => {
    const map = await boxOf(page.locator('.places-map'));
    const searchBox = await boxOf(search);
    // 1280 px moins la colonne passeport (ELS-97) et les marges.
    expect(map.width).toBeGreaterThan(800);
    expect(searchBox.y + searchBox.height).toBeLessThanOrEqual(map.y);
    // Plus de barre « Lieux en direct » sous la carte (ELS-99).
    await expect(page.getByRole('region', { name: 'Lieux en direct' })).toHaveCount(0);
    for (const name of ['Thème', 'Lieu', 'Radio']) {
      await expect(page.getByRole('combobox', { name, exact: true })).toHaveCount(0);
    }
    await expect(page.getByRole('button', { name: 'Surprends-moi' })).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  await test.step('un bouton par ville qui a une position, d’ouest en est ; l’info-bulle au survol', async () => {
    const points = page.getByRole('list', { name: 'Villes en direct sur la carte' }).getByRole('button');
    // Le lieu piégé des tests de sécurité n'a pas de position : pas de point.
    await expect(points).toHaveCount(2);
    await expect(points.nth(0)).toHaveAccessibleName('Lisbonne, Portugal, 2 radios');
    await expect(points.nth(1)).toHaveAccessibleName('Lagos, Nigeria, 3 radios');
    // Un seul arrêt de la touche Tab dans la carte (ELS-98).
    await expect(points.nth(0)).toHaveAttribute('tabindex', '0');
    await expect(points.nth(1)).toHaveAttribute('tabindex', '-1');

    // Le survol lit d'avance les radios de Lagos (ELS-98) : on attend la
    // réponse, pour que le clic suivant lance le son à coup sûr.
    const read = page.waitForResponse((response) => /\/api\/places\/\d+\/stations$/.test(new URL(response.url()).pathname));
    await points.nth(1).hover();
    await expect(page.getByRole('tooltip')).toContainText('Lagos, Nigeria');
    await read;
  });

  await test.step('un clic sur Lagos choisit Lagos et lance une de ses radios', async () => {
    const lagos = page.getByRole('button', { name: 'Lagos, Nigeria, 3 radios' });
    await lagos.click();
    await expect.poll(async () => (await playedSources(page)).length).toBe(1);
    await expect(bar).toContainText('Lagos');
    await expect(lagos).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.move(5, 5);
    await expect(page.locator('.map-point--selected .map-point__button')).toBeVisible();
    // La page n'a pas changé d'adresse.
    await expect(page).toHaveURL(/\/lieux$/);
    // Plus de lien vers le tableau du direct : tout se fait ici (ELS-86).
    await expect(page.getByRole('link', { name: /Voir tout le direct/ })).toHaveCount(0);
  });

  await test.step('recherche : les flèches ne lancent aucun son ; Entrée lance la radio dans la vue Écoute', async () => {
    // Les radios de Lagos sont déjà lues (survol) : la recherche les trouve
    // par leur nom.
    await search.fill('jazz club');
    const listbox = page.getByRole('listbox', { name: 'Suggestions' });
    await expect(listbox.getByRole('option', { name: 'Lagos Jazz Club — Lagos, Nigeria' })).toBeVisible();
    await search.press('ArrowDown');
    await search.press('ArrowDown');
    await search.press('ArrowUp');
    // Toujours le seul son lancé par le clic sur Lagos.
    expect(await playedSources(page)).toHaveLength(1);
    await expect(search).toHaveAttribute('aria-activedescendant', /station/);

    await search.press('Enter');
    await expect(bar).toContainText('Lagos Jazz Club');
    expect((await playedSources(page)).at(-1)).toBe('https://flux.e2e.invalid/lagos-jazz-club');
    await expect(listbox).toHaveCount(0);
    // La radio suivante reste dans le lieu, comme depuis le tableau du direct.
    await expect(bar.getByRole('button', { name: 'Radio suivante' })).toBeVisible();
    // Avec le lecteur, la page ne défile toujours pas.
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
