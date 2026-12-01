// Rôle : les contrastes du texte réellement affiché par la refonte Atlas
// (ELS-107), dans un vrai navigateur en 1440 × 900. web/src/atlas-tokens.test.js
// vérifie les couples de jetons sur le papier ; ce test-ci vérifie la page
// telle que le navigateur la peint : chaque texte visible, dans chaque vue
// et dans les états qui changent les couleurs (survol, puce choisie,
// suggestion active, message d'erreur, moment supprimé, tampons), contre le
// fond réel derrière lui. Règle WCAG 1.4.3 : 4,5:1, ou 3:1 pour le texte de
// 24 px et plus (18,66 px en gras). Mesure : support/accessibilite.js.
//
// Une couleur qui échoue fait échouer le test avec le couple, le rapport
// et l'élément en cause : c'est ainsi qu'ELS-107 a trouvé le survol d'une
// ligne de Mes moments (3,7:1, corrigé dans index.css).
import { test, expect, registerMember, waitForBoard } from '../support/fixtures.js';
import { expectReadableText } from '../support/accessibilite.js';

test.describe('ordinateur en 1440 × 900 : chaque texte se lit', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });

  test('couverture, Écoute, carte, recherche, thèmes, Connexion avec erreurs, Passeport, Mes moments, Compte', async ({ page }) => {
    // Plusieurs vues et états : plus de temps que les 60 s par défaut.
    test.setTimeout(120_000);
    const column = page.getByRole('region', { name: 'Passeport' });
    const measured = new Set();
    // Aucun titre lu : l'API garde le titre relevé pendant l'écoute
    // (ADR-0010) dans la base partagée par la série, et la radio jouée par
    // la carte est tirée au hasard. Sans titre, la vue Écoute montre
    // « Titre non transmis par la radio », mesurée aussi.
    await page.route('**/api/stations/*/now-playing', (route) => route.abort());
    // Mesure une zone dans un état, et garde les couples pour le décompte.
    async function check(selector, label) {
      const pairs = await expectReadableText(page, selector, label);
      for (const { pair } of pairs) measured.add(pair);
    }

    await test.step('la couverture (passeport fermé) et la carte, avec l’info-bulle de la ville suggérée', async () => {
      await page.goto('/');
      await expect(column.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeVisible();
      await check('body', 'couverture');
    });

    await test.step('vue Écoute d’un visiteur, puis « Tamponner » sans compte', async () => {
      const lagosBoard = waitForBoard(page, 'Lagos');
      await page.goto('/lieux');
      const lagos = page.getByRole('button', { name: 'Lagos, Nigeria, 3 radios' });
      await lagos.hover();
      await check('.atlas__map', 'info-bulle au survol d’une ville');
      await lagosBoard;
      await lagos.click();
      await expect(column.getByRole('region', { name: 'En écoute' }).getByText('En direct', { exact: true })).toBeVisible();
      await check('body', 'vue Écoute');
      await column.getByRole('button', { name: 'Tamponner ce moment' }).click();
      await expect(column.getByRole('link', { name: 'Crée ton passeport', exact: true })).toBeVisible();
      await check('.passport-column', 'tampon en attente d’un compte');
    });

    await test.step('recherche : suggestions, suggestion active et survolée, aucun résultat', async () => {
      const search = page.getByRole('combobox', { name: 'Chercher une ville ou une radio' });
      await search.fill('la');
      await page.keyboard.press('ArrowDown');
      await page.getByRole('option').nth(1).hover();
      await check('.atlas__map', 'suggestions');
      await search.fill('atlantide');
      await check('.atlas__map', 'aucune suggestion');
      await search.fill('');
    });

    await test.step('thèmes : puce survolée, puce choisie, thème sans radio', async () => {
      const chips = page.getByRole('group', { name: 'Thèmes' });
      await chips.getByRole('button', { name: 'Fado', exact: true }).hover();
      await check('.atlas__map', 'puce survolée');
      await chips.getByRole('button', { name: 'Salsa', exact: true }).click();
      await expect(page.getByText('Aucune radio de ce thème en ce moment.')).toBeVisible();
      await check('.atlas__map', 'thème sans radio');
      await chips.getByRole('button', { name: 'Tout', exact: true }).click();
    });

    await test.step('Connexion et inscription, avec leurs messages d’erreur', async () => {
      await page.goto('/connexion');
      await column.getByRole('button', { name: 'Se connecter' }).click();
      await expect(column.getByRole('alert')).toBeVisible();
      await check('.passport-column', 'connexion avec erreurs');
      await page.goto('/inscription');
      await column.getByRole('button', { name: 'Ce qu’on garde' }).click();
      await column.getByRole('button', { name: 'Créer mon passeport' }).click();
      await expect(column.getByRole('alert')).toBeVisible();
      await check('.passport-column', 'inscription avec erreurs');
    });

    await registerMember(page.request, 'contrastes');

    await test.step('membre : deux tampons, la vue Écoute avec les tampons de la semaine', async () => {
      // Un rechargement vide le cache : les radios de chaque ville sont
      // relues, au survol ; on attend chacune avant de cliquer.
      const boards = { Lisbonne: waitForBoard(page, 'Lisbonne'), Lagos: waitForBoard(page, 'Lagos') };
      await page.goto('/lieux');
      for (const name of ['Lisbonne, Portugal, 2 radios', 'Lagos, Nigeria, 3 radios']) {
        const cityName = name.split(',')[0];
        const city = page.getByRole('button', { name });
        await city.hover();
        await boards[cityName];
        await city.click();
        await expect(column.getByRole('heading', { level: 2, name: cityName })).toBeVisible();
        await expect(column.getByText('En direct', { exact: true })).toBeVisible();
        await column.getByRole('button', { name: 'Tamponner ce moment' }).click();
        await expect(column.getByRole('button', { name: 'Moment tamponné' })).toBeVisible();
      }
      await check('body', 'vue Écoute avec tampons');
    });

    await test.step('Passeport, détail d’un pays, Mes moments (ligne survolée, moment supprimé), Compte, mini-lecteur', async () => {
      await column.getByRole('link', { name: 'Tout le passeport' }).click();
      await expect(column.getByRole('heading', { level: 1, name: 'Passeport' })).toBeVisible();
      await expect(column.getByRole('region', { name: 'Mini-lecteur' })).toBeVisible();
      await check('.passport-column', 'Passeport et mini-lecteur');

      await column.getByRole('link', { name: /Nigeria/ }).first().click();
      await expect(column.getByRole('heading', { level: 1, name: 'Nigeria' })).toBeVisible();
      await check('.passport-column', 'détail d’un pays');

      await page.goto('/moments');
      const rows = column.getByRole('list', { name: 'Tous mes moments' }).getByRole('listitem');
      // Deux tampons, plus le moment en attente du visiteur, parti à
      // l'inscription (ADR-0011) : au moins deux lignes.
      await expect(rows.nth(1)).toBeVisible();
      await column.getByRole('button', { name: /^Réécouter / }).first().hover();
      await check('.passport-column', 'ligne de Mes moments survolée');
      await column.getByRole('button', { name: /^Supprimer le moment de / }).first().hover();
      await check('.passport-column', 'corbeille survolée');
      await column.getByRole('button', { name: /^Supprimer le moment de / }).first().click();
      await expect(column.getByTestId('moment-deletion')).toBeVisible();
      await check('.passport-column', 'moment supprimé');

      await page.goto('/compte');
      await expect(column.getByRole('heading', { level: 1, name: 'Mon compte' })).toBeVisible();
      await column.getByRole('button', { name: 'Se déconnecter' }).hover();
      await check('.passport-column', 'Compte');
    });

    // Le décompte, pour docs/accessibilite.md : combien de couples
    // texte/fond différents la page a réellement peints.
    test.info().annotations.push({ type: 'couples mesurés', description: String(measured.size) });
    expect(measured.size).toBeGreaterThan(20);
  });
});
