// Tests de la vérification en ligne (ELS-30, support/online-checks.js),
// sans réseau : un faux fetch rend des réponses écrites ici. Ils prouvent
// que le script repère chaque panne qu'il doit repérer. Le script réel, lui,
// ne tourne pas en CI : il dépend d'Internet et de Render (voir
// docs/mise-en-production.md). Ces tests n'ouvrent aucun navigateur et
// n'ont pas besoin de la base : ils importent test de Playwright
// directement, sans les fixtures qui sautent les tests sans base.
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { formatReport, readExpectedHeaders, runChecks, waitForApi } from '../support/online-checks.js';

const BASE = 'https://elsewhere.exemple';

const HEADERS = {
  'Content-Security-Policy': "default-src 'self'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cache-Control': 'no-cache',
};
// ELS-119 : le cache long des fichiers à empreinte de /assets/.
const ASSET_HEADERS = { 'Cache-Control': 'public, max-age=31536000, immutable' };
const ASSET = '/assets/index-AbC123xy.js';
const INDEX_HTML = `<!doctype html><script type="module" src="${ASSET}"></script><div id="root"></div>`;

// Les réponses d'une version en ligne qui marche, par « MÉTHODE chemin ».
// Chaque test en remplace une pour simuler une panne.
function healthySite() {
  const html = { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', ...HEADERS }, body: INDEX_HTML };
  return {
    'GET /api/health': { status: 200, body: { status: 'ok' } },
    'GET /api/places': {
      status: 200,
      body: { places: [{ name: 'Dakar', latitude: 14.69, longitude: -17.44 }, { name: 'Lagos', latitude: 6.45, longitude: 3.39 }] },
    },
    'GET /api/themes': { status: 200, body: { themes: [{ slug: 'highlife' }] } },
    'GET /api/docs/': { status: 200, headers: { 'content-type': 'text/html', 'x-frame-options': 'DENY' }, body: '<html>Swagger</html>' },
    'GET /api/openapi.json': { status: 200, body: { openapi: '3.1.0', paths: { '/api/health': {} } } },
    'HEAD /': { ...html, body: null },
    'GET /': html,
    'GET /passeport': html,
    // Une adresse profonde garde la valeur par défaut de Render (ELS-119).
    'HEAD /passeport': { status: 200, headers: { ...html.headers, 'Cache-Control': 'public, max-age=0, must-revalidate' }, body: null },
    [`HEAD ${ASSET}`]: { status: 200, headers: { 'content-type': 'text/javascript', ...ASSET_HEADERS }, body: null },
  };
}

// Fabrique un faux fetch. Reçoit les réponses par « MÉTHODE chemin » ; une
// réponse 'réseau' fait échouer fetch, comme un serveur injoignable.
// Renvoie le faux fetch et la liste des requêtes reçues.
function fakeFetch(routes) {
  const requests = [];
  const fetch = async (url, { method = 'GET' } = {}) => {
    const key = `${method} ${new URL(url).pathname}`;
    requests.push(key);
    const route = routes[key];
    if (!route) return new Response(null, { status: 404 });
    if (route === 'réseau') throw new TypeError('fetch failed');
    const body = route.body === null || route.body === undefined ? null : typeof route.body === 'string' ? route.body : JSON.stringify(route.body);
    return new Response(body, { status: route.status, headers: route.headers ?? { 'content-type': 'application/json' } });
  };
  return { fetch, requests };
}

// Lance les vérifications sur un site simulé ; renvoie { name: résultat }.
async function check(routes) {
  const { fetch, requests } = fakeFetch(routes);
  const results = await runChecks({ baseUrl: BASE, fetch, expectedHeaders: HEADERS, expectedAssetHeaders: ASSET_HEADERS });
  return { byName: Object.fromEntries(results.map((result) => [result.name, result])), results, requests };
}

test.describe('Vérification en ligne (ELS-30)', () => {
  test('lit les en-têtes de l’interface dans le vrai render.yaml, sans les recopier', async () => {
    const yaml = await readFile(new URL('../../render.yaml', import.meta.url), 'utf8');
    const headers = readExpectedHeaders(yaml);
    expect(Object.keys(headers).sort()).toEqual(['Cache-Control', 'Content-Security-Policy', 'Referrer-Policy', 'X-Content-Type-Options', 'X-Frame-Options']);
    expect(headers['X-Frame-Options']).toBe('DENY');
    // ELS-119 : la page est toujours revérifiée, les fichiers à empreinte
    // sont gardés un an.
    expect(headers['Cache-Control']).toBe('no-cache');
    expect(readExpectedHeaders(yaml, '/assets/')['Cache-Control']).toBe('public, max-age=31536000, immutable');
  });

  test('une version qui marche : toutes les vérifications réussissent, en lectures seulement', async () => {
    const { results, requests } = await check(healthySite());
    expect(results).toHaveLength(9);
    expect(results.filter((result) => !result.ok)).toEqual([]);
    // Jamais d'écriture : ni POST, ni PUT, ni PATCH, ni DELETE.
    for (const request of requests) expect(request).toMatch(/^(GET|HEAD) /);
  });

  test('ELS-75 : une politique de contenu posée sur /api/docs/ est un échec', async () => {
    const routes = healthySite();
    routes['GET /api/docs/'].headers['content-security-policy'] = "default-src 'self'";
    const { byName } = await check(routes);
    expect(byName['Documentation de l’API (GET /api/docs/)']).toMatchObject({ ok: false, detail: expect.stringContaining('Content-Security-Policy') });
  });

  test('un en-tête de render.yaml absent ou différent sur la page d’accueil est un échec, et il est nommé', async () => {
    const routes = healthySite();
    delete routes['HEAD /'].headers['X-Frame-Options'];
    routes['HEAD /'].headers['Referrer-Policy'] = 'no-referrer';
    const { byName } = await check(routes);
    const result = byName['En-têtes de sécurité et de cache de la page d’accueil (HEAD /)'];
    expect(result.ok).toBe(false);
    expect(result.detail).toContain('X-Frame-Options');
    expect(result.detail).toContain('Referrer-Policy');
  });

  test('ELS-119 : un fichier de /assets/ sans le cache long de render.yaml est un échec, et le fichier est nommé', async () => {
    const routes = healthySite();
    routes[`HEAD ${ASSET}`].headers['Cache-Control'] = 'public, max-age=0, must-revalidate';
    const result = (await check(routes)).byName['Cache long des fichiers du site (HEAD /assets/…)'];
    expect(result.ok).toBe(false);
    expect(result.detail).toContain(ASSET);
  });

  test('ELS-119 : une page sans fichier /assets/ à vérifier est un échec', async () => {
    const routes = healthySite();
    routes['GET /'].body = '<!doctype html><div id="root"></div>';
    expect((await check(routes)).byName['Cache long des fichiers du site (HEAD /assets/…)'].ok).toBe(false);
  });

  test('ELS-119 : une adresse profonde gardée sans revérification est un échec', async () => {
    const routes = healthySite();
    routes['HEAD /passeport'].headers['Cache-Control'] = 'public, max-age=31536000, immutable';
    expect((await check(routes)).byName['Page toujours revérifiée (HEAD /passeport)']).toMatchObject({ ok: false, detail: expect.stringContaining('immutable') });
  });

  test('un lieu sans position, ou aucun lieu, est un échec', async () => {
    const routes = healthySite();
    routes['GET /api/places'].body.places[1].latitude = null;
    expect((await check(routes)).byName['Lieux (GET /api/places)']).toMatchObject({ ok: false, detail: expect.stringContaining('Lagos') });

    routes['GET /api/places'].body.places = [];
    expect((await check(routes)).byName['Lieux (GET /api/places)'].ok).toBe(false);
  });

  test('une adresse profonde qui ne renvoie pas la page de l’application est un échec', async () => {
    const routes = healthySite();
    delete routes['GET /passeport'];
    expect((await check(routes)).byName['Adresse profonde (GET /passeport)']).toMatchObject({ ok: false, detail: 'statut 404' });
  });

  test('une panne réseau sur une vérification est notée, et les suivantes tournent quand même', async () => {
    const routes = healthySite();
    routes['GET /api/themes'] = 'réseau';
    const { results, byName } = await check(routes);
    expect(byName['Thèmes (GET /api/themes)']).toMatchObject({ ok: false, detail: expect.stringContaining('erreur') });
    expect(results).toHaveLength(9);
    expect(byName['Document OpenAPI (GET /api/openapi.json)'].ok).toBe(true);
  });

  // Une fausse horloge : sleep et chaque essai la font avancer, sans
  // attendre vraiment. Le faux délai d'une requête (timeoutSignal) est noté,
  // et une requête « pendue » dure jusqu'à lui, comme un vrai abandon.
  function fakeClock() {
    const clock = { now: 0, timeouts: [] };
    clock.options = {
      now: () => clock.now,
      sleep: async (milliseconds) => {
        clock.now += milliseconds;
      },
      timeoutSignal: (milliseconds) => {
        clock.timeouts.push(milliseconds);
        return { timeoutMs: milliseconds };
      },
    };
    return clock;
  }

  test('attend le réveil de l’API endormie, avec un message à chaque essai', async () => {
    const clock = fakeClock();
    let calls = 0;
    const fetch = async () => {
      calls += 1;
      if (calls < 3) throw new TypeError('fetch failed');
      return new Response('{}', { status: 200 });
    };
    const waits = [];
    const awake = await waitForApi({ baseUrl: BASE, fetch, intervalMs: 5_000, ...clock.options, onWait: (seconds) => waits.push(seconds) });
    expect(awake).toBe(true);
    expect(waits).toEqual([5, 10]);
  });

  test('abandonne après le délai maximal, sans jamais le dépasser, même si chaque requête pend', async () => {
    const clock = fakeClock();
    // Une API qui ne répond jamais : chaque requête dure jusqu'à son délai
    // d'abandon, mais au plus 60 secondes (le délai du lanceur).
    const fetch = async (url, { signal }) => {
      clock.now += Math.min(signal.timeoutMs, 60_000);
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    };
    const awake = await waitForApi({ baseUrl: BASE, fetch, timeoutMs: 120_000, intervalMs: 5_000, ...clock.options });
    expect(awake).toBe(false);
    expect(clock.now).toBeLessThanOrEqual(120_000);
    // Le dernier essai n'a reçu que le temps qui restait.
    expect(clock.timeouts).toEqual([120_000, 55_000]);
  });

  test('le tableau dit chaque résultat et le bilan', () => {
    const report = formatReport([
      { name: 'A', ok: true, detail: 'statut 200' },
      { name: 'B', ok: false, detail: 'statut 500' },
    ]);
    expect(report).toContain('| A | OK : statut 200 |');
    expect(report).toContain('| B | ÉCHEC : statut 500 |');
    expect(report).toContain('1 vérification(s) en échec sur 2.');
  });
});
