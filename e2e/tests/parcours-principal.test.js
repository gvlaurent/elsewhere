// Rôle : le parcours principal d'Elsewhere, d'un bout à l'autre, dans un
// vrai navigateur en écran de téléphone (ELS-28). Depuis ELS-110, tout ce
// qui touche au passeport passe par son tiroir (replié, mi-hauteur, plein
// écran), et « Garder ce moment » est devenu « Tamponner ce moment ». C'est le parcours de
// Julien dans le PRD : écouter sans compte, garder un moment, créer son
// compte sans rien ressaisir, retrouver le moment dans son passeport, puis
// le supprimer et se déconnecter. Tout passe par l'interface, l'API et la
// base jetable : seuls le son et le titre lu dans le flux sont simulés
// (voir support/fixtures.js et servers/start-api.js).
import { test, expect, passEntryScreen } from '../support/fixtures.js';
import { TEST_PASSWORD, uniqueEmail } from '../support/test-data.js';

test('un auditeur écoute sans compte, garde un moment, crée son compte, le retrouve dans son passeport, le supprime et se déconnecte', async ({ page }) => {
  const email = uniqueEmail('julien');

  await test.step('ouvrir l’application : l’écran d’entrée, puis les lieux', async () => {
    await page.goto('/');
    // Au doigt, la consigne dit « Touchez » (« Cliquez sur » à la souris, ELS-79).
    await expect(page.getByRole('button', { name: 'Touchez l’antenne pour commencer' })).toBeVisible();
    await passEntryScreen(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeVisible();
  });

  await test.step('choisir un lieu : le tableau du direct de Lagos', async () => {
    await page.getByRole('link', { name: /Lagos, Nigeria/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Lagos' })).toBeVisible();
    const board = page.getByRole('list', { name: 'Radios en direct à Lagos' });
    await expect(board.getByText('Lagos Groove')).toBeVisible();
    // Personne n'a encore écouté : jamais de faux titre, « Titre non transmis par la radio ».
    await expect(board.getByRole('listitem').filter({ hasText: 'Lagos Groove' })).toContainText('Titre non transmis par la radio');
  });

  // Le tiroir du passeport (ELS-110), collé en bas de l'écran.
  const drawer = page.getByRole('region', { name: 'Passeport' });

  await test.step('écouter une station : le mini-lecteur du tiroir replié s’affiche', async () => {
    await page.getByRole('button', { name: 'Écouter Lagos Groove' }).click();
    const miniPlayer = drawer.getByRole('region', { name: 'Mini-lecteur' });
    await expect(miniPlayer).toContainText('Lagos Groove');
    await expect(miniPlayer).toContainText(/Lagos, \d{1,2} h \d{2}/);
    // Le lecteur a bien demandé le flux de cette station, et pas un autre.
    const sources = await page.evaluate(() => window.__e2eAudio.sources);
    expect(sources).toEqual(['https://flux.e2e.invalid/lagos-groove']);
  });

  await test.step('ouvrir l’écoute à mi-hauteur : ville, état et titre en cours', async () => {
    await drawer.getByRole('region', { name: 'Mini-lecteur' }).getByRole('button', { name: /^Ouvrir l’écoute/ }).click();
    const listening = drawer.getByRole('region', { name: 'En écoute' });
    await expect(listening.getByRole('heading', { level: 2, name: 'Lagos' })).toBeVisible();
    await expect(listening.getByText('En direct', { exact: true })).toBeVisible();
    // Le titre en cours vient de l'API, qui l'a lu dans le flux (simulé).
    await expect(listening.getByText('Burna Boy – Last Last')).toBeVisible();
    await expect(listening.getByRole('button', { name: 'Mettre en pause Lagos Groove' })).toBeVisible();
  });

  await test.step('« Tamponner ce moment » sans compte : le passeport est proposé', async () => {
    await drawer.getByRole('button', { name: 'Tamponner ce moment' }).click();
    await expect(drawer.getByRole('heading', { name: 'Crée ton passeport pour tamponner ce moment' })).toBeVisible();
    await drawer.getByRole('link', { name: 'Crée ton passeport', exact: true }).click();
  });

  await test.step('créer son passeport, consentement coché à la main', async () => {
    await expect(drawer.getByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })).toBeVisible();
    await drawer.getByRole('textbox', { name: 'E-mail' }).fill(email);
    await drawer.getByLabel('Mot de passe', { exact: true }).fill(TEST_PASSWORD);
    const consent = drawer.getByRole('checkbox');
    // Jamais pré-cochée (C2) : c'est l'auditeur qui la coche.
    await expect(consent).not.toBeChecked();
    await consent.check();
    await drawer.getByRole('button', { name: 'Créer mon passeport' }).click();
  });

  await test.step('le moment est tamponné sans rien ressaisir', async () => {
    // Après l'inscription, retour au tableau de Lagos, tiroir à mi-hauteur
    // sur l'Écoute, qui envoie le moment en attente et le confirme.
    await expect(page).toHaveURL(/\/lieux\/\d+$/);
    await expect(drawer.getByRole('button', { name: 'Moment tamponné' })).toBeVisible();
    await expect(drawer.getByText(/^Moment tamponné : .*Lagos Groove/)).toBeAttached();
  });

  await test.step('le moment est dans le passeport, sous son pays', async () => {
    await drawer.getByRole('link', { name: 'Ouvrir tout le passeport' }).click();
    await expect(page).toHaveURL(/\/passeport$/);
    const countries = drawer.getByRole('list', { name: 'Pays de mon passeport' });
    await expect(countries.getByRole('link')).toHaveCount(1);
    await expect(countries.getByRole('link', { name: /Nigeria/ })).toContainText('1 moment');
    await countries.getByRole('link', { name: /Nigeria/ }).click();

    await expect(drawer.getByRole('heading', { level: 1, name: 'Nigeria' })).toBeVisible();
    const moment = drawer.getByRole('list', { name: 'Moments, Nigeria' }).getByRole('listitem');
    await expect(moment).toHaveCount(1);
    await expect(moment).toContainText('Lagos Groove');
    await expect(moment).toContainText('Lagos, Nigeria');
    // Le titre a été gardé : le serveur l'a relu, frais, égal au titre vu.
    await expect(moment).toContainText('Burna Boy – Last Last');
  });

  await test.step('le moment est dans « Mes moments »', async () => {
    // La flèche retour du tiroir revient au passeport.
    await drawer.getByRole('button', { name: 'Retour' }).click();
    await drawer.getByRole('link', { name: 'Tous mes moments' }).click();
    await expect(drawer.getByRole('heading', { level: 1, name: 'Mes moments' })).toBeVisible();
    await expect(drawer.getByRole('list', { name: 'Tous mes moments' }).getByRole('listitem')).toHaveCount(1);
  });

  await test.step('supprimer le moment (« Annuler » possible 5 s, puis suppression)', async () => {
    const deleted = page.waitForResponse(
      (response) => response.request().method() === 'DELETE' && /\/api\/moments\/\d+$/.test(response.url()),
    );
    await drawer.getByRole('button', { name: 'Supprimer le moment de Lagos Groove' }).click();
    await expect(drawer.getByTestId('moment-deletion')).toContainText('Moment supprimé');
    expect((await deleted).status()).toBe(204);
    // Supprimé en base, et pas seulement caché : un rechargement le confirme.
    await page.reload();
    await expect(drawer.getByRole('heading', { level: 1, name: 'Mes moments' })).toBeVisible();
    await expect(drawer.getByRole('list', { name: 'Tous mes moments' })).toHaveCount(0);
  });

  await test.step('se déconnecter : les écrans privés redeviennent fermés', async () => {
    await drawer.getByRole('link', { name: 'Mon compte' }).click();
    await expect(drawer.getByRole('heading', { level: 1, name: 'Mon compte' })).toBeVisible();
    await expect(drawer.getByText(email)).toBeVisible();
    await drawer.getByRole('button', { name: 'Se déconnecter' }).click();
    // Comme sur ordinateur : retour à l'écoute, tiroir replié.
    await expect(page).toHaveURL(/\/lieux$/);
    await expect(drawer.getByRole('button', { name: 'Ouvrir l’écoute' })).toHaveAttribute('aria-expanded', 'false');

    await page.goto('/moments');
    await expect(drawer.getByRole('link', { name: 'Se connecter' })).toBeVisible();
  });
});
