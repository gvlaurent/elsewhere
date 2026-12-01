// Rôle : tests de sécurité de la session de connexion (ELS-28, ADR-0004).
// Menaces :
// - un script injecté dans la page lit le cookie et vole la session (XSS) ;
// - un autre site déclenche une action en profitant du cookie (CSRF) ;
// - le cookie voyage en clair sur le réseau ;
// - quelqu'un garde une copie du cookie et s'en sert après la déconnexion.
// Preuve attendue : le cookie est HttpOnly, SameSite=Lax et Secure (réglé
// dans api/src/config/session.js : Secure partout, donc aussi en
// production), invisible du JavaScript de la page, et la déconnexion le
// rend inutilisable côté serveur (401).
import { test, expect, registerMember } from '../support/fixtures.js';

test('le cookie de session est HttpOnly, SameSite=Lax, Secure et invisible du JavaScript de la page', async ({ page, context }) => {
  await registerMember(page.request, 'cookie');
  await page.goto('/compte');
  await expect(page.getByRole('heading', { level: 1, name: 'Mon compte' })).toBeVisible();

  const cookies = await context.cookies();
  const session = cookies.find((cookie) => cookie.name === 'elsewhere_session');
  expect(session).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    // Il n'accompagne que les appels à l'API, pas les pages.
    path: '/api',
  });
  // Le jeton est long et aléatoire : 32 octets en base64url (43 caractères).
  expect(session.value).toMatch(/^[\w-]{43}$/);

  // HttpOnly : même le JavaScript de l'application ne voit pas le cookie.
  const visibleToScripts = await page.evaluate(() => document.cookie);
  expect(visibleToScripts).not.toContain('elsewhere_session');
});

test('après la déconnexion, l’ancien cookie ne donne plus accès (401)', async ({ page, context, playwright, baseURL }) => {
  await registerMember(page.request, 'deconnexion');
  const { value: oldToken } = (await context.cookies()).find((cookie) => cookie.name === 'elsewhere_session');

  await page.goto('/compte');
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  // Comme sur ordinateur, retour à l'écoute (ELS-110).
  await expect(page).toHaveURL(/\/lieux$/);

  // Un attaquant qui aurait copié le cookie avant la déconnexion le renvoie
  // depuis un autre client : la session a été supprimée en base.
  const attacker = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Cookie: `elsewhere_session=${oldToken}` },
  });
  for (const path of ['/api/auth/me', '/api/moments', '/api/passport']) {
    const response = await attacker.get(path);
    expect(response.status(), path).toBe(401);
  }
  await attacker.dispose();
});
