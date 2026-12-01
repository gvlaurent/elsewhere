// Rôle : la recherche et les thèmes au-dessus de la carte de l'ordinateur
// (ELS-99), dans un vrai navigateur, en 1280 × 800 et en 1440 × 900, comparés
// à la maquette docs/design/atlas/ecran-principal.html.
// Preuve attendue :
// - au-dessus de la carte : « Elsewhere » et le champ arrondi sur une
//   ligne, puis les puces de thèmes ; la page ne défile pas ;
// - les puces font au moins 44 px de haut. Depuis ELS-107 (décision du
//   coordinateur, 1er décembre 2026), elles ne défilent plus : quand elles
//   ne tiennent pas à côté du champ, elles passent dessous et vont à la
//   ligne, toutes visibles, quel que soit le nombre de thèmes ;
// - la recherche se manipule au clavier (flèches, Entrée, Échap), et son
//   texte est en 16 px ;
// - un thème sans radio le dit sur la carte, sans aucune ville.
// Les captures (els-99-*.png) sont jointes au rapport et rangées dans
// docs/images/.
import { test, expect, passEntryScreen } from '../support/fixtures.js';

// La boîte (position et taille, en pixels) d'un élément de la page.
// Reçoit un « locator » Playwright ; renvoie { x, y, width, height }.
async function boxOf(locator) {
  const box = await locator.boundingBox();
  expect(box, 'l’élément doit être affiché').not.toBeNull();
  return box;
}

// Le milieu vertical d'une boîte, en pixels.
function middle(box) {
  return box.y + box.height / 2;
}

for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
  test.describe(`recherche et thèmes en ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, isMobile: false, hasTouch: false });

    test('une ligne au-dessus de la carte ; recherche au clavier ; thème sans radio', async ({ page }, testInfo) => {
      // Ce test ne lit aucun titre (voir carte-des-lieux.test.js).
      await page.route('**/api/stations/*/now-playing', (route) => route.abort());
      await page.goto('/');
      await passEntryScreen(page);
      // L'écran arrive en zoom (classe screen--arrive, Layout.jsx) : on
      // attend la fin de l'animation avant de mesurer quoi que ce soit.
      await expect(page.locator('.screen--arrive')).toHaveCount(0);
      const brand = page.locator('.places-desktop__brand');
      const search = page.getByRole('combobox', { name: 'Chercher une ville ou une radio' });
      const chips = page.getByRole('group', { name: 'Thèmes' });
      const suggestions = page.getByRole('listbox', { name: 'Suggestions' });
      // Les onze thèmes de la liste fermée, après « Tout ».
      await expect(chips.getByRole('button')).toHaveCount(12);

      await test.step('« Elsewhere » et le champ sur une ligne, puis les puces, au-dessus de la carte', async () => {
        const brandBox = await boxOf(brand);
        const searchBox = await boxOf(search.locator('..'));
        const chipsBox = await boxOf(chips);
        const map = await boxOf(page.locator('.places-map'));
        expect(brandBox.x + brandBox.width).toBeLessThanOrEqual(searchBox.x);
        expect(Math.abs(middle(brandBox) - middle(searchBox))).toBeLessThanOrEqual(4);
        // Les onze thèmes ne tiennent pas à côté du champ, à 1280 comme à
        // 1440 px : les puces passent dessous (ELS-107).
        expect(chipsBox.y).toBeGreaterThanOrEqual(searchBox.y + searchBox.height);
        expect(chipsBox.x).toBeCloseTo(brandBox.x, 0);
        expect(chipsBox.y + chipsBox.height).toBeLessThanOrEqual(map.y);
        // Le champ arrondi de la maquette : 44 px de haut, 320 px au plus.
        expect(searchBox.height).toBeCloseTo(44, 0);
        expect(searchBox.width).toBeLessThanOrEqual(321);
        // Texte de 16 px : Safari n'agrandit pas la page au focus.
        expect(await search.evaluate((input) => getComputedStyle(input).fontSize)).toBe('16px');
        const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
        expect(overflow).toBeLessThanOrEqual(0);
      });

      await test.step('les puces : 44 px de haut au moins, aucune cachée ni défilante, toutes au-dessus de la carte', async () => {
        // Vrai quel que soit le nombre de thèmes : elles vont à la ligne
        // autant qu'il le faut, au lieu de défiler (ELS-107).
        const map = await boxOf(page.locator('.places-map'));
        const boxes = [];
        for (const chip of await chips.getByRole('button').all()) boxes.push(await boxOf(chip));
        for (const box of boxes) {
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
          expect(box.y + box.height).toBeLessThanOrEqual(map.y);
        }
        const { scrollWidth, clientWidth } = await chips.evaluate((row) => ({
          scrollWidth: row.scrollWidth,
          clientWidth: row.clientWidth,
        }));
        expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
        // « Tout » est la puce active, pleine (encre).
        await expect(chips.getByRole('button', { name: 'Tout' })).toHaveAttribute('aria-pressed', 'true');
      });

      await test.step('recherche : suggestions dès 2 lettres, flèches et Échap au clavier', async () => {
        await search.focus();
        await page.keyboard.type('l');
        await expect(suggestions).toHaveCount(0);
        await page.keyboard.type('ag');
        // Lagos d'abord, puis ses radios, lues d'avance pendant la frappe.
        await expect(suggestions.getByRole('option').first()).toHaveText('Lagos, Nigeria');
        await expect(suggestions.getByRole('option', { name: /— Lagos, Nigeria$/ })).toHaveCount(3);
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await expect(suggestions.getByRole('option', { selected: true })).toHaveCount(1);
        await page.mouse.move(5, 5);
        const capture = testInfo.outputPath(`els-99-recherche-${viewport.width}.png`);
        await page.screenshot({ path: capture });
        await testInfo.attach('capture recherche', { path: capture, contentType: 'image/png' });
        // Échap ferme la liste, puis vide le champ ; aucun son n'est parti.
        await page.keyboard.press('Escape');
        await expect(suggestions).toHaveCount(0);
        await expect(search).toHaveValue('lag');
        await page.keyboard.press('Escape');
        await expect(search).toHaveValue('');
        expect(await page.evaluate(() => window.__e2eAudio.sources)).toEqual([]);
      });

      await test.step('un thème sans radio : le message sur la carte, sans aucune ville ; « Tout » les rend', async () => {
        const salsa = chips.getByRole('button', { name: 'Salsa' });
        await salsa.click();
        await expect(salsa).toHaveAttribute('aria-pressed', 'true');
        await expect(page.getByText('Aucune radio de ce thème en ce moment.')).toBeVisible();
        await expect(page.getByRole('list', { name: 'Villes en direct sur la carte' })).toHaveCount(0);
        const capture = testInfo.outputPath(`els-99-theme-vide-${viewport.width}.png`);
        await page.screenshot({ path: capture });
        await testInfo.attach('capture thème vide', { path: capture, contentType: 'image/png' });

        await chips.getByRole('button', { name: 'Tout' }).click();
        await expect(page.getByRole('list', { name: 'Villes en direct sur la carte' }).getByRole('button')).toHaveCount(2);
      });
    });
  });
}
