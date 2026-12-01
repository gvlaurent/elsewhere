// Rôle : tests de sécurité des en-têtes HTTP (ELS-28, ADR-0013).
// Menaces : une page d'Elsewhere affichée dans le cadre invisible d'un
// autre site (clickjacking) ; un fichier dont le navigateur devine mal le
// type ; un script injecté qui se charge d'ailleurs ou envoie des données
// ailleurs.
// Preuve attendue :
// - l'API pose ses en-têtes de base (helmet, api/src/app.js) ;
// - l'interface, servie par Render, reçoit les en-têtes de render.yaml.
//   « vite preview » ne les pose pas : le test les lit dans render.yaml et
//   les ajoute lui-même à chaque page, puis vérifie que l'application
//   marche avec eux, écoute comprise, et que la politique de contenu bloque
//   bien un script injecté.
import { readFile } from 'node:fs/promises';
import { pathMatches, readExpectedHeaders, readHeaderRules } from '../support/online-checks.js';
import { test, expect, passEntryScreen } from '../support/fixtures.js';

// Le vrai lecteur audio du navigateur, pour vérifier que la politique de
// contenu laisse passer le son d'une radio en HTTPS.
test.use({ simulatedAudio: false });

// Lit le texte de render.yaml. Ne reçoit rien ; renvoie une promesse du texte.
function readRenderYaml() {
  return readFile(new URL('../../render.yaml', import.meta.url), 'utf8');
}

// Lit les en-têtes que Render pose sur une adresse de l'interface. Reçoit,
// en option, le chemin (« / » par défaut) ; renvoie un objet { nom: valeur }.
// La lecture de render.yaml est écrite une seule fois, dans
// support/online-checks.js : la vérification en ligne (ELS-30) compare la
// version servie par Render à ces mêmes en-têtes.
async function readInterfaceHeaders(path = '/') {
  return readExpectedHeaders(await readRenderYaml(), path);
}

// Fabrique un son WAV muet de quelques secondes, servi à la place du flux
// d'une radio. Reçoit la durée en secondes ; renvoie un Buffer.
// Format : 8 000 échantillons de 8 bits par seconde, en mono ; la valeur
// 128 est le silence en 8 bits.
function silentWav(seconds) {
  const sampleRate = 8000;
  const dataSize = sampleRate * seconds;
  const wav = Buffer.alloc(44 + dataSize, 128);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + dataSize, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); // taille du bloc « fmt »
  wav.writeUInt16LE(1, 20); // PCM, sans compression
  wav.writeUInt16LE(1, 22); // mono
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate, 28); // octets par seconde
  wav.writeUInt16LE(1, 32); // octets par échantillon
  wav.writeUInt16LE(8, 34); // bits par échantillon
  wav.write('data', 36);
  wav.writeUInt32LE(dataSize, 40);
  return wav;
}

// Ajoute à chaque page de l'application les en-têtes que Render pose en
// ligne (render.yaml), comme si elle était servie par Render. Les autres
// requêtes (scripts, styles, appels à l'API) passent sans changement.
// Reçoit la page et l'adresse de l'application ; ne renvoie rien.
// La règle « path: /* » de render.yaml peut aussi viser les pages relayées
// sous /api/* (la documentation /api/docs/) : elles reçoivent donc les
// mêmes en-têtes ici, pour tester le pire cas.
async function applyRenderHeaders(page, baseURL) {
  const renderYaml = await readRenderYaml();
  const appOrigin = new URL(baseURL).origin;
  await page.route(
    (url) => url.origin === appOrigin,
    async (route) => {
      if (route.request().resourceType() !== 'document') return route.fallback();
      // Les règles dépendent du chemin depuis ELS-119 (cache) : chaque page
      // reçoit celles qui visent son adresse.
      const headers = readExpectedHeaders(renderYaml, new URL(route.request().url()).pathname);
      const response = await route.fetch();
      return route.fulfill({ response, headers: { ...response.headers(), ...headers } });
    },
  );
}

// Note chaque blocage par la politique de contenu : le navigateur le
// signale par un événement « securitypolicyviolation ». Reçoit la page ; le
// test lit ensuite la liste dans window.__cspViolations.
async function recordCspViolations(page) {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
}

test('l’API pose ses en-têtes de sécurité de base, sans annoncer son outil', async ({ request }) => {
  for (const path of ['/api/health', '/api/places', '/api/nexiste-pas']) {
    const headers = (await request.get(path)).headers();
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    expect(headers['x-frame-options'], path).toBe('DENY');
    // La même politique que les pages de l'interface (render.yaml) : une
    // seule pour tout le site, même si Render ajoute ses en-têtes à /api.
    expect(headers['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
    expect(headers['x-powered-by'], path).toBeUndefined();
  }
});

test('render.yaml donne à l’interface une politique de contenu stricte et les en-têtes de base', async () => {
  const headers = await readInterfaceHeaders();
  expect(headers['X-Frame-Options']).toBe('DENY');
  expect(headers['X-Content-Type-Options']).toBe('nosniff');
  expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');

  const csp = headers['Content-Security-Policy'];
  expect(csp).toContain("script-src 'self'");
  expect(csp).toContain("connect-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
  // Le son des radios, de n'importe quelle adresse, mais en HTTPS.
  expect(csp).toContain("media-src 'self' https:");
  expect(csp).not.toContain('unsafe-inline');
  expect(csp).not.toContain('unsafe-eval');
});

// ELS-119 (ADR-0029) : le cache du navigateur. Des adresses typiques de
// l'interface, pour vérifier les règles de render.yaml sur chacune.
const SAMPLE_PATHS = ['/', '/index.html', '/lieux', '/passeport/pays/SN', '/assets/index-AbC123xy.js', '/flags/ng.svg', '/favicon.svg'];

test('render.yaml : fichiers de /assets/ gardés un an, page toujours revérifiée, aucun cache long ailleurs', async () => {
  const longCache = 'public, max-age=31536000, immutable';
  expect((await readInterfaceHeaders('/assets/index-AbC123xy.js'))['Cache-Control']).toBe(longCache);
  expect((await readInterfaceHeaders('/'))['Cache-Control']).toBe('no-cache');
  expect((await readInterfaceHeaders('/index.html'))['Cache-Control']).toBe('no-cache');
  // Les adresses profondes et les autres fichiers (drapeaux, icône, sans
  // empreinte) n'ont pas de règle : Render pose sa valeur par défaut
  // (max-age=0), revérifiée à chaque visite. Jamais de cache long sans
  // empreinte, sinon une nouvelle version ne serait pas vue.
  for (const path of ['/lieux', '/passeport/pays/SN', '/flags/ng.svg', '/favicon.svg']) {
    expect((await readInterfaceHeaders(path))['Cache-Control'], path).toBeUndefined();
  }
  // La sécurité vise toujours toutes les adresses, fichiers compris.
  expect((await readInterfaceHeaders('/assets/index-AbC123xy.js'))['X-Content-Type-Options']).toBe('nosniff');
});

test('render.yaml : jamais deux règles qui posent le même en-tête sur une même adresse', async () => {
  // La documentation de Render ne dit pas quelle règle gagne dans ce cas
  // (lue le 01/12/2026) : on ne s'y expose pas.
  const rules = readHeaderRules(await readRenderYaml());
  for (const path of SAMPLE_PATHS) {
    const names = rules.filter((rule) => pathMatches(rule.path, path)).map((rule) => rule.name.toLowerCase());
    expect(names.length, path).toBe(new Set(names).size);
  }
});

test('chaque fichier de /assets/ chargé par l’application porte une empreinte dans son nom (le cache d’un an est sans risque)', async ({ page }) => {
  const assets = new Set();
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/assets/')) assets.add(pathname);
  });

  await page.goto('/');
  await passEntryScreen(page);
  await page.waitForLoadState('networkidle');

  expect(assets.size).toBeGreaterThan(0);
  for (const asset of assets) {
    // Vite nomme les fichiers « nom-<empreinte de 8 caractères>.ext ».
    expect(asset).toMatch(/^\/assets\/[\w.-]+-[\w-]{8}\.\w+$/);
  }
});

// Les deux tests suivants tournent sur les deux mises en page : le
// téléphone (réglage par défaut de playwright.config.js) et l'ordinateur
// (ELS-79, ADR-0016 : menu latéral, deux colonnes, barre de lecture en
// bas). La version ordinateur ne doit, elle non plus, rien demander que la
// politique de contenu interdise.
const SCREENS = [
  { label: 'sur téléphone', use: {}, desktop: false },
  {
    label: 'en grand écran (1280 × 800)',
    use: { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false },
    desktop: true,
  },
];

// Lance Lagos Groove depuis la page des lieux et affiche le lecteur.
// Reçoit la page et desktop : sur téléphone, par la liste des lieux, le
// tableau du direct, puis le mini-lecteur du tiroir, qui ouvre la vue
// Écoute à mi-hauteur (ELS-110) ; sur
// ordinateur, par la recherche au-dessus de la carte (ELS-99), dont la
// carte pose la place des points par le code (element.style) : la vue
// Écoute de la colonne passeport est le lecteur (ELS-97). Ne renvoie rien.
async function listenToLagosGroove(page, desktop) {
  if (desktop) {
    await page.getByRole('button', { name: 'Lagos, Nigeria, 3 radios' }).waitFor();
    await page.getByRole('combobox', { name: 'Chercher une ville ou une radio' }).fill('lagos');
    await page.getByRole('option', { name: 'Lagos Groove — Lagos, Nigeria' }).click();
  } else {
    await page.getByRole('link', { name: /Lagos, Nigeria/ }).click();
    await page.getByRole('button', { name: 'Écouter Lagos Groove' }).click();
    await page.getByRole('region', { name: 'Mini-lecteur' }).getByRole('button', { name: /^Ouvrir l’écoute/ }).click();
  }
}

for (const screen of SCREENS) {
  test.describe(screen.label, () => {
    test.use(screen.use);

    test('avec les en-têtes de render.yaml, on écoute une radio en HTTPS sans aucun blocage, et un script injecté est bloqué', async ({ page, baseURL }) => {
      await applyRenderHeaders(page, baseURL);
      // Le flux de la radio (domaine .invalid) est servi par le test : un son
      // muet, lu par le vrai élément audio du navigateur.
      await page.route('https://flux.e2e.invalid/**', (route) =>
        route.fulfill({ status: 200, contentType: 'audio/wav', body: silentWav(20) }),
      );
      await recordCspViolations(page);

      await page.goto('/lieux');
      await listenToLagosGroove(page, screen.desktop);
      // La vue Écoute : dans la colonne sur ordinateur, dans le tiroir sur
      // téléphone (ELS-110). Le titre est aussi écrit dans le tableau du
      // direct, derrière le tiroir : on lit celui du lecteur.
      const listening = page.getByRole('region', { name: 'En écoute' });
      // Le vrai son est arrivé : l'élément audio a envoyé « playing ».
      await expect(listening.getByText('En direct', { exact: true })).toBeVisible();
      // exact : le titre seul, tel que le lecteur l'écrit.
      await expect(listening.getByText('Burna Boy – Last Last', { exact: true })).toBeVisible();
      await page.goto('/themes');
      if (screen.desktop) {
        // Sur ordinateur, /themes ramène à la page Lieux, où les puces de
        // thèmes remplacent la liste (ELS-87, ELS-99).
        await expect(page).toHaveURL(/\/lieux$/);
        await expect(page.getByRole('group', { name: 'Thèmes' }).getByRole('button', { name: 'Jazz', exact: true })).toHaveCount(1);
      } else {
        await expect(page.getByRole('link', { name: 'Jazz · 2' })).toBeVisible();
      }

      expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);

      // La politique est bien active : un script écrit dans la page par un
      // pirate n'est pas exécuté, et le navigateur signale le blocage. Le
      // signalement est asynchrone : on attend l'événement au lieu d'un délai fixe.
      await page.evaluate(() => {
        const script = document.createElement('script');
        script.textContent = 'window.__injected = true';
        document.body.append(script);
      });
      await expect.poll(() => page.evaluate(() => window.__cspViolations)).toEqual([expect.stringMatching(/^script-src/)]);
      expect(await page.evaluate(() => window.__injected === true)).toBe(false);
    });

    // ELS-78 : l'habillage en pixel art (images, animations, carte du monde)
    // ne doit rien demander que la politique de contenu interdise : aucune
    // police ni image d'un autre site, aucun style écrit dans la page.
    test('avec les en-têtes de render.yaml, l’écran d’entrée et le lecteur s’affichent sans aucun blocage, illustrations comprises', async ({ page, baseURL }) => {
      await applyRenderHeaders(page, baseURL);
      await page.route('https://flux.e2e.invalid/**', (route) =>
        route.fulfill({ status: 200, contentType: 'audio/wav', body: silentWav(20) }),
      );
      await recordCspViolations(page);

      await page.goto('/');
      if (screen.desktop) {
        // Sur ordinateur, l'entrée est le passeport fermé (ELS-101) : son
        // emblème est un SVG écrit dans la page, sans image à charger.
        await expect(page.locator('svg.closed-passport__emblem')).toBeVisible();
      } else {
        // L'image de l'antenne est bien chargée : un blocage la laisserait vide.
        const antenna = page.locator('img.antenna-island');
        await expect(antenna).toBeVisible();
        await expect.poll(() => antenna.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
      }
      await passEntryScreen(page);
      // Sur ordinateur, plus d'image propre à la carte : ses points sont
      // dessinés en CSS (ELS-83), et le dé de « Surprends-moi » est parti
      // avec le bouton (ELS-99).

      await listenToLagosGroove(page, screen.desktop);
      await expect(page.getByText('En direct', { exact: true })).toBeVisible();
      // Les dessins du lecteur (carte du monde, vignette de la station, ou
      // drapeau de la vue Écoute sur ordinateur) aussi.
      for (const image of await page.locator('img.world-map, img.pixel-antenna, img.pixel-flag').all()) {
        await expect.poll(() => image.evaluate((element) => element.naturalWidth)).toBeGreaterThan(0);
      }
      // ELS-85 (ADR-0020) : les drapeaux sont des fichiers d'Elsewhere,
      // servis à /flags/<code>.svg (img-src 'self'). Celui du Nigeria, sur la
      // carte de la station, est bien là et chargé.
      const flag = page.locator('img.pixel-flag[data-country-code="NG"]').first();
      await expect(flag).toHaveAttribute('src', '/flags/ng.svg');
      await expect.poll(() => flag.evaluate((element) => element.naturalWidth)).toBeGreaterThan(0);
      // Le Nigeria est dessiné à la main ; un drapeau tiré de flag-icons
      // (Afghanistan, celui de Kaboul) suit le même chemin. Les lieux de
      // test n'ont pas ce pays : on pose son image dans la page, sous la
      // même politique de contenu, comme le ferait PixelFlag.
      await page.evaluate(() => {
        const image = document.createElement('img');
        image.src = '/flags/af.svg';
        image.alt = '';
        image.id = 'e2e-flag-af';
        document.body.append(image);
      });
      await expect
        .poll(() => page.locator('#e2e-flag-af').evaluate((element) => element.complete && element.naturalWidth))
        .toBeGreaterThan(0);

      expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
    });
  });
}

// Pire cas : si Render applique aussi la règle « path: /* » de render.yaml
// aux réponses de l'API relayées sous /api/*, ce que sa documentation ne
// précise pas (ADR-0013). Mesuré : Swagger UI s'affiche et reste lisible,
// mais la politique du site bloque les styles que Swagger UI écrit dans la
// page (style-src … inline). Choix : ne pas affaiblir la politique de tout
// le site pour une page de documentation ; ce test vérifie que ce blocage
// connu ne touche que des styles, jamais un script ni un autre site.
// Vérifié en préproduction le 29/11/2026 (ELS-75) : Render ne pose pas ces
// en-têtes sur /api/docs/. Ce test reste, contre un changement de
// comportement de Render (voir docs/plan-de-tests.md).
test('pire cas, non documenté par Render (render.yaml appliqué à /api/*) : la documentation /api/docs/ s’affiche, seuls ses styles écrits dans la page sont bloqués, et aucun autre site n’est appelé', async ({ page, baseURL }) => {
  await applyRenderHeaders(page, baseURL);
  await recordCspViolations(page);
  // Toute requête vers un autre site que l'application est notée : la page
  // de documentation ne doit parler qu'à Elsewhere.
  const appOrigin = new URL(baseURL).origin;
  const foreignRequests = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== appOrigin) foreignRequests.push(request.url());
  });

  await page.goto('/api/docs/');
  // Swagger UI a démarré : son script, servi par l'API, a lu le document
  // OpenAPI et affiché son titre, puis la liste des routes.
  await expect(page.getByRole('heading', { name: /API d'Elsewhere/ })).toBeVisible();
  await expect(page.getByText('/api/health').first()).toBeVisible();

  const violations = await page.evaluate(() => window.__cspViolations);
  // Aucun script bloqué, aucune ressource d'un autre site : seulement des
  // styles « inline » (balise <style> ou attribut style).
  for (const violation of violations) {
    expect(violation).toMatch(/^style-src-(elem|attr) inline$/);
  }
  expect(foreignRequests).toEqual([]);
});
