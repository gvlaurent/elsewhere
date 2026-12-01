// Rôle : tests de sécurité du contrôle d'accès (ELS-28, ADR-0009).
// Menace : un visiteur sans compte, ou un autre membre, lit ou supprime les
// moments d'un membre, par l'écran ou en appelant l'API directement.
// Preuve attendue :
// - sans compte, le passeport et « Mes moments » ne montrent rien de privé,
//   et l'API répond 401 ;
// - un membre B ne voit jamais le passeport ni les moments d'un membre A,
//   ni à l'écran, ni par l'API : 404, la même réponse qu'un moment qui
//   n'existe pas, pour ne pas révéler qu'il existe ;
// - après ces tentatives, le moment de A est toujours là.
// Chaque membre a son propre contexte de navigateur (ses propres cookies),
// comme deux personnes sur deux téléphones.
import { test, expect, registerMember, keepMomentViaApi } from '../support/fixtures.js';

test('sans compte, le passeport et « Mes moments » ne montrent rien de privé, et l’API répond 401', async ({ page }) => {
  // Sur téléphone, ces vues s'ouvrent dans le tiroir en plein écran
  // (ELS-110) : c'est là qu'on regarde.
  // La vue Passeport d'un visiteur est la même que sur ordinateur : la
  // semaine vide et l'invitation à créer son passeport, sans rien de privé.
  const drawer = page.getByRole('region', { name: 'Passeport' });
  await page.goto('/passeport');
  await expect(drawer.getByRole('link', { name: 'Crée ton passeport pour les garder' })).toBeVisible();
  await expect(drawer.getByRole('list', { name: 'Pays de mon passeport' })).toHaveCount(0);
  for (const path of ['/passeport/NG', '/moments']) {
    await page.goto(path);
    await expect(drawer.getByText('Votre passeport est privé.')).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Se connecter' })).toBeVisible();
    // Aucune liste de pays ni de moments n'est affichée.
    await expect(drawer.getByRole('list')).toHaveCount(0);
  }

  for (const path of ['/api/passport', '/api/passport/NG', '/api/moments']) {
    const response = await page.request.get(path);
    expect(response.status(), path).toBe(401);
    expect((await response.json()).error.message).toBe('Connexion requise');
  }
});

test('un membre B ne voit jamais le passeport ni les moments d’un membre A, ni à l’écran ni par l’API', async ({ browser }) => {
  // Membre A, dans son propre navigateur : il garde un moment à Lagos.
  const contextA = await browser.newContext();
  const pageA = await contextA.newPage();
  await registerMember(pageA.request, 'membre-a');
  const momentOfA = await keepMomentViaApi(pageA.request, 'Lagos Groove');

  // Membre B, dans un autre navigateur.
  const contextB = await browser.newContext();
  const pageB = await contextB.newPage();
  await registerMember(pageB.request, 'membre-b');

  await test.step('à l’écran, B ne voit rien de A', async () => {
    // Les vues du passeport, dans le tiroir en plein écran (ELS-110).
    const drawerB = pageB.getByRole('region', { name: 'Passeport' });
    await pageB.goto('/passeport');
    await expect(drawerB.getByText('Ton passeport est encore vide.')).toBeVisible();
    await pageB.goto('/passeport/NG');
    await expect(drawerB.getByRole('heading', { level: 1, name: 'Pays absent de votre passeport' })).toBeVisible();
    await pageB.goto('/moments');
    await expect(drawerB.getByText('Ton passeport est vierge. Tamponne un moment depuis la vue Écoute.')).toBeVisible();
    await expect(pageB.getByText('Lagos Groove')).toHaveCount(0);
  });

  await test.step('par l’API, B reçoit 404 sur le pays et le moment de A', async () => {
    const passport = await pageB.request.get('/api/passport');
    expect((await passport.json()).countries).toEqual([]);

    const country = await pageB.request.get('/api/passport/NG');
    expect(country.status()).toBe(404);

    const moments = await pageB.request.get('/api/moments');
    expect((await moments.json()).moments).toEqual([]);

    const deletion = await pageB.request.delete(`/api/moments/${momentOfA.id}`);
    expect(deletion.status()).toBe(404);
    expect((await deletion.json()).error.message).toBe('Moment introuvable');
  });

  await test.step('le moment de A est toujours là', async () => {
    const moments = await pageA.request.get('/api/moments');
    expect((await moments.json()).moments.map((moment) => moment.id)).toEqual([momentOfA.id]);
    await pageA.goto('/passeport');
    await expect(pageA.getByRole('list', { name: 'Pays de mon passeport' })).toContainText('Nigeria');
  });

  await contextA.close();
  await contextB.close();
});
