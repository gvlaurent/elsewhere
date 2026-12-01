// Rôle : la vue Connexion de la colonne passeport, sur ordinateur, dans un
// vrai navigateur en grand écran (ELS-106, refonte Atlas). Preuve
// attendue : plus de page de connexion séparée ; on crée son passeport
// dans la colonne, la carte toujours à gauche ; changer d'onglet change
// l'adresse ; la radio continue pendant toute l'inscription (aucun flux
// redemandé) ; après le succès, on revient à la vue d'où l'on venait, et
// le bouton rond montre l'initiale de l'e-mail.
import { test, expect } from '../support/fixtures.js';
import { TEST_PASSWORD, uniqueEmail } from '../support/test-data.js';

const WIDE = { width: 1280, height: 800 };

// Un écran d'ordinateur : pas de toucher, une souris et un clavier.
test.use({ viewport: WIDE, isMobile: false, hasTouch: false });

// Les adresses de flux demandées par le lecteur (son simulé, fixtures.js).
function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

test('sur ordinateur, on crée son passeport dans la colonne sans couper la radio', async ({ page }) => {
  const column = page.getByRole('region', { name: 'Passeport' });
  const tabs = column.getByRole('navigation', { name: 'Se connecter ou créer mon passeport' });
  const email = uniqueEmail('colonne');
  let before;

  // Ce test ne lit aucun titre : on coupe la demande du titre en cours,
  // comme carte-des-lieux.test.js. Sinon l'API relèverait en base le titre
  // de Lagos Groove, et parcours-principal.test.js, lancé après, qui attend
  // « Titre non transmis par la radio » sur cette radio jamais écoutée,
  // échouerait.
  await page.route('**/api/stations/*/now-playing', (route) => route.abort());

  await test.step('écouter une radio, puis ouvrir la connexion par le bouton rond', async () => {
    await page.goto('/lieux');
    // Lagos par le menu « Lieu », qui ne lance aucun son : depuis ELS-98,
    // un clic sur la ville de la carte lancerait déjà une de ses radios.
    await page.getByRole('combobox', { name: 'Lieu' }).selectOption({ label: 'Nigeria — Lagos' });
    const radioMenu = page.getByRole('combobox', { name: 'Radio' });
    const groove = radioMenu.locator('option', { hasText: 'Lagos Groove' });
    await radioMenu.selectOption(await groove.getAttribute('value'));
    await page.getByRole('button', { name: 'Écouter' }).click();
    await expect(column.getByRole('button', { name: 'Mettre en pause Lagos Groove' })).toBeVisible();
    before = (await playedSources(page)).length;

    await column.getByRole('link', { name: 'Me connecter' }).click();
    await expect(page).toHaveURL(/\/connexion$/);
    await expect(column.getByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })).toBeVisible();
    // La carte reste à gauche, et le mini-lecteur en bas de la colonne.
    await expect(page.getByRole('region', { name: 'Carte des lieux' })).toBeVisible();
    await expect(column.getByRole('region', { name: 'Mini-lecteur' })).toContainText('Lagos Groove');
  });

  await test.step('l’onglet « Créer mon passeport » change l’adresse', async () => {
    await tabs.getByRole('link', { name: 'Créer mon passeport' }).click();
    await expect(page).toHaveURL(/\/inscription$/);
    await expect(tabs.getByRole('link', { name: 'Créer mon passeport' })).toHaveAttribute('aria-current', 'page');
  });

  await test.step('le consentement est obligatoire, et « Ce qu’on garde » montre le texte complet', async () => {
    await column.getByLabel('E-mail').fill(email);
    await column.getByLabel('Mot de passe').fill(TEST_PASSWORD);
    await column.getByRole('button', { name: 'Créer mon passeport' }).click();
    await expect(column.getByText('Coche la case pour accepter')).toBeVisible();
    await expect(page).toHaveURL(/\/inscription$/);

    await column.getByRole('button', { name: 'Ce qu’on garde' }).click();
    await expect(column.getByText(/conserve mon e-mail et la date de cet accord/)).toBeVisible();
  });

  await test.step('texte déplié et erreur affichée : la vue défile, le mini-lecteur ne couvre jamais le bouton', async () => {
    const view = page.locator('#contenu');
    const submit = column.getByRole('button', { name: 'Créer mon passeport' });
    // La vue défile jusqu'en bas, à l'intérieur de la colonne.
    await view.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await submit.scrollIntoViewIfNeeded();
    const button = await submit.boundingBox();
    const mini = await column.getByRole('region', { name: 'Mini-lecteur' }).boundingBox();
    expect(button.y + button.height).toBeLessThanOrEqual(mini.y);
    // Au centre du bouton, c'est bien le bouton qui reçoit le clic, pas le mini-lecteur.
    const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.textContent, {
      x: button.x + button.width / 2,
      y: button.y + button.height / 2,
    });
    expect(hit).toBe('Créer mon passeport');
  });

  await test.step('inscription réussie : retour à la vue Écoute, la radio n’a pas coupé', async () => {
    await column.getByRole('checkbox').check();
    await column.getByRole('button', { name: 'Créer mon passeport' }).click();
    await expect(page).toHaveURL(/\/lieux$/);
    await expect(column.getByRole('region', { name: 'En écoute' }).getByRole('button', { name: 'Mettre en pause Lagos Groove' })).toBeVisible();
    await expect(column.getByRole('link', { name: 'Mon compte' })).toHaveText(email.charAt(0).toUpperCase());
    // Aucun flux redemandé, un seul élément audio.
    expect((await playedSources(page)).length).toBe(before);
    expect(await page.locator('audio').count()).toBe(1);
  });
});
