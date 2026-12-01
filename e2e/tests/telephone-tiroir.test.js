// Rôle : le tiroir du passeport sur téléphone (ELS-110, ADR-0030), dans un
// vrai navigateur, au vrai toucher (tap), en 360 × 800 (petit Android) et
// en 390 × 844 (iPhone, maquettes). Ce fichier s'appelait
// telephone-inchange.test.js (ELS-107) : il vérifiait que le téléphone ne
// changeait pas pendant la refonte de l'ordinateur. Depuis ELS-110, le
// téléphone change (le tiroir remplace la barre d'onglets) : son nom et son
// but changent avec lui.
//
// Il vérifie : l'antenne, la liste des lieux et sa recherche ; un lieu, une
// radio qui joue dans le geste ; puis le parcours du ticket, sans coupure
// du son : lieu → radio → mi-hauteur → Mes moments en plein écran → retour
// (flèche du tiroir, puis bouton retour du téléphone) → replié. Les
// captures des trois hauteurs sont jointes au rapport (et rangées dans
// docs/images/els-110-…). Enfin, les adresses de l'application ouvrent la
// bonne hauteur, et la page ne défile jamais de côté.
//
// Le parcours complet d'un membre (tamponner, créer son passeport,
// supprimer, se déconnecter) est celui de parcours-principal.test.js.
import { test, expect, keepMomentViaApi, playedSources, registerMember } from '../support/fixtures.js';
import { expectNoHorizontalScroll } from '../support/accessibilite.js';

// Compte les pause() demandées à l'élément audio, et marque l'élément pour
// vérifier plus tard que c'est toujours le même (le son simulé de
// fixtures.js ne joue rien : « paused » n'y dit rien, ce compteur oui).
// Reçoit la page ; ne renvoie rien. À appeler avant page.goto.
async function watchAudio(page) {
  await page.addInitScript(() => {
    window.__e2ePauses = 0;
    const pause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function countedPause() {
      window.__e2ePauses += 1;
      return pause.call(this);
    };
  });
}

// L'état du seul élément audio de la page : sa source, sa marque (posée par
// le test), le nombre d'éléments audio et de pause() demandées.
function audioState(page) {
  return page.evaluate(() => {
    const audios = document.querySelectorAll('audio');
    return { count: audios.length, src: audios[0]?.src, mark: audios[0]?.dataset.e2eMark ?? null, pauses: window.__e2ePauses };
  });
}

// Prend une capture de la page et la joint au rapport. Reçoit la page,
// testInfo et le nom du fichier.
async function capture(page, testInfo, name) {
  const path = testInfo.outputPath(name);
  await page.screenshot({ path });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

for (const viewport of [{ width: 360, height: 800 }, { width: 390, height: 844 }]) {
  test.describe(`téléphone en ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test('lieu → radio → mi-hauteur → Mes moments plein écran → retour → replié, sans coupure du son', async ({ page }, testInfo) => {
      const drawer = page.getByRole('region', { name: 'Passeport' });
      const handle = drawer.getByRole('button', { name: /^(Ouvrir l’écoute|Replier le passeport|Réduire le passeport)$/ });
      // La page derrière le tiroir (PhoneShell.jsx).
      const behind = page.locator('.phone-shell > .screen');
      await watchAudio(page);
      // Un membre avec un moment : sa vue Passeport mène à « Tous mes
      // moments ». Connecté par l'API, dans le navigateur de la page.
      await registerMember(page.request, 'tiroir');
      await keepMomentViaApi(page.request, 'Lagos Jazz Club');

      await test.step('l’écran d’entrée : on touche l’antenne, la liste des lieux arrive, tiroir replié', async () => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Touchez l’antenne pour commencer' }).tap();
        await expect(page).toHaveURL(/\/lieux$/);
        await expect(page.getByRole('link', { name: /Lagos, Nigeria/ })).toBeVisible();
        await expect(handle).toHaveAttribute('aria-expanded', 'false');
        await expect(drawer.getByText('Choisis un lieu pour l’écouter.')).toBeVisible();
        // Plus de barre d'onglets ; les thèmes restent atteignables.
        await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toHaveCount(0);
        await expect(page.getByRole('link', { name: 'Écouter par thème' })).toBeVisible();
        await expectNoHorizontalScroll(page);
      });

      await test.step('la recherche filtre la liste', async () => {
        const search = page.getByRole('searchbox', { name: 'Chercher un lieu' });
        await search.tap();
        await search.pressSequentially('lis');
        await expect(page.getByRole('link', { name: /Lisbonne, Portugal/ })).toBeVisible();
        await expect(page.getByRole('link', { name: /Lagos, Nigeria/ })).toHaveCount(0);
        await page.getByRole('button', { name: 'Effacer la recherche' }).tap();
        await expect(page.getByRole('link', { name: /Lagos, Nigeria/ })).toBeVisible();
      });

      await test.step('un lieu, puis une radio touchée : le son part dans le geste, le tiroir replié la montre', async () => {
        await page.getByRole('link', { name: /Lagos, Nigeria/ }).tap();
        await expect(page.getByRole('heading', { level: 1, name: 'Lagos' })).toBeVisible();
        expect(await playedSources(page)).toHaveLength(0);
        await page.getByRole('button', { name: 'Écouter Eko Highlife' }).tap();
        const mini = drawer.getByRole('region', { name: 'Mini-lecteur' });
        await expect(mini).toContainText('Eko Highlife');
        await expect(mini).toContainText(/Lagos, \d{1,2} h \d{2}/);
        await expect(mini.getByRole('button', { name: 'Tamponner ce moment' })).toBeVisible();
        expect(await playedSources(page)).toEqual(['https://flux.e2e.invalid/eko-highlife']);
        // Jamais de faux titre.
        await expect(mini).not.toContainText('Titre indisponible');
        // Le tiroir laisse la page utilisable, et ne dépasse pas l'écran.
        await expect(behind).not.toHaveAttribute('inert');
        const box = await drawer.boundingBox();
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
        expect(box.height).toBeLessThan(140);
        await page.evaluate(() => {
          document.querySelector('audio').dataset.e2eMark = 'le-meme';
        });
        await expectNoHorizontalScroll(page);
        await capture(page, testInfo, `els-110-replie-${viewport.width}.png`);
      });

      await test.step('toucher le mini-lecteur ouvre la vue Écoute à mi-hauteur', async () => {
        await drawer.getByRole('region', { name: 'Mini-lecteur' }).getByRole('button', { name: /^Ouvrir l’écoute/ }).tap();
        const listening = drawer.getByRole('region', { name: 'En écoute' });
        await expect(listening.getByRole('heading', { level: 2, name: 'Lagos' })).toBeVisible();
        await expect(listening.getByText('Eko Highlife')).toBeVisible();
        await expect(handle).toHaveAccessibleName('Replier le passeport');
        await expect(handle).toHaveAttribute('aria-expanded', 'true');
        // Environ 60 % de l'écran, une fois l'animation de hauteur (0,28 s)
        // finie ; derrière, le tableau reste utilisable.
        const share = async () => (await drawer.boundingBox()).height / viewport.height;
        await expect.poll(share).toBeGreaterThan(0.55);
        expect(await share()).toBeLessThan(0.7);
        await expect(behind).not.toHaveAttribute('inert');
        await capture(page, testInfo, `els-110-mi-hauteur-${viewport.width}.png`);
      });

      await test.step('Mes moments en plein écran : la page derrière devient inerte', async () => {
        await drawer.getByRole('link', { name: 'Ouvrir tout le passeport' }).tap();
        await expect(page).toHaveURL(/\/passeport$/);
        await drawer.getByRole('link', { name: 'Tous mes moments' }).tap();
        await expect(page).toHaveURL(/\/moments$/);
        await expect(drawer.getByRole('heading', { level: 1, name: 'Mes moments' })).toBeVisible();
        await expect(drawer.getByRole('list', { name: 'Tous mes moments' }).getByRole('listitem')).toHaveCount(1);
        await expect(behind).toHaveAttribute('inert');
        // Le haut du tiroir à environ 64 px, une fois l'animation finie ; le
        // mini-lecteur reste en bas.
        await expect.poll(async () => (await drawer.boundingBox()).y).toBeLessThan(80);
        expect((await drawer.boundingBox()).y).toBeGreaterThan(50);
        await expect(drawer.getByRole('region', { name: 'Mini-lecteur' })).toContainText('Eko Highlife');
        await capture(page, testInfo, `els-110-plein-ecran-${viewport.width}.png`);
      });

      await test.step('retour : la flèche du tiroir, puis le bouton retour du téléphone, puis la poignée', async () => {
        await drawer.getByRole('button', { name: 'Retour' }).tap();
        await expect(page).toHaveURL(/\/passeport$/);
        // Le bouton retour du téléphone (celui du navigateur) : la hauteur
        // d'avant, la mi-hauteur sur le tableau de Lagos.
        await page.goBack();
        await expect(page).toHaveURL(/\/lieux\/\d+$/);
        await expect(drawer.getByRole('region', { name: 'En écoute' })).toBeVisible();
        await expect(behind).not.toHaveAttribute('inert');
        await handle.tap();
        await expect(handle).toHaveAttribute('aria-expanded', 'false');
        await expect(drawer.getByRole('region', { name: 'Mini-lecteur' })).toContainText('Eko Highlife');
      });

      await test.step('le son n’a jamais été coupé : même élément audio, même source, un seul play(), aucune pause', async () => {
        expect(await playedSources(page)).toHaveLength(1);
        expect(await audioState(page)).toEqual({
          count: 1,
          src: 'https://flux.e2e.invalid/eko-highlife',
          mark: 'le-meme',
          pauses: 0,
        });
      });
    });

    test('les adresses de l’application ouvrent la bonne hauteur du tiroir', async ({ page }) => {
      const drawer = page.getByRole('region', { name: 'Passeport' });
      for (const [path, url, height] of [
        ['/lieux', /\/lieux$/, 'collapsed'],
        ['/lecteur', /\/lieux$/, 'half'],
        ['/themes', /\/themes$/, 'collapsed'],
        ['/passeport', /\/passeport$/, 'full'],
        ['/moments', /\/moments$/, 'full'],
        ['/compte', /\/(compte|connexion)$/, 'full'],
        ['/connexion', /\/connexion$/, 'full'],
        ['/inscription', /\/inscription$/, 'full'],
      ]) {
        await page.goto(path);
        await expect(page).toHaveURL(url);
        await expect(drawer).toHaveClass(new RegExp(`drawer--${height}`));
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
        await expectNoHorizontalScroll(page);
      }
    });
  });
}
