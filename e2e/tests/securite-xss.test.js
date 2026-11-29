// Rôle : tests de sécurité contre l'injection de script (XSS, ELS-28).
// Menace : un nom de station, de lieu ou de pays, ou un titre lu dans un
// flux, vient de l'extérieur (annuaire Radio Browser, serveurs des radios).
// Un pirate peut y glisser du HTML qui lance un script dans la page de
// l'auditeur, pour voler sa session ou agir à sa place.
// Preuve attendue : ces textes s'affichent tels quels, comme du texte, sur
// chaque écran qui les montre, sans qu'aucun script ne s'exécute (aucune
// boîte de dialogue) ni qu'aucun élément HTML ne soit créé.
//
// Pourquoi ça tient : React écrit toujours les données comme du texte
// (textContent), jamais comme du HTML ; le code d'Elsewhere n'utilise
// jamais dangerouslySetInnerHTML. Ce test le vérifie dans un vrai navigateur.
import { test, expect, registerMember } from '../support/fixtures.js';
import { XSS } from '../support/test-data.js';

// Vérifie que la page n'a créé aucun élément à partir des textes piégés.
// Reçoit la page et la liste des boîtes de dialogue ouvertes ; ne renvoie
// rien, échoue sinon. Les seules images <img> de l'application sont ses
// illustrations en pixel art (ELS-78, components/PixelArt.jsx), chacune
// avec sa classe : toute autre image dans la page viendrait d'une
// injection. Le seul <script> légitime est celui de l'application, dans <head>.
const OWN_IMAGES = ['world-map', 'pixel-antenna', 'pixel-flag', 'wave-logo', 'antenna-island'];
const FOREIGN_IMAGES = `img${OWN_IMAGES.map((name) => `:not(.${name})`).join('')}`;

async function expectNothingInjected(page, dialogs) {
  await expect(page.locator(FOREIGN_IMAGES)).toHaveCount(0);
  await expect(page.locator('body script')).toHaveCount(0);
  expect(dialogs, 'aucun script injecté ne doit ouvrir de boîte de dialogue').toEqual([]);
  // Un texte piégé très long, sans espace, ne doit pas non plus élargir la
  // page au-delà de l'écran de 390 px (défaut trouvé et corrigé par ELS-28
  // dans web/src/index.css).
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageWidth, 'la page ne déborde pas de l’écran').toBeLessThanOrEqual(390);
}

test('un nom de station, de lieu ou de pays et un titre piégés s’affichent comme du texte, sans exécuter de script, du tableau du direct au passeport', async ({ page }) => {
  // Toute boîte de dialogue (alert) prouverait qu'un script injecté a tourné.
  const dialogs = [];
  page.on('dialog', async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  // Un membre connecté, pour garder le moment et ouvrir son passeport.
  await registerMember(page.request, 'xss');

  await test.step('liste des lieux', async () => {
    await page.goto('/lieux');
    await expect(page.getByText(`${XSS.placeName}, ${XSS.countryName}`)).toBeVisible();
    await expectNothingInjected(page, dialogs);
  });

  await test.step('tableau du direct', async () => {
    await page.getByRole('link', { name: /Accra/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(XSS.placeName);
    await expect(page.getByText(XSS.stationName, { exact: true })).toBeVisible();
    await expectNothingInjected(page, dialogs);
  });

  await test.step('lecteur, avec le titre piégé lu dans le flux', async () => {
    await page.getByRole('button', { name: `Écouter ${XSS.stationName}` }).click();
    await page.getByRole('region', { name: 'Mini-lecteur' }).getByRole('link').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(XSS.stationName);
    await expect(page.getByText(XSS.keptTitle)).toBeVisible();
    await expectNothingInjected(page, dialogs);
  });

  await test.step('passeport, pays et moment gardé avec ce titre', async () => {
    await page.getByRole('button', { name: 'Garder ce moment' }).click();
    await expect(page.getByText(/^Moment gardé/)).toBeVisible();

    await page.goto('/passeport');
    const country = page.getByRole('list', { name: 'Pays de mon passeport' }).getByRole('link');
    await expect(country).toContainText(XSS.countryName);
    await expectNothingInjected(page, dialogs);

    await country.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(XSS.countryName);
    const moment = page.getByRole('listitem').filter({ hasText: XSS.stationName });
    await expect(moment).toContainText(XSS.placeName);
    await expect(moment).toContainText(XSS.keptTitle);
    await expectNothingInjected(page, dialogs);
  });

  await test.step('« Mes moments »', async () => {
    await page.goto('/moments');
    const moment = page.getByRole('list', { name: 'Tous mes moments' }).getByRole('listitem');
    await expect(moment).toContainText(XSS.stationName);
    await expect(moment).toContainText(XSS.keptTitle);
    await expectNothingInjected(page, dialogs);
  });
});
