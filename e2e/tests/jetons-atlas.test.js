// Rôle : les jetons de design de la refonte Atlas (ELS-96) dans un vrai
// navigateur, sur l'interface construite, en grand écran et sur téléphone.
// Preuve attendue :
// - sur téléphone, les écrans actuels ne téléchargent aucune police : les
//   jetons sont posés, mais aucun écran du téléphone ne les emploie encore ;
//   sur ordinateur, la coquille Atlas (ELS-97) les emploie déjà : les
//   polices se chargent dès l'arrivée, depuis Elsewhere lui-même ;
// - dès qu'un texte emploie --police-titre ou --police-texte, les deux
//   polices se chargent, depuis Elsewhere lui-même (jamais un autre site),
//   aux graisses du ticket ;
// - une planche des couleurs et des polices est jointe au rapport (elle a
//   servi à faire docs/images/els-96-planche-jetons-*.png).
import { test, expect, passEntryScreen } from '../support/fixtures.js';

// La planche : un bloc posé par-dessus la page, qui n'emploie que les
// variables des jetons (aucune couleur écrite en dur). Le texte est fixe,
// écrit ici : rien n'est à échapper.
const SPECIMEN_HTML = `
  <div style="background: var(--papier); color: var(--encre); font-family: var(--police-texte); padding: 16px; border: 1px solid var(--trait)">
    <p style="font-family: var(--police-titre); font-weight: 800; font-size: 32px; margin: 0">ELSEWHERE · ATLAS</p>
    <p style="margin: 4px 0; font-weight: 400">Texte sur papier, Libre Franklin 400 : écouter ailleurs, sans formulaire.</p>
    <p style="margin: 4px 0; color: var(--encre-claire); font-weight: 500">Texte secondaire sur papier, Libre Franklin 500.</p>
    <p style="margin: 4px 0; color: var(--tampon-magenta); font-family: var(--police-titre); font-weight: 600; font-size: 22px">KRAKÓW · ville sélectionnée</p>
    <p style="margin: 4px 0; color: var(--pointille-carte)">● ● ● points des terres (jamais du texte)</p>
  </div>
  <div style="background: var(--encre); color: var(--page-passeport); font-family: var(--police-texte); padding: 16px">
    <p style="font-family: var(--police-titre); font-weight: 800; font-size: 28px; margin: 0">PASSEPORT</p>
    <p style="margin: 4px 0; font-weight: 600">Texte de la colonne, Libre Franklin 600.</p>
    <p style="margin: 4px 0; color: var(--texte-colonne-2)">Texte secondaire de la colonne.</p>
    <hr style="border: 0; border-top: 1px solid var(--bordure-colonne)">
    <p style="margin: 4px 0; font-family: var(--police-titre); font-weight: 600; font-size: 20px">
      <span style="color: var(--tampon-rose)">LAGOS</span> ·
      <span style="color: var(--tampon-ciel)">DAKAR</span> ·
      <span style="color: var(--tampon-ocre)">ACCRA</span>
    </p>
    <button type="button" style="background: var(--tampon-rose); color: var(--encre); font: 600 16px var(--police-texte); border: 0; border-radius: 999px; min-height: 44px; padding: 0 20px">Bouton principal</button>
  </div>`;

// Les polices demandées par la page, relevées au fil des requêtes.
// Reçoit la page ; renvoie le tableau (rempli au fur et à mesure) des URL.
function watchFontRequests(page) {
  const urls = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font' || request.url().endsWith('.woff2')) urls.push(request.url());
  });
  return urls;
}

for (const screen of [
  { name: 'ordinateur', usesAtlasFonts: true, use: { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false } },
  // Depuis le tiroir du passeport (ELS-110), le téléphone emploie aussi les
  // polices Atlas : le mini-lecteur du tiroir replié est écrit avec elles.
  { name: 'téléphone', usesAtlasFonts: true, use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
]) {
  test.describe(`jetons Atlas, ${screen.name}`, () => {
    test.use(screen.use);

    test(screen.usesAtlasFonts
      ? 'la coquille Atlas emploie les polices, servies par Elsewhere (ELS-97), puis les deux polices de la planche'
      : 'aucune police téléchargée par les écrans actuels, puis les deux polices servies par Elsewhere', async ({ page, baseURL }, testInfo) => {
      const fontUrls = watchFontRequests(page);
      await page.goto('/');
      await passEntryScreen(page);
      await expect(page).toHaveURL(/\/lieux$/);
      await page.waitForLoadState('networkidle');
      if (screen.usesAtlasFonts) {
        // La coquille de l'ordinateur (marque, titre de la colonne, textes,
        // ELS-97) et le tiroir du téléphone (ELS-110) emploient les jetons
        // de police.
        expect(fontUrls.length).toBeGreaterThan(0);
        for (const url of fontUrls) expect(url.startsWith(`${baseURL}/assets/`), url).toBe(true);
      } else {
        expect(fontUrls, 'les écrans du téléphone n’emploient pas encore les polices Atlas').toEqual([]);
      }

      // Un texte qui emploie les jetons : le navigateur demande alors les
      // polices. document.fonts.load attend qu'elles soient prêtes.
      await page.evaluate((html) => {
        const specimen = document.createElement('section');
        specimen.id = 'els-96-specimen';
        specimen.setAttribute('style', 'position: fixed; inset: 0 auto auto 0; z-index: 9999; width: min(100%, 640px)');
        specimen.innerHTML = html;
        document.body.append(specimen);
      }, SPECIMEN_HTML);
      const loaded = await page.evaluate(async () => {
        await document.fonts.ready;
        return {
          titre600: document.fonts.check('600 20px "Big Shoulders Display"'),
          titre800: document.fonts.check('800 20px "Big Shoulders Display"'),
          texte400: document.fonts.check('400 16px "Libre Franklin"'),
          texte600: document.fonts.check('600 16px "Libre Franklin"'),
          statuses: [...document.fonts].map((face) => `${face.family} ${face.status}`),
        };
      });
      expect(loaded.titre600 && loaded.titre800 && loaded.texte400 && loaded.texte600, loaded.statuses.join(', ')).toBe(true);
      // check() répond « vrai » aussi pour une police que rien ne déclare :
      // on exige en plus que chaque famille ait un fichier réellement chargé.
      expect(loaded.statuses).toContain('Big Shoulders Display loaded');
      expect(loaded.statuses).toContain('Libre Franklin loaded');

      // Toutes les polices viennent de l'adresse de l'interface elle-même.
      expect(fontUrls.length).toBeGreaterThan(0);
      for (const url of fontUrls) expect(url.startsWith(`${baseURL}/assets/`), url).toBe(true);

      const capture = testInfo.outputPath(`els-96-planche-jetons-${screen.use.viewport.width}.png`);
      await page.locator('#els-96-specimen').screenshot({ path: capture });
      await testInfo.attach('planche des jetons', { path: capture, contentType: 'image/png' });
    });
  });
}
