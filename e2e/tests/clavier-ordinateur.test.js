// Rôle : le parcours complet de l'ordinateur au clavier seul (ELS-107,
// vérification de la refonte Atlas), dans un vrai navigateur en
// 1280 × 800, puis ce qu'un lecteur d'écran peut lire (noms des boutons,
// des villes, annonces).
//
// Après le chargement de la page, tout passe par page.keyboard : Tab,
// Maj+Tab, Entrée, Espace, les flèches et Échap. Aucun clic. À chaque arrêt
// de la touche Tab, tabTo (support/accessibilite.js) vérifie que le focus
// se voit : un contour d'au moins 2 px, à 3:1 au moins contre son fond
// (WCAG 1.4.11). Atteindre chaque élément visé, en passant par la sortie
// de la page puis en revenant au début, prouve qu'aucune zone ne piège le
// focus.
//
// Le parcours : couverture (passeport fermé) → vue Écoute (pause, lecture)
// → inscription → recherche (Échap, puis une radio) → tamponner → thèmes →
// carte (flèches, Entrée) → tamponner → Mes moments (réécouter, supprimer
// puis annuler) → mini-lecteur → lien d'évitement → Compte → déconnexion
// → connexion.
import { test, expect } from '../support/fixtures.js';
import { TEST_PASSWORD, uniqueEmail } from '../support/test-data.js';
import { expectFocusVisible, focusState, tabTo } from '../support/accessibilite.js';

// Les adresses de flux demandées par le lecteur (son simulé, fixtures.js).
function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

test.describe('ordinateur en 1280 × 800, au clavier seul', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('tout le parcours sans souris : le focus se voit toujours, rien ne le piège, Échap ferme la recherche', async ({ page }, testInfo) => {
    // Un parcours long : plus de temps que les 60 s par défaut.
    test.setTimeout(120_000);
    const email = uniqueEmail('clavier');
    const column = page.getByRole('region', { name: 'Passeport' });
    const listen = column.getByRole('region', { name: 'En écoute' });
    const search = page.getByRole('combobox', { name: 'Chercher une ville ou une radio' });
    const announcer = column.getByTestId('view-announcer');
    const main = page.getByRole('main');
    // Ce test ne lit aucun titre (voir carte-atlas.test.js).
    await page.route('**/api/stations/*/now-playing', (route) => route.abort());

    await page.goto('/');
    await expect(column.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeVisible();

    await test.step('couverture : le lien d’évitement d’abord, puis « Écouter … » ; Entrée lance la radio', async () => {
      await page.keyboard.press('Tab');
      const skip = page.getByRole('link', { name: 'Aller au contenu' });
      await expect(skip).toBeFocused();
      await expectFocusVisible(page);
      const listenButton = column.getByRole('button', { name: /^Écouter .+, \d{1,2} h \d{2}$/ });
      await tabTo(page, listenButton);
      await page.keyboard.press('Enter');
      await expect(listen).toBeVisible();
      // Le focus suit : le bouton lecture/pause de la vue Écoute.
      await expect(listen.locator('.listen-view__toggle')).toBeFocused();
      await expectFocusVisible(page);
      expect(await playedSources(page)).toHaveLength(1);
    });

    await test.step('vue Écoute : Espace met en pause, puis relance', async () => {
      const toggle = listen.locator('.listen-view__toggle');
      await expect(toggle).toHaveAccessibleName(/^Mettre en pause /);
      await page.keyboard.press('Space');
      await expect(toggle).toHaveAccessibleName(/^Écouter /);
      await page.keyboard.press('Space');
      await expect(toggle).toHaveAccessibleName(/^Mettre en pause /);
    });

    await test.step('inscription : le bouton rond, l’onglet « Créer mon passeport », le formulaire, Entrée', async () => {
      await tabTo(page, column.getByRole('link', { name: 'Me connecter' }), { back: true });
      await page.keyboard.press('Enter');
      await expect(column.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(announcer).toHaveText('Connexion');
      await tabTo(page, column.getByRole('link', { name: 'Créer mon passeport' }));
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/inscription$/);
      await tabTo(page, column.getByRole('textbox', { name: 'E-mail' }));
      await page.keyboard.type(email);
      await tabTo(page, column.getByLabel('Mot de passe', { exact: true }));
      await page.keyboard.type(TEST_PASSWORD);
      const consent = column.getByRole('checkbox');
      await tabTo(page, consent);
      await page.keyboard.press('Space');
      await expect(consent).toBeChecked();
      await tabTo(page, column.getByRole('button', { name: 'Créer mon passeport' }));
      await page.keyboard.press('Enter');
      // Retour à la vue de départ, connecté ; le son n'a pas été coupé.
      await expect(column.getByRole('link', { name: 'Mon compte' })).toBeVisible();
      await expect(listen).toBeVisible();
      await expect(listen.locator('.listen-view__toggle')).toHaveAccessibleName(/^Mettre en pause /);
    });

    await test.step('recherche : Échap ferme la liste, puis une radio choisie aux flèches joue', async () => {
      await tabTo(page, search, { back: true, max: 60 });
      await page.keyboard.type('lis');
      await expect(search).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('ArrowDown');
      await expect(search).toHaveAttribute('aria-activedescendant', /.+/);
      await page.keyboard.press('Escape');
      await expect(search).toHaveAttribute('aria-expanded', 'false');
      // Un second Échap vide le champ.
      await page.keyboard.press('Escape');
      await expect(search).toHaveValue('');
      await page.keyboard.type('lisboa');
      await expect(page.getByRole('option', { name: 'Lisboa Jazz — Lisbonne, Portugal' })).toBeVisible();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(listen.getByRole('heading', { level: 2, name: 'Lisbonne' })).toBeVisible();
      await expect.poll(async () => (await playedSources(page)).at(-1)).toBe('https://flux.e2e.invalid/lisboa-jazz');
      // Le focus reste dans la recherche, et se voit.
      await expect(search).toBeFocused();
      await expectFocusVisible(page);
    });

    await test.step('tamponner Lisboa Jazz au clavier', async () => {
      await tabTo(page, listen.getByRole('button', { name: 'Tamponner ce moment' }), { max: 60 });
      await page.keyboard.press('Enter');
      await expect(listen.getByRole('button', { name: 'Moment tamponné' })).toBeVisible();
    });

    await test.step('thèmes : Entrée choisit « Jazz », la carte ne garde que ses villes ; « Tout » revient', async () => {
      const chips = page.getByRole('group', { name: 'Thèmes' });
      const jazz = chips.getByRole('button', { name: 'Jazz', exact: true });
      await tabTo(page, jazz, { back: true, max: 60 });
      await page.keyboard.press('Enter');
      await expect(jazz).toHaveAttribute('aria-pressed', 'true');
      const cities = page.getByRole('list', { name: 'Villes en direct sur la carte' }).getByRole('button');
      await expect(cities).toHaveCount(2);
      await expect(cities.nth(0)).toHaveAccessibleName(/, 1 radio$/);
      const all = chips.getByRole('button', { name: 'Tout', exact: true });
      await tabTo(page, all, { back: true });
      await page.keyboard.press('Space');
      await expect(all).toHaveAttribute('aria-pressed', 'true');
    });

    await test.step('carte : un seul arrêt de Tab, les flèches passent de ville en ville, Entrée joue Lagos', async () => {
      const cities = page.getByRole('list', { name: 'Villes en direct sur la carte' });
      await tabTo(page, cities.locator('button[tabindex="0"]'), { max: 30 });
      const lagos = cities.getByRole('button', { name: 'Lagos, Nigeria, 3 radios' });
      // Les flèches déplacent le focus (et font lire les radios d'avance),
      // sans rien jouer.
      const before = (await playedSources(page)).length;
      for (let step = 0; step < 3 && !(await lagos.evaluate((element) => element === document.activeElement)); step += 1) {
        await page.keyboard.press('ArrowRight');
      }
      await expect(lagos).toBeFocused();
      await expectFocusVisible(page);
      expect(await playedSources(page)).toHaveLength(before);
      // Entrée : le son part dans le geste. Si les radios ne sont pas encore
      // lues, la ville est choisie sans son et la touche suivante joue.
      await expect(async () => {
        await page.keyboard.press('Enter');
        expect((await playedSources(page)).at(-1)).toMatch(/lagos|eko/);
      }).toPass();
      await expect(listen.getByRole('heading', { level: 2, name: 'Lagos' })).toBeVisible();
      await expect(lagos).toBeFocused();
    });

    await test.step('tamponner à Lagos, puis « Tout le passeport » : le focus va à la vue, annoncée', async () => {
      await tabTo(page, listen.getByRole('button', { name: 'Tamponner ce moment' }));
      await page.keyboard.press('Enter');
      await expect(listen.getByRole('button', { name: 'Moment tamponné' })).toBeVisible();
      await tabTo(page, column.getByRole('link', { name: 'Tout le passeport' }));
      await page.keyboard.press('Enter');
      await expect(column.getByRole('heading', { level: 1, name: 'Passeport' })).toBeVisible();
      // Le lien a disparu avec la vue : le focus va à la zone de la vue
      // (contour bleu ciel), et la vue est annoncée.
      await expect(main).toBeFocused();
      await expectFocusVisible(page);
      await expect(announcer).toHaveText('Passeport');
    });

    await test.step('Mes moments : réécouter, supprimer puis annuler, au clavier', async () => {
      await tabTo(page, column.getByRole('link', { name: 'Tous mes moments' }));
      await page.keyboard.press('Enter');
      await expect(column.getByRole('heading', { level: 1, name: 'Mes moments' })).toBeVisible();
      await expect(main).toBeFocused();
      await expect(announcer).toHaveText('Mes moments');
      const rows = column.getByRole('list', { name: 'Tous mes moments' }).getByRole('listitem');
      await expect(rows).toHaveCount(2);

      const replay = column.getByRole('button', { name: /^Réécouter Lisboa Jazz,/ });
      await tabTo(page, replay);
      await expect(async () => {
        await page.keyboard.press('Enter');
        expect((await playedSources(page)).at(-1)).toBe('https://flux.e2e.invalid/lisboa-jazz');
      }).toPass();
      await expect(column.getByRole('region', { name: 'Mini-lecteur' })).toContainText('Lisboa Jazz');

      await tabTo(page, column.getByRole('button', { name: 'Supprimer le moment de Lisboa Jazz' }));
      await page.keyboard.press('Enter');
      await expect(rows).toHaveCount(1);
      const undo = column.getByTestId('moment-deletion').getByRole('button', { name: 'Annuler' });
      await tabTo(page, undo, { back: true });
      await page.keyboard.press('Enter');
      await expect(rows).toHaveCount(2);
      // Le focus revient sur la corbeille de la ligne remise, visible.
      await expect(column.getByRole('button', { name: 'Supprimer le moment de Lisboa Jazz' })).toBeFocused();
      await expectFocusVisible(page);
    });

    await test.step('mini-lecteur : Espace met en pause et relance, sans quitter la vue', async () => {
      const mini = column.getByRole('region', { name: 'Mini-lecteur' });
      const toggle = mini.getByRole('button', { name: 'Mettre en pause Lisboa Jazz' });
      await tabTo(page, toggle);
      await page.keyboard.press('Space');
      await expect(mini.getByRole('button', { name: 'Écouter Lisboa Jazz' })).toBeFocused();
      await page.keyboard.press('Space');
      await expect(mini.getByRole('button', { name: 'Mettre en pause Lisboa Jazz' })).toBeFocused();
      await expect(page).toHaveURL(/\/moments$/);
    });

    await test.step('rien ne piège le focus : après le mini-lecteur, on sort de la page et on revient au lien d’évitement', async () => {
      const skip = page.getByRole('link', { name: 'Aller au contenu' });
      await tabTo(page, skip, { max: 10 });
      await page.keyboard.press('Enter');
      // Le lien d'évitement mène à la vue de la colonne, entourée au clavier.
      await expect(main).toBeFocused();
      await expectFocusVisible(page);
      const capture = testInfo.outputPath('els-107-focus-vue-1280x800.png');
      await page.screenshot({ path: capture });
      await testInfo.attach('focus sur la vue après le lien d’évitement', { path: capture, contentType: 'image/png' });
    });

    await test.step('Compte : le bouton rond garde le focus, la vue est annoncée ; « Se déconnecter » mène à l’Écoute', async () => {
      const avatar = column.getByRole('link', { name: 'Mon compte' });
      await tabTo(page, avatar, { back: true });
      await page.keyboard.press('Enter');
      await expect(column.getByRole('heading', { level: 1, name: 'Mon compte' })).toBeVisible();
      await expect(avatar).toBeFocused();
      await expect(announcer).toHaveText('Mon compte');
      await expect(column.getByText(email)).toBeVisible();

      await tabTo(page, column.getByRole('button', { name: 'Se déconnecter' }));
      await page.keyboard.press('Enter');
      await expect(column.getByRole('link', { name: 'Me connecter' })).toBeVisible();
      await expect(listen).toBeVisible();
      await expect(main).toBeFocused();
      await expectFocusVisible(page);
      // Se déconnecter ne coupe pas le son.
      await expect(listen.getByRole('button', { name: 'Mettre en pause Lisboa Jazz' })).toBeVisible();
    });

    await test.step('connexion au clavier : e-mail, mot de passe, Entrée', async () => {
      await tabTo(page, column.getByRole('link', { name: 'Me connecter' }), { back: true });
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/connexion$/);
      await tabTo(page, column.getByRole('textbox', { name: 'E-mail' }));
      await page.keyboard.type(email);
      await page.keyboard.press('Tab');
      await expect(column.getByLabel('Mot de passe', { exact: true })).toBeFocused();
      await page.keyboard.type(TEST_PASSWORD);
      await page.keyboard.press('Enter');
      await expect(column.getByRole('link', { name: 'Mon compte' })).toBeVisible();
      await expect(listen).toBeVisible();
      // Le focus n'est pas perdu sur la page entière.
      expect((await focusState(page)).inPage).toBe(true);
    });
  });

  test('ce qu’un lecteur d’écran lit : chaque bouton et lien a un nom, chaque ville aussi, le titre en cours et son absence', async ({ page }) => {
    const column = page.getByRole('region', { name: 'Passeport' });
    const listen = column.getByRole('region', { name: 'En écoute' });
    // Eko Highlife ne transmet aucun titre : jamais de faux titre.
    await page.goto('/lieux');
    await expect(listen).toBeVisible();

    await test.step('les villes de la carte : « ville, pays, nombre de radios »', async () => {
      const cities = page.getByRole('list', { name: 'Villes en direct sur la carte' }).getByRole('button');
      await expect(cities).toHaveCount(2);
      for (const city of await cities.all()) {
        await expect(city).toHaveAccessibleName(/^[^,]+, [^,]+, \d+ radios?$/);
      }
    });

    await test.step('une radio sans titre : « Titre non transmis par la radio » se lit dans la vue Écoute', async () => {
      // Par la recherche, au clavier : « lagos » fait lire ses radios
      // d'avance, puis « eko » propose Eko Highlife. Pas par la carte, qui
      // tirerait une radio de Lagos au hasard, dont l'API garderait le titre
      // (voir l'étape suivante).
      const search = page.getByRole('combobox', { name: 'Chercher une ville ou une radio' });
      await search.focus();
      await page.keyboard.type('lagos');
      await expect(page.getByRole('option', { name: 'Eko Highlife — Lagos, Nigeria' })).toBeVisible();
      await search.fill('');
      await page.keyboard.type('eko');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(listen.getByText('Eko Highlife', { exact: true })).toBeVisible();
      await expect(listen).toContainText('Titre non transmis par la radio');
      await expect(listen.getByText('Titre indisponible')).toHaveCount(0);
      // L'état du lecteur est une zone annoncée (role="status").
      await expect(listen.getByRole('status').filter({ hasText: 'En direct' })).toBeVisible();
    });

    await test.step('un titre transmis se lit aussi', async () => {
      // Lisboa Jazz, dont le titre se montre déjà dès l'ouverture (ELS-90) :
      // l'API garde le titre relevé pendant l'écoute (ADR-0010), dans la
      // base partagée par toute la série ; une autre radio fausserait
      // parcours-principal.test.js, qui attend Lagos Groove sans titre.
      const search = page.getByRole('combobox', { name: 'Chercher une ville ou une radio' });
      await search.focus();
      await page.keyboard.type('lisbonne');
      await expect(page.getByRole('option', { name: 'Lisboa Jazz — Lisbonne, Portugal' })).toBeVisible();
      await search.fill('');
      await page.keyboard.type('lisboa');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(listen).toContainText('Miles Davis – So What');
    });

    await test.step('aucun bouton, lien ou champ sans nom, dans chaque vue', async () => {
      // L'arbre d'accessibilité de Playwright (ariaSnapshot) : un élément
      // sans nom s'y écrit « - button » sans texte entre guillemets.
      const unnamed = /^\s*- (button|link|textbox|combobox|checkbox|searchbox)(\s*\[[^\]]*\])?:?\s*$/m;
      for (const path of ['/lieux', '/passeport', '/moments', '/connexion', '/inscription']) {
        await page.goto(path);
        await expect(column.getByRole('heading', { level: 1 })).toBeAttached();
        await expect(column.getByText('Chargement…')).toHaveCount(0);
        const tree = await page.locator('.atlas').ariaSnapshot();
        expect(tree, `élément sans nom sur ${path}`).not.toMatch(unnamed);
      }
    });
  });
});
