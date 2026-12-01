// Rôle : la version ordinateur d'Elsewhere dans un vrai navigateur en grand
// écran (1280 × 800, souris et clavier), depuis la refonte Atlas (ELS-97) :
// la carte à gauche, sur toute la hauteur, et la colonne passeport à
// droite, entre 320 et 420 px de large, avec ses cinq vues (Écoute,
// Passeport, Mes moments, Compte, Connexion) et son mini-lecteur. Il n'y a
// plus ni menu à gauche ni bandeau de lecture en bas (ELS-79, ELS-86).
// Preuve attendue : la mise en page tient dans l'écran sans défiler ; le
// parcours lieu → radio → lecture → pause → radio suivante marche dans la
// vue Écoute, au clavier compris ; changer de vue change l'adresse sans
// couper le son ni relancer le flux ; le bouton retour du navigateur
// revient à la vue précédente. En dessous de 1024 px (fenêtre étroite, ou
// zoom du navigateur à 200 %), l'interface redevient celle du téléphone,
// sans rien couper.
import { test, expect, passEntryScreen } from '../support/fixtures.js';

const WIDE = { width: 1280, height: 800 };

// Un écran d'ordinateur : pas de toucher, une souris et un clavier.
test.use({ viewport: WIDE, isMobile: false, hasTouch: false });

// La boîte (position et taille, en pixels) d'un élément de la page.
// Reçoit un « locator » Playwright ; renvoie { x, y, width, height }.
async function boxOf(locator) {
  const box = await locator.boundingBox();
  expect(box, 'l’élément doit être affiché').not.toBeNull();
  return box;
}

// Les adresses de flux demandées par le lecteur (son simulé, fixtures.js).
function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

test('en grand écran : la carte à gauche, la colonne passeport à droite, de l’accueil à la pause', async ({ page }) => {
  const column = page.getByRole('region', { name: 'Passeport' });
  const listen = column.getByRole('region', { name: 'En écoute' });

  await test.step('l’accueil, puis la carte et la colonne : ni menu à gauche, ni bandeau en bas', async () => {
    await page.goto('/');
    // Sur ordinateur, l'entrée est le passeport fermé (ELS-101) : la carte
    // est déjà là, et plus d'antenne.
    await expect(page.getByRole('region', { name: 'Carte des lieux' })).toBeVisible();
    await expect(page.getByRole('button', { name: /antenne pour commencer/ })).toHaveCount(0);
    await passEntryScreen(page);
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Bandeau de lecture' })).toHaveCount(0);
    // « Elsewhere » est une marque au-dessus de la carte, pas un titre : le
    // seul <h1> est celui de la vue de la colonne.
    await expect(page.getByRole('region', { name: 'Carte des lieux' }).getByText('Elsewhere', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(['En écoute']);
    await expect(listen).toContainText('Choisis une ville sur la carte pour l’écouter.');
  });

  await test.step('la colonne : à droite, sur toute la hauteur, entre 320 et 420 px ; la carte à sa gauche', async () => {
    // La coquille arrive avec la fin du zoom de l'écran d'entrée : on
    // attend qu'elle soit à sa taille finale avant de mesurer.
    await expect.poll(async () => {
      const { x, width } = await boxOf(column);
      return Math.round(x + width);
    }).toBe(WIDE.width);
    // Arrondi au pixel : la fin du zoom laisse des fractions de pixel.
    await expect.poll(async () => {
      const { y, height } = await boxOf(column);
      return [Math.round(y), Math.round(height)];
    }).toEqual([0, WIDE.height]);
    // La carte est dans le même zoom : on attend aussi la fin de son
    // animation (classe screen--arrive retirée, Layout.jsx).
    await expect(page.locator('.screen--arrive')).toHaveCount(0);
    const box = await boxOf(column);
    expect(box.width).toBeGreaterThanOrEqual(320);
    expect(box.width).toBeLessThanOrEqual(420);
    const map = await boxOf(page.getByRole('region', { name: 'Carte des lieux' }));
    expect(Math.round(map.x)).toBe(0);
    expect(Math.round(map.x + map.width)).toBeLessThanOrEqual(Math.round(box.x));
    // L'en-tête : « Passeport » et le bouton rond vers la connexion.
    await expect(column.getByText('Passeport', { exact: true }).first()).toBeVisible();
    await expect(column.getByRole('link', { name: 'Me connecter' })).toHaveAttribute('href', '/connexion');
  });

  await test.step('les lieux : la recherche et les thèmes, puis la carte du monde en grand dessous (ELS-99)', async () => {
    const map = await boxOf(page.locator('.places-map'));
    const search = await boxOf(page.getByRole('combobox', { name: 'Chercher une ville ou une radio' }));
    expect(search.y + search.height).toBeLessThanOrEqual(map.y);
    expect(map.width).toBeGreaterThan(430);
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  await test.step('écouter : la vue Écoute de la colonne porte tout le lecteur', async () => {
    // La recherche au-dessus de la carte (ELS-99) : « lagos » fait lire
    // les radios de Lagos d'avance, puis le clic sur l'une la lance.
    await page.getByRole('combobox', { name: 'Chercher une ville ou une radio' }).fill('lagos');
    await page.getByRole('option', { name: 'Lagos Groove — Lagos, Nigeria' }).click();
    await expect(listen.getByRole('heading', { level: 2, name: 'Lagos' })).toBeVisible();
    await expect(listen).toContainText(/Nigeria, \d{1,2} h \d{2}/);
    await expect(listen).toContainText('Lagos Groove');
    // Le titre vient de l'API, qui l'a lu dans le flux (simulé) : jamais inventé.
    await expect(listen).toContainText('Burna Boy – Last Last');
    // La vue Écoute est le lecteur : aucun lien vers un écran Lecteur.
    await expect(page.locator('a[href="/lecteur"]')).toHaveCount(0);
    // Un seul bouton lecture/pause de la radio : pas de mini-lecteur ici.
    await expect(page.getByRole('button', { name: /^(Écouter|Mettre en pause) Lagos Groove$/ })).toHaveCount(1);
  });

  await test.step('pause et reprise depuis la vue Écoute, au clavier', async () => {
    const pause = listen.getByRole('button', { name: 'Mettre en pause Lagos Groove' });
    await pause.focus();
    await page.keyboard.press('Enter');
    await expect(listen).toContainText('En pause');
    await expect(listen.getByRole('button', { name: 'Écouter Lagos Groove' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(listen).toContainText('Burna Boy – Last Last');
  });

  await test.step('radio suivante depuis la vue Écoute : elle reste dans le lieu', async () => {
    // Ordre du tableau : Eko Highlife, Lagos Groove, Lagos Jazz Club.
    await listen.getByRole('button', { name: 'Radio suivante' }).click();
    await expect(listen).toContainText('Lagos Jazz Club');
    expect((await playedSources(page)).at(-1)).toBe('https://flux.e2e.invalid/lagos-jazz-club');
  });

  await test.step('changer de vue : l’adresse change, le son continue, sans nouveau flux ; le mini-lecteur apparaît', async () => {
    const before = (await playedSources(page)).length;
    // Le visiteur n'a pas de lien « Tout le passeport » (ELS-116) : il
    // change de vue par l'invitation, vers la vue Connexion.
    await listen.getByRole('link', { name: 'Crée ton passeport pour les garder' }).click();
    await expect(page).toHaveURL(/\/inscription$/);
    const mini = column.getByRole('region', { name: 'Mini-lecteur' });
    await expect(mini).toContainText('Lagos Jazz Club');
    await expect(mini).toContainText(/Lagos, \d{1,2} h \d{2}/);
    await expect(mini.getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Écouter|Mettre en pause) Lagos Jazz Club$/ })).toHaveCount(1);
    // Aucun flux redemandé : c'est le même son qui continue.
    expect((await playedSources(page)).length).toBe(before);
    // Le mini-lecteur est en bas de la colonne.
    const miniBox = await boxOf(mini);
    expect(miniBox.y + miniBox.height).toBeLessThanOrEqual(WIDE.height);
    expect(miniBox.y + miniBox.height).toBeGreaterThan(WIDE.height - 20);
  });

  await test.step('le bouton retour du navigateur revient à la vue Écoute, sans couper le son', async () => {
    const before = (await playedSources(page)).length;
    await page.goBack();
    await expect(page).toHaveURL(/\/lieux$/);
    await expect(listen.getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' })).toBeVisible();
    expect((await playedSources(page)).length).toBe(before);
  });

  await test.step('/lecteur ramène à la vue Écoute, qui garde la radio en cours', async () => {
    // Navigation interne, sans recharger la page (page.goto rechargerait
    // tout, et la radio avec) : on change l'adresse comme le ferait un lien,
    // puis on prévient React Router par l'événement popstate.
    await page.evaluate(() => {
      window.history.pushState({}, '', '/lecteur');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page).toHaveURL(/\/lieux$/);
    await expect(listen.getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' })).toBeVisible();
  });
});

test('au clavier : d’abord le lien d’évitement, puis la carte (un seul arrêt) et ses menus, puis la colonne', async ({ page }) => {
  await page.goto('/lieux');
  await expect(page.getByRole('button', { name: 'Lagos, Nigeria, 3 radios' })).toBeVisible();

  // Le lien d'évitement est caché jusqu'à ce qu'il reçoive le focus.
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Aller au contenu' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  // Puis la recherche et les puces de thèmes, au-dessus de la carte
  // (ELS-99), puis la carte, un seul arrêt de la touche Tab (ELS-98,
  // ADR-0027) : la première ville d'ouest en est (Lisbonne) ; les flèches
  // mènent aux autres.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Chercher une ville ou une radio' })).toBeFocused();
  await page.keyboard.press('Tab');
  const chips = page.getByRole('group', { name: 'Thèmes' }).getByRole('button');
  await expect(chips.first()).toBeFocused();
  await chips.last().focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Lisbonne, Portugal, 2 radios' })).toBeFocused();

  // Le lien d'évitement mène à la vue de la colonne.
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  // Visiteur, sans radio : le premier lien de la vue Écoute est
  // l'invitation sous la carte claire (ELS-116).
  await expect(page.getByRole('link', { name: 'Crée ton passeport pour les garder' })).toBeFocused();
});

test('sous 1024 px de large, ou zoomé à 200 %, l’interface redevient celle du téléphone, sans rien couper', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  const column = page.getByRole('region', { name: 'Passeport' });
  await page.goto('/lieux');
  await expect(page.getByRole('button', { name: 'Lagos, Nigeria, 3 radios' })).toBeVisible();

  // 1024 px : encore la version ordinateur (la colonne passeport).
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(column).toBeVisible();
  await expect(nav).toHaveCount(0);

  // 1023 px : la barre d'onglets du téléphone revient en bas de l'écran.
  await page.setViewportSize({ width: 1023, height: 768 });
  const tabs = await boxOf(nav);
  expect(tabs.y + tabs.height).toBe(768);
  await expect(column).toHaveCount(0);
  // La page des lieux redevient celle du téléphone : la liste, sans les
  // villes de la carte ni les menus (ELS-80).
  await expect(page.getByRole('link', { name: /Lagos, Nigeria/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lagos, Nigeria, 3 radios' })).toHaveCount(0);

  // Un écran de 1280 × 800 zoomé à 200 % se comporte comme une fenêtre de
  // 640 × 400 : la version téléphone, sans défilement de côté.
  await page.setViewportSize({ width: 640, height: 400 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
  await expect(nav.getByRole('link', { name: 'Compte' })).toBeInViewport();
});

test('le son continue quand la fenêtre passe d’ordinateur à téléphone et revient', async ({ page }) => {
  await page.goto('/lieux');
  await page.getByRole('combobox', { name: 'Chercher une ville ou une radio' }).fill('lagos');
  await page.getByRole('option', { name: 'Lagos Jazz Club — Lagos, Nigeria' }).click();
  await expect(page.getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' })).toBeVisible();
  const before = (await playedSources(page)).length;

  // Téléphone : le mini-lecteur du téléphone montre la même radio.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('region', { name: 'Mini-lecteur' }).getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' })).toBeVisible();
  // Retour à l'ordinateur : la vue Écoute, toujours en lecture.
  await page.setViewportSize(WIDE);
  await expect(page.getByRole('region', { name: 'En écoute' }).getByRole('button', { name: 'Mettre en pause Lagos Jazz Club' })).toBeVisible();
  // Le même élément audio, jamais relancé.
  expect((await playedSources(page)).length).toBe(before);
  expect(await page.locator('audio').count()).toBe(1);
});
