// Rôle : les titres en cours dès l'ouverture d'un lieu (ELS-90, ADR-0023),
// le moment « waouh » d'Aminata, dans un vrai navigateur, sans rien écouter.
// Le jeu de données (support/test-data.js) met à Lisbonne deux radios dont
// le flux simulé annonce un titre : Lisboa Jazz, « donne ses titres »
// (oui), et Fado Alfama, classée « non ».
//
// Pour que la preuve ne dépende pas des autres tests (qui ont pu écouter
// une de ces radios et laisser un titre frais en base), la réponse du
// tableau du direct est relue telle que l'API la donne, puis ses titres
// sont vidés, comme si personne n'avait écouté depuis 5 minutes. Tout le
// reste tourne pour de vrai : l'interface, l'API, la classification, et le
// faux client ICY du serveur de test.
//
// Preuve attendue (ticket) : on ouvre Lisbonne sans rien écouter, et le
// titre simulé de la station « oui » apparaît ; sur ordinateur, il apparaît
// dans le menu « Radio ». Captures : docs/images/els-90-titres-*.png.
import { test, expect, passEntryScreen } from '../support/fixtures.js';

const LISBOA_JAZZ_TITLE = 'Miles Davis – So What';

// Vide les titres de la réponse du tableau du direct de chaque lieu, pour
// partir de l'état « personne n'a écouté ». Reçoit la page ; ne renvoie rien.
async function startWithoutTitles(page) {
  await page.route('**/api/places/*/stations*', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.stations = body.stations.map((station) => ({ ...station, title: null }));
    await route.fulfill({ response, json: body });
  });
}

// Note chaque demande du titre en cours, par adresse. Reçoit la page ;
// renvoie la liste (remplie au fil des demandes).
function recordTitleRequests(page) {
  const asked = [];
  page.on('request', (request) => {
    if (/\/api\/stations\/\d+\/now-playing$/.test(new URL(request.url()).pathname)) asked.push(request.url());
  });
  return asked;
}

test('sur téléphone, on ouvre Lisbonne sans rien écouter : le titre de la radio « oui » apparaît, jamais celui de la « non »', async ({ page }, testInfo) => {
  await startWithoutTitles(page);
  const asked = recordTitleRequests(page);
  await page.goto('/');
  await passEntryScreen(page);

  await page.getByRole('link', { name: /Lisbonne, Portugal/ }).click();

  const list = page.getByRole('list', { name: 'Radios en direct à Lisbonne' });
  const rows = list.getByRole('listitem');
  // Le titre arrive sans recharger, à sa place : l'ordre (par nom) ne bouge pas.
  await expect(rows.filter({ hasText: 'Lisboa Jazz' })).toContainText(LISBOA_JAZZ_TITLE);
  await expect(rows.nth(0)).toContainText('Fado Alfama');
  await expect(rows.nth(1)).toContainText('Lisboa Jazz');
  // Une seule demande de titre : celle de la radio « oui ». La radio
  // « non » n'est jamais demandée, même si son flux a un titre.
  expect(asked).toHaveLength(1);
  // Rien n'a été écouté.
  expect(await page.evaluate(() => window.__e2eAudio.sources)).toEqual([]);

  const capture = testInfo.outputPath('els-90-titres-telephone.png');
  await page.screenshot({ path: capture });
  await testInfo.attach('capture', { path: capture, contentType: 'image/png' });
});

test.describe('sur ordinateur', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('dès le choix de Lisbonne, le menu « Radio » montre le titre de la radio « oui » à côté de son nom', async ({ page }, testInfo) => {
    await startWithoutTitles(page);
    const asked = recordTitleRequests(page);
    await page.goto('/');
    await passEntryScreen(page);

    const radioMenu = page.getByRole('combobox', { name: 'Radio' });
    await page.getByRole('combobox', { name: 'Lieu' }).selectOption({ label: 'Portugal — Lisbonne' });

    await expect(radioMenu.locator('option')).toHaveText(['Fado Alfama', `Lisboa Jazz — ${LISBOA_JAZZ_TITLE}`]);
    expect(asked).toHaveLength(1);
    expect(await page.evaluate(() => window.__e2eAudio.sources)).toEqual([]);

    // Pour la capture, la radio « oui » est choisie : son titre se lit
    // dans le menu fermé.
    await radioMenu.selectOption({ index: 1 });
    const capture = testInfo.outputPath('els-90-titres-ordinateur.png');
    await page.screenshot({ path: capture });
    await testInfo.attach('capture', { path: capture, contentType: 'image/png' });
  });
});
