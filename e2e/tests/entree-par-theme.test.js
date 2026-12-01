// Rôle : l'entrée par thème dans un vrai navigateur (ELS-28, F2) : choisir
// un thème, voir ses stations de plusieurs lieux, écouter, puis vérifier
// que « Radio suivante » reste dans le thème (glossaire : liste d'entrée).
// Le jeu de données (support/test-data.js) met deux stations dans le thème
// Jazz, à Lagos et à Lisbonne, et d'autres stations hors du thème.
import { test, expect } from '../support/fixtures.js';

test('un thème montre ses stations, et « Radio suivante » ne quitte jamais le thème', async ({ page }) => {
  await page.goto('/themes');
  // Le nombre compte les radios du thème, tous lieux confondus.
  await page.getByRole('link', { name: 'Jazz · 2' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Jazz' })).toBeVisible();
  const stations = page.getByRole('list', { name: 'Radios du thème Jazz' }).getByRole('listitem');
  // Triées par lieu puis par nom : Lagos avant Lisbonne.
  await expect(stations).toHaveCount(2);
  await expect(stations.nth(0)).toContainText('Lagos Jazz Club');
  await expect(stations.nth(1)).toContainText('Lisboa Jazz');

  await page.getByRole('button', { name: 'Écouter Lagos Jazz Club' }).click();
  // Le lecteur : la vue Écoute du tiroir à mi-hauteur (ELS-110). Derrière,
  // la page du thème reste là.
  const drawer = page.getByRole('region', { name: 'Passeport' });
  await drawer.getByRole('region', { name: 'Mini-lecteur' }).getByRole('button', { name: /^Ouvrir l’écoute/ }).click();
  const listening = drawer.getByRole('region', { name: 'En écoute' });
  await expect(listening.getByText('Lagos Jazz Club', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Jazz' })).toBeVisible();

  const next = listening.getByRole('button', { name: 'Radio suivante' });
  await next.click();
  await expect(listening.getByText('Lisboa Jazz', { exact: true })).toBeVisible();
  await expect(listening.getByText('Miles Davis – So What')).toBeVisible();

  // Après la dernière station du thème, on revient à la première : jamais
  // une station d'un autre thème ou d'un autre lieu (Eko Highlife, Fado…).
  await next.click();
  await expect(listening.getByText('Lagos Jazz Club', { exact: true })).toBeVisible();

  const sources = await page.evaluate(() => window.__e2eAudio.sources);
  expect(sources).toEqual([
    'https://flux.e2e.invalid/lagos-jazz-club',
    'https://flux.e2e.invalid/lisboa-jazz',
    'https://flux.e2e.invalid/lagos-jazz-club',
  ]);
});
