// Rôle : la page des lieux de la version ordinateur (ELS-80, ADR-0017) dans
// un vrai navigateur en grand écran (1280 × 800, souris et clavier).
// Preuve attendue :
// - l'écran d'entrée s'affiche à chaque ouverture par « / » (et non plus
//   une fois par séance, comme sur téléphone) ;
// - la carte du monde prend toute la largeur, sans faire défiler la page,
//   avec une antenne-bouton par lieu qui a une position ;
// - un clic sur l'antenne de Lagos choisit Lagos dans le menu « Lieu » ;
// - choisir une radio ne lance aucun son, « Écouter » la lance et fait
//   apparaître la barre de lecture ;
// - « Surprends-moi » lance une radio.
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

test('sur ordinateur : l’entrée à chaque visite, la carte et ses antennes, les menus, « Écouter » et « Surprends-moi »', async ({ page }) => {
  const placeMenu = page.getByRole('combobox', { name: 'Lieu' });
  const radioMenu = page.getByRole('combobox', { name: 'Radio' });
  const bar = page.getByRole('region', { name: 'Mini-lecteur' });

  // Ce test ne lit aucun titre : on coupe la demande du titre en cours.
  // Sinon l'API relèverait en base le titre de la radio jouée (et
  // « Surprends-moi » peut tomber sur n'importe laquelle), et un test lancé
  // après, qui attend « Titre indisponible » sur une radio encore jamais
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

  await test.step('la carte prend toute la largeur du contenu, la page ne défile pas', async () => {
    const map = await boxOf(page.locator('.places-map'));
    const picker = await boxOf(page.getByRole('region', { name: 'Lieux en direct' }));
    expect(map.width).toBeGreaterThan(900);
    // Sa largeur est celle de la barre de choix, posée dessous.
    expect(Math.abs(map.width - picker.width)).toBeLessThanOrEqual(1);
    expect(picker.y).toBeGreaterThanOrEqual(map.y + map.height);
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  await test.step('une antenne par lieu qui a une position, d’ouest en est ; la bulle au survol', async () => {
    const antennas = page.getByRole('list', { name: 'Lieux sur la carte' }).getByRole('button');
    // Le lieu piégé des tests de sécurité n'a pas de position : pas d'antenne.
    await expect(antennas).toHaveCount(2);
    await expect(antennas.nth(0)).toHaveAccessibleName('Choisir Lisbonne, Portugal');
    await expect(antennas.nth(1)).toHaveAccessibleName('Choisir Lagos, Nigeria');
    // La zone cliquable fait au moins 24 × 24 px.
    const lagosBox = await boxOf(antennas.nth(1));
    expect(lagosBox.width).toBeGreaterThanOrEqual(24);
    expect(lagosBox.height).toBeGreaterThanOrEqual(24);

    await antennas.nth(1).hover();
    await expect(page.getByRole('tooltip')).toContainText('Lagos, Nigeria');
  });

  await test.step('un clic sur l’antenne de Lagos choisit Lagos ; le focus passe au menu « Radio »', async () => {
    await page.getByRole('button', { name: 'Choisir Lagos, Nigeria' }).click();
    await expect(placeMenu.locator('option:checked')).toHaveText('Lagos, Nigeria');
    await expect(radioMenu).toBeFocused();
    await expect(page.getByRole('button', { name: 'Choisir Lagos, Nigeria' })).toHaveAttribute('aria-pressed', 'true');
    // La page n'a pas changé d'adresse.
    await expect(page).toHaveURL(/\/lieux$/);
    await expect(page.getByRole('link', { name: 'Voir tout le direct de Lagos' })).toHaveAttribute('href', /^\/lieux\/\d+$/);
  });

  await test.step('choisir une radio ne lance aucun son ; « Écouter » la lance et fait apparaître la barre de lecture', async () => {
    // Le texte de l'option dépend du titre en cours (montré seulement s'il
    // est récent) : on choisit la radio par sa valeur.
    const jazz = radioMenu.locator('option', { hasText: 'Lagos Jazz Club' });
    await radioMenu.selectOption(await jazz.getAttribute('value'));
    // Les flèches du clavier parcourent les options : aucun son non plus.
    await radioMenu.press('ArrowUp');
    await radioMenu.selectOption(await jazz.getAttribute('value'));
    expect(await playedSources(page)).toEqual([]);
    await expect(bar).toHaveCount(0);

    await page.getByRole('button', { name: 'Écouter' }).click();
    await expect(bar).toContainText('Lagos Jazz Club');
    expect((await playedSources(page)).at(-1)).toBe('https://flux.e2e.invalid/lagos-jazz-club');
    // La radio suivante reste dans le lieu, comme depuis le tableau du direct.
    await expect(bar.getByRole('button', { name: 'Radio suivante' })).toBeVisible();
    // Avec la barre de lecture, la page ne défile toujours pas.
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  await test.step('« Surprends-moi » choisit un lieu et une radio, et lance l’écoute', async () => {
    const before = (await playedSources(page)).length;
    // Le bouton attend la lecture d'avance des radios des lieux.
    const surprise = page.getByRole('button', { name: 'Surprends-moi' });
    await expect(surprise).not.toHaveAttribute('aria-disabled', 'true');
    await surprise.click();
    await expect.poll(async () => (await playedSources(page)).length).toBe(before + 1);
    // Les deux menus montrent ce qui a été tiré, et la barre le joue.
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
