// Rôle : la vue Compte de la colonne passeport, dans un vrai navigateur en
// grand écran (ELS-105, refonte Atlas). Un membre dont l'e-mail fait une
// soixantaine de caractères écoute une radio, ouvre son compte par le
// bouton rond (qui prend l'anneau rose), y lit sa page d'identité tirée de
// l'API (titulaire, date d'inscription, nombre de tampons, consentement),
// puis se déconnecte : la colonne passe sur Écoute, le bouton rond devient
// la silhouette, et le son continue sans nouveau flux.
// Captures jointes au rapport, à 1280 et 1440 px de large
// (docs/images/els-105-compte-*.png).
import { test, expect, passEntryScreen, keepMomentViaApi, registerMember } from '../support/fixtures.js';

// Un écran d'ordinateur : pas de toucher, une souris et un clavier.
test.use({ isMobile: false, hasTouch: false });

// Les adresses de flux demandées par le lecteur (son simulé, fixtures.js).
function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
  test(`à ${viewport.width} px : la page d’identité du compte, puis la déconnexion sans couper le son`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    const column = page.getByRole('region', { name: 'Passeport' });
    // Ce test ne lit aucun titre : on coupe la demande du titre en cours,
    // comme carte-des-lieux.test.js. Sinon l'API relèverait en base le titre
    // de Lagos Groove, et parcours-principal.test.js, lancé après, qui
    // attend « Titre non transmis par la radio » sur cette radio encore
    // jamais écoutée, échouerait.
    await page.route('**/api/stations/*/now-playing', (route) => route.abort());
    // Un e-mail long (59 à 62 caractères selon le suffixe au hasard de
    // uniqueEmail), sans espace où couper.
    const { email } = await registerMember(page.request, 'titulaire-avec-une-adresse-tres-longue');
    expect(email.length).toBeGreaterThanOrEqual(58);
    await keepMomentViaApi(page.request, 'Lagos Groove');
    await keepMomentViaApi(page.request, 'Eko Highlife');

    await test.step('écouter une radio de Lagos dans la vue Écoute', async () => {
      await page.goto('/');
      await passEntryScreen(page);
      // Lagos par le menu « Lieu », qui ne lance aucun son : depuis ELS-98,
      // un clic sur la ville de la carte lancerait déjà une de ses radios.
      await page.getByRole('combobox', { name: 'Lieu' }).selectOption({ label: 'Nigeria — Lagos' });
      const radioMenu = page.getByRole('combobox', { name: 'Radio' });
      const groove = radioMenu.locator('option', { hasText: 'Lagos Groove' });
      await radioMenu.selectOption(await groove.getAttribute('value'));
      await page.getByRole('button', { name: 'Écouter' }).click();
      await expect(column.getByRole('region', { name: 'En écoute' })).toContainText('Lagos Groove');
    });

    const before = (await playedSources(page)).length;

    await test.step('le bouton rond ouvre la vue Compte, avec l’anneau rose', async () => {
      const avatar = column.getByRole('link', { name: 'Mon compte' });
      await expect(avatar).not.toHaveAttribute('aria-current');
      await avatar.click();
      await expect(page).toHaveURL(/\/compte$/);
      await expect(avatar).toHaveAttribute('aria-current', 'page');
      // L'anneau a la couleur du jeton --tampon-rose, lue dans la page
      // (aucune couleur écrite ici), et il est plus épais que le contour
      // ordinaire. Le navigateur rend les couleurs en rgb() : on convertit
      // le jeton de la même façon, sur un élément témoin.
      const pink = await page.evaluate(() => {
        const token = getComputedStyle(document.documentElement).getPropertyValue('--tampon-rose').trim();
        const probe = document.createElement('span');
        probe.style.color = token;
        document.body.append(probe);
        const rendered = getComputedStyle(probe).color;
        probe.remove();
        return { token, rendered };
      });
      expect(pink.token).not.toBe('');
      await expect(avatar).toHaveCSS('border-top-color', pink.rendered);
      await expect(avatar).toHaveCSS('border-top-width', '2px');
    });

    await test.step('la page d’identité : tout vient de l’API, l’e-mail long passe à la ligne', async () => {
      const card = column.getByRole('region', { name: 'Mon compte' });
      await expect(card.getByRole('heading', { level: 1, name: 'Mon compte' })).toBeVisible();
      await expect(card).toContainText(email);
      await expect(card).toContainText('2 moments');
      // L'inscription et le consentement datent d'aujourd'hui (membre neuf).
      const today = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
      await expect(card).toContainText(`Délivré le${today}`);
      await expect(card).toContainText(`Consentement donné le ${today}. Tes moments restent privés.`);
      await expect(column.getByRole('link', { name: 'Retour au passeport' })).toHaveAttribute('href', '/passeport');
      await expect(column.getByText('Supprimer mes données')).toHaveCount(0);
      // Le mini-lecteur reste en bas.
      await expect(column.getByRole('region', { name: 'Mini-lecteur' })).toContainText('Lagos Groove');

      // Aucun débordement : l'e-mail tient dans la largeur de la carte.
      const emailCell = card.getByText(email);
      const { scrollWidth, clientWidth } = await emailCell.evaluate((element) => ({
        scrollWidth: element.scrollWidth, clientWidth: element.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      const emailBox = await emailCell.boundingBox();
      const cardBox = await card.boundingBox();
      expect(emailBox.x + emailBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);

      const capture = testInfo.outputPath(`els-105-compte-${viewport.width}x${viewport.height}.png`);
      await page.screenshot({ path: capture });
      await testInfo.attach('capture', { path: capture, contentType: 'image/png' });
    });

    await test.step('se déconnecter : la vue Écoute, la silhouette, et le son continue', async () => {
      await column.getByRole('button', { name: 'Se déconnecter' }).click();
      await expect(page).toHaveURL(/\/lieux$/);
      const listen = column.getByRole('region', { name: 'En écoute' });
      await expect(listen).toContainText('Lagos Groove');
      await expect(listen.getByRole('button', { name: 'Mettre en pause Lagos Groove' })).toBeVisible();
      const avatar = column.getByRole('link', { name: 'Me connecter' });
      await expect(avatar).toHaveAttribute('href', '/connexion');
      await expect(avatar.locator('svg')).toHaveCount(1);
      // Aucun flux redemandé : c'est le même son qui continue.
      expect((await playedSources(page)).length).toBe(before);

      const capture = testInfo.outputPath(`els-105-apres-deconnexion-${viewport.width}x${viewport.height}.png`);
      await page.screenshot({ path: capture });
      await testInfo.attach('capture', { path: capture, contentType: 'image/png' });
    });
  });
}
