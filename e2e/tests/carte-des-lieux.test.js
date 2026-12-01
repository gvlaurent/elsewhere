// Rôle : la page des lieux de la version ordinateur (ELS-80, ADR-0017) dans
// un vrai navigateur en grand écran (1280 × 800, souris et clavier).
// Preuve attendue :
// - l'écran d'entrée s'affiche à chaque ouverture par « / » (et non plus
//   une fois par séance, comme sur téléphone) ;
// - la carte du monde prend toute la largeur, sans faire défiler la page,
//   avec un point-bouton par lieu qui a une position, et les ondes animées
//   au survol et sur le lieu choisi (ELS-70, ELS-83, ADR-0019) ;
// - un clic sur le point de Lagos choisit Lagos dans le menu « Lieu » ;
// - choisir une radio ne lance aucun son, « Écouter » la lance et fait
//   apparaître le lecteur dans la vue Écoute de la colonne passeport
//   (ELS-97) ;
// - « Surprends-moi » lance une radio ;
// - plus aucun lien vers le tableau du direct (ELS-86, ADR-0021) :
//   « Écouter » et « Surprends-moi » sont seuls, au centre de leur ligne.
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

test('sur ordinateur : l’entrée à chaque visite, la carte et ses points, les menus, « Écouter » et « Surprends-moi »', async ({ page }) => {
  const placeMenu = page.getByRole('combobox', { name: 'Lieu' });
  const radioMenu = page.getByRole('combobox', { name: 'Radio' });
  // Le lecteur : la vue Écoute de la colonne passeport (ELS-97).
  const bar = page.getByRole('region', { name: 'En écoute' });

  // Ce test ne lit aucun titre : on coupe la demande du titre en cours.
  // Sinon l'API relèverait en base le titre de la radio jouée (et
  // « Surprends-moi » peut tomber sur n'importe laquelle), et un test lancé
  // après, qui attend « Titre non transmis par la radio » sur une radio encore jamais
  // écoutée (parcours-principal.test.js), échouerait selon le tirage.
  await page.route('**/api/stations/*/now-playing', (route) => route.abort());

  await test.step('l’écran d’entrée s’affiche à « / », puis à chaque nouvelle ouverture par « / »', async () => {
    await page.goto('/');
    await passEntryScreen(page);
    // Même onglet, nouvelle ouverture : sur téléphone, il ne reviendrait pas.
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Cliquez sur l’antenne pour commencer' })).toBeVisible();
    await passEntryScreen(page);
  });

  await test.step('la carte prend toute la largeur de sa zone, à gauche de la colonne passeport, la page ne défile pas', async () => {
    const map = await boxOf(page.locator('.places-map'));
    const picker = await boxOf(page.getByRole('region', { name: 'Lieux en direct' }));
    // 1280 px moins la colonne passeport (ELS-97) et les marges.
    expect(map.width).toBeGreaterThan(800);
    // Sa largeur est celle de la barre de choix, posée dessous. On mesure
    // après la fin du zoom d'arrivée, qui laisse des fractions de pixel.
    await expect.poll(async () => {
      const mapBox = await boxOf(page.locator('.places-map'));
      const pickerBox = await boxOf(page.getByRole('region', { name: 'Lieux en direct' }));
      return Math.abs(mapBox.width - pickerBox.width);
    }).toBeLessThanOrEqual(1);
    expect(picker.y).toBeGreaterThanOrEqual(map.y + map.height);
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  await test.step('un point par lieu qui a une position, d’ouest en est, hors de l’ordre de tabulation ; l’animation et la bulle au survol', async () => {
    const dots = page.getByRole('list', { name: 'Lieux sur la carte' }).getByRole('button');
    // Le lieu piégé des tests de sécurité n'a pas de position : pas de point.
    await expect(dots).toHaveCount(2);
    await expect(dots.nth(0)).toHaveAccessibleName('Choisir Lisbonne, Portugal');
    await expect(dots.nth(1)).toHaveAccessibleName('Choisir Lagos, Nigeria');
    // Le menu « Lieu » est le chemin clavier (ADR-0019).
    await expect(dots.nth(1)).toHaveAttribute('tabindex', '-1');
    // Le point fait une case de la carte (1/120 de sa largeur).
    const map = await boxOf(page.locator('.places-map'));
    const lagosBox = await boxOf(dots.nth(1));
    expect(Math.abs(lagosBox.width - map.width / 120)).toBeLessThanOrEqual(1);
    // Aucune animation tant que rien n'est choisi ni survolé.
    await expect(page.locator('.map-dot__signal')).toHaveCount(0);

    await dots.nth(1).hover();
    await expect(page.getByRole('tooltip')).toContainText('Lagos, Nigeria');
    await expect(page.locator('.map-dot__signal')).toHaveCount(1);
  });

  await test.step('un clic sur le point de Lagos choisit Lagos ; le focus passe au menu « Radio »', async () => {
    await page.getByRole('button', { name: 'Choisir Lagos, Nigeria' }).click();
    await expect(placeMenu.locator('option:checked')).toHaveText('Nigeria — Lagos');
    await expect(radioMenu).toBeFocused();
    await expect(page.getByRole('button', { name: 'Choisir Lagos, Nigeria' })).toHaveAttribute('aria-pressed', 'true');
    // L'animation reste sur le lieu choisi quand la souris s'en va.
    await page.mouse.move(5, 5);
    await expect(page.locator('.map-dot--selected .map-dot__signal')).toBeVisible();
    // La page n'a pas changé d'adresse.
    await expect(page).toHaveURL(/\/lieux$/);
    // Plus de lien vers le tableau du direct : tout se fait ici (ELS-86).
    await expect(page.getByRole('link', { name: /Voir tout le direct/ })).toHaveCount(0);
    // « Écouter » et « Surprends-moi » sont centrés dans la barre de choix.
    const picker = await boxOf(page.getByRole('region', { name: 'Lieux en direct' }));
    const listen = await boxOf(page.getByRole('button', { name: 'Écouter' }));
    const surprise = await boxOf(page.getByRole('button', { name: 'Surprends-moi' }));
    const left = listen.x - picker.x;
    const right = picker.x + picker.width - (surprise.x + surprise.width);
    expect(Math.abs(left - right)).toBeLessThanOrEqual(2);
  });

  await test.step('choisir une radio ne lance aucun son ; « Écouter » la lance dans la vue Écoute', async () => {
    // Le texte de l'option dépend du titre en cours (montré seulement s'il
    // est récent) : on choisit la radio par sa valeur.
    const jazz = radioMenu.locator('option', { hasText: 'Lagos Jazz Club' });
    await radioMenu.selectOption(await jazz.getAttribute('value'));
    // Les flèches du clavier parcourent les options : aucun son non plus.
    await radioMenu.press('ArrowUp');
    await radioMenu.selectOption(await jazz.getAttribute('value'));
    expect(await playedSources(page)).toEqual([]);
    await expect(bar).toContainText('Choisis une ville sur la carte pour l’écouter.');

    await page.getByRole('button', { name: 'Écouter' }).click();
    await expect(bar).toContainText('Lagos Jazz Club');
    expect((await playedSources(page)).at(-1)).toBe('https://flux.e2e.invalid/lagos-jazz-club');
    // La radio suivante reste dans le lieu, comme depuis le tableau du direct.
    await expect(bar.getByRole('button', { name: 'Radio suivante' })).toBeVisible();
    // Avec le lecteur, la page ne défile toujours pas.
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  await test.step('« Surprends-moi » choisit un lieu et une radio, et lance l’écoute', async () => {
    const before = (await playedSources(page)).length;
    // Le bouton attend la lecture d'avance d'un tirage de l'API (ELS-70).
    const surprise = page.getByRole('button', { name: 'Surprends-moi' });
    await expect(surprise).not.toHaveAttribute('aria-disabled', 'true');
    await surprise.click();
    await expect.poll(async () => (await playedSources(page)).length).toBe(before + 1);
    // Les deux menus montrent ce qui a été tiré, et la vue Écoute le joue.
    await expect(placeMenu.locator('option:checked')).not.toHaveText('Choisir un lieu');
    // Le menu « Radio » lit le tableau du lieu tiré : il montre un court
    // instant « Chargement des radios… » (valeur vide). On attend la radio
    // au lieu de lire le menu une seule fois (échec intermittent vu le
    // 29/11/2026, ELS-30).
    await expect
      .poll(async () => Number(await radioMenu.locator('option:checked').getAttribute('value')))
      .toBeGreaterThan(0);
    await expect(bar).toBeVisible();
  });
});
