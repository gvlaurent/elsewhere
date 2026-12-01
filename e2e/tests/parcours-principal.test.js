// Rôle : le parcours principal d'Elsewhere, d'un bout à l'autre, dans un
// vrai navigateur en écran de téléphone (ELS-28). C'est le parcours de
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

  await test.step('écouter une station : le mini-lecteur s’affiche', async () => {
    await page.getByRole('button', { name: 'Écouter Lagos Groove' }).click();
    const miniPlayer = page.getByRole('region', { name: 'Mini-lecteur' });
    await expect(miniPlayer).toContainText('Lagos Groove');
    // Le titre en cours vient de l'API, qui l'a lu dans le flux (simulé).
    await expect(miniPlayer).toContainText('Burna Boy – Last Last');
    // Le lecteur a bien demandé le flux de cette station, et pas un autre.
    const sources = await page.evaluate(() => window.__e2eAudio.sources);
    expect(sources).toEqual(['https://flux.e2e.invalid/lagos-groove']);
  });

  await test.step('ouvrir le lecteur : station, état et titre en cours', async () => {
    await page.getByRole('region', { name: 'Mini-lecteur' }).getByRole('link').click();
    await expect(page).toHaveURL(/\/lecteur$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Lagos Groove' })).toBeVisible();
    await expect(page.getByText('En direct', { exact: true })).toBeVisible();
    await expect(page.getByText('Burna Boy – Last Last')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mettre en pause Lagos Groove' })).toBeVisible();
  });

  await test.step('« Garder ce moment » sans compte : le compte est proposé', async () => {
    await page.getByRole('button', { name: 'Garder ce moment' }).click();
    await expect(page.getByRole('heading', { name: 'Créez un compte pour garder ce moment' })).toBeVisible();
    await page.getByRole('link', { name: 'Créer un compte' }).click();
  });

  await test.step('créer un compte, consentement coché à la main', async () => {
    await expect(page.getByRole('heading', { level: 1, name: 'Créer un compte' })).toBeVisible();
    await page.getByRole('textbox', { name: 'E-mail' }).fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(TEST_PASSWORD);
    const consent = page.getByRole('checkbox');
    // Jamais pré-cochée (C2) : c'est l'auditeur qui la coche.
    await expect(consent).not.toBeChecked();
    await consent.check();
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
  });

  await test.step('le moment est gardé sans rien ressaisir', async () => {
    // Après l'inscription, le lecteur s'ouvre et envoie le moment en attente.
    await expect(page).toHaveURL(/\/lecteur$/);
    await expect(page.getByText(/^Moment gardé : .*Lagos Groove/)).toBeVisible();
  });

  await test.step('le moment est dans le passeport, sous son pays', async () => {
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Passeport' }).click();
    const countries = page.getByRole('list', { name: 'Pays de mon passeport' });
    await expect(countries.getByRole('link')).toHaveCount(1);
    await expect(countries.getByRole('link', { name: /Nigeria/ })).toContainText('1 moment');
    await countries.getByRole('link', { name: /Nigeria/ }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Nigeria' })).toBeVisible();
    const moment = page.getByRole('list', { name: 'Moments, Nigeria' }).getByRole('listitem');
    await expect(moment).toHaveCount(1);
    await expect(moment).toContainText('Lagos Groove');
    await expect(moment).toContainText('Lagos, Nigeria');
    // Le titre a été gardé : le serveur l'a relu, frais, égal au titre vu.
    await expect(moment).toContainText('Burna Boy – Last Last');
  });

  await test.step('le moment est dans « Mes moments »', async () => {
    await page.getByRole('link', { name: 'Passeport' }).first().click();
    await page.getByRole('link', { name: 'Tous mes moments' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Mes moments' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Tous mes moments' }).getByRole('listitem')).toHaveCount(1);
  });

  await test.step('supprimer le moment, avec confirmation', async () => {
    await page.getByRole('button', { name: 'Supprimer le moment Lagos Groove' }).click();
    await expect(page.getByText('Supprimer ce moment ? Il ne pourra pas être retrouvé.')).toBeVisible();
    await page.getByRole('button', { name: 'Oui, supprimer' }).click();
    await expect(page.getByText('Aucun moment gardé pour l’instant.')).toBeVisible();
    // Supprimé en base, et pas seulement caché : un rechargement le confirme.
    await page.reload();
    await expect(page.getByText('Aucun moment gardé pour l’instant.')).toBeVisible();
  });

  await test.step('se déconnecter : les écrans privés redeviennent fermés', async () => {
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Compte' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Mon compte' })).toContainText('Mon compte');
    await expect(page.getByText(email)).toBeVisible();
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(page).toHaveURL(/\/connexion$/);

    await page.goto('/moments');
    await expect(page.getByText('Votre passeport est privé.')).toBeVisible();
  });
});
