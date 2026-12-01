// Rôle : tests de sécurité des entrées (ELS-28). Menaces :
// - une donnée mal formée fait planter le serveur, ou sa réponse révèle
//   des détails techniques (pile d'erreur, chemins de fichiers, SQL) utiles
//   à un attaquant ;
// - un identifiant piégé dans l'adresse (« 1;DROP TABLE stations ») atteint
//   la base (injection SQL).
// Preuve attendue : toute donnée invalide est refusée en 400, avec un
// message clair en français et la liste des champs fautifs, sans aucune
// trace technique ; un identifiant non numérique ou piégé est refusé en
// 400 par la validation (api/src/middlewares/validate.js), avant le
// contrôleur, donc avant toute requête sur la ressource visée (lieu,
// station, moment), et les données restent intactes.
// Ce que ce test ne prouve pas : qu'aucune requête SQL ne part. Pour une
// route protégée, la session est d'abord lue en base (requireAuth), avant
// la validation ; c'est une lecture paramétrée de la table des sessions,
// où l'identifiant piégé n'entre pas. Que les données reçues n'entrent
// jamais dans le texte SQL est prouvé côté API (requêtes paramétrées,
// users-repository.test.js).
import { test, expect, registerMember } from '../support/fixtures.js';

// Signes d'une fuite technique dans une réponse : une pile d'appels
// (« at fonction (fichier:ligne) »), un chemin du serveur, un mot du SQL
// ou de PostgreSQL.
const TECHNICAL_LEAK = /stack|\bat \S+ \(|node_modules|\/src\/|\.js:\d+|SELECT|syntax error|postgres/i;

// Vérifie qu'une réponse est un refus 400 propre. Reçoit la réponse
// Playwright ; renvoie le corps lu en JSON.
async function expectCleanRejection(response) {
  expect(response.status()).toBe(400);
  const text = await response.text();
  expect(text).not.toMatch(TECHNICAL_LEAK);
  const body = JSON.parse(text);
  expect(body.error.message).toEqual(expect.any(String));
  return body;
}

test('une inscription invalide est refusée en 400, champ par champ, sans trace technique', async ({ request }) => {
  const response = await request.post('/api/auth/register', {
    data: { email: 'pas-un-email', password: 'court', consent: false },
  });
  const body = await expectCleanRejection(response);
  expect(body.error.message).toBe('Requête invalide');
  expect(body.error.details.map((detail) => detail.field)).toEqual(['email', 'password', 'consent']);
});

test('un JSON mal formé est refusé en 400 avec un message clair', async ({ request }) => {
  const response = await request.post('/api/auth/login', {
    headers: { 'Content-Type': 'application/json' },
    data: '{ "email": ',
  });
  const body = await expectCleanRejection(response);
  expect(body.error.message).toBe('JSON mal formé');
});

test('un identifiant non numérique ou piégé est refusé en 400 avant toute requête sur la ressource, et les données restent intactes', async ({ page }) => {
  const request = page.request;
  // Membre connecté : la suppression d'un moment demande une session, qui
  // est vérifiée avant la validation de l'identifiant.
  await registerMember(request, 'entrees');
  const piege = encodeURIComponent('1;DROP TABLE stations');

  for (const path of [
    '/api/places/abc/stations',
    `/api/places/${piege}/stations`,
    '/api/stations/abc/now-playing',
    `/api/stations/${piege}/now-playing`,
    `/api/themes/${encodeURIComponent('<script>')}/stations`,
    '/api/passport/N1',
  ]) {
    await expectCleanRejection(await request.get(path));
  }
  await expectCleanRejection(await request.delete('/api/moments/abc'));
  await expectCleanRejection(await request.delete(`/api/moments/${piege}`));

  // La table des stations est intacte : le tableau du direct répond toujours.
  const { places } = await (await request.get('/api/places')).json();
  const lagos = places.find((place) => place.name === 'Lagos');
  const board = await (await request.get(`/api/places/${lagos.id}/stations`)).json();
  expect(board.stations.map((station) => station.name)).toContain('Lagos Groove');
});

test('à l’écran, un mot de passe trop court est expliqué sous le champ, sans trace technique', async ({ page }) => {
  await page.goto('/inscription');
  await page.getByRole('textbox', { name: 'E-mail' }).fill('court@exemple.fr');
  await page.getByLabel('Mot de passe', { exact: true }).fill('court');
  await page.getByRole('checkbox').check();
  // La vue Connexion du tiroir (ELS-110) : « Créer mon passeport ».
  await page.getByRole('button', { name: 'Créer mon passeport' }).click();

  const password = page.getByLabel('Mot de passe', { exact: true });
  await expect(password).toHaveAttribute('aria-invalid', 'true');
  await expect(password).toHaveAccessibleDescription(/12/);
  await expect(page.locator('main')).not.toContainText(TECHNICAL_LEAK);
  // Le compte n'a pas été créé : on est toujours sur l'inscription.
  await expect(page).toHaveURL(/\/inscription$/);
});
