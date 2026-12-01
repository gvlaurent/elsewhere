// Rôle : la logique de la vérification en ligne (ELS-30). Après chaque mise
// en ligne, on vérifie que la version servie par Render marche vraiment :
// l'API répond, les données sont là, la documentation s'ouvre, et les pages
// portent les en-têtes de sécurité écrits dans render.yaml.
//
// Ce module ne fait que des lectures (GET et HEAD) : aucun compte créé,
// aucune donnée écrite, aucun secret. Il ne lance pas lui-même le réseau :
// il reçoit la fonction fetch à utiliser. Le lanceur
// (scripts/verifier-en-ligne.js) lui donne le vrai fetch de Node ; les tests
// (tests/verification-en-ligne.test.js) lui donnent de fausses réponses, et
// tournent donc sans Internet, en CI comme en local.
import { parse } from 'yaml';

// La préproduction, vérifiée quand aucune adresse n'est donnée.
export const DEFAULT_BASE_URL = 'https://elsewhere-web-ifej.onrender.com';

// Une page profonde de l'application : Render doit renvoyer la même page
// que l'accueil (réécriture vers index.html), et React affiche l'écran.
const DEEP_PATH = '/passeport';

// Lit, dans le texte de render.yaml, les règles d'en-têtes du service
// elsewhere-web. Reçoit le texte du fichier ; renvoie une liste de
// { path, name, value }, dans l'ordre du fichier.
export function readHeaderRules(renderYamlText) {
  const blueprint = parse(renderYamlText);
  const web = blueprint.services.find((service) => service.name === 'elsewhere-web');
  return web?.headers ?? [];
}

// Dit si le chemin d'une règle de Render vise une adresse. Reçoit le motif
// (« /* », « /assets/* », « / ») et le chemin demandé ; renvoie un booléen.
// Comme chez Render, « * » remplace n'importe quelle suite de caractères,
// « / » compris (« /* » vise toutes les adresses) ; sans « * », le chemin
// doit être exactement le même.
export function pathMatches(pattern, path) {
  // Sécurité des expressions régulières : tout caractère spécial du motif
  // est échappé, seul « * » devient « n'importe quoi ».
  const escaped = pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`^${escaped.join('.*')}$`).test(path);
}

// Lit, dans le texte de render.yaml, les en-têtes que Render pose sur une
// adresse de l'interface (service elsewhere-web). Reçoit le texte du
// fichier et, en option, le chemin demandé (« / » par défaut, la page
// d'accueil) ; renvoie un objet { nom: valeur } des règles qui visent ce
// chemin. Les en-têtes ne sont jamais recopiés ici : si render.yaml
// change, la vérification suit.
// Depuis ELS-119, les règles dépendent du chemin : la sécurité vise tout
// (« /* »), le cache long seulement /assets/*, le « no-cache » seulement la
// page. Deux règles qui visent la même adresse ne donnent jamais le même
// en-tête (testé dans securite-en-tetes.test.js) : la documentation de
// Render ne dit pas laquelle gagnerait.
export function readExpectedHeaders(renderYamlText, path = '/') {
  return Object.fromEntries(
    readHeaderRules(renderYamlText)
      .filter((rule) => pathMatches(rule.path, path))
      .map((rule) => [rule.name, rule.value]),
  );
}

// Attend que l'API réponde. En offre gratuite, Render endort l'API après une
// période sans visite ; la première requête la réveille, ce qui prend
// jusqu'à une minute environ.
// Reçoit { baseUrl, fetch, timeoutMs, intervalMs, sleep, now, timeoutSignal,
// onWait } : sleep attend un délai, now lit l'horloge, timeoutSignal(ms)
// fabrique le signal qui abandonne une requête (les tests remplacent ces
// trois-là pour ne pas attendre vraiment) ; onWait(secondes) est appelé
// avant chaque nouvel essai, pour afficher un message.
// Renvoie true si /api/health a répondu 200 à temps, sinon false.
// L'attente totale ne dépasse jamais timeoutMs : chaque essai ne reçoit que
// le temps qui reste, et la pause entre deux essais aussi.
export async function waitForApi({
  baseUrl,
  fetch,
  timeoutMs = 120_000,
  intervalMs = 5_000,
  sleep = defaultSleep,
  now = Date.now,
  timeoutSignal = (milliseconds) => AbortSignal.timeout(milliseconds),
  onWait = () => {},
}) {
  const deadline = now() + timeoutMs;
  for (;;) {
    const remaining = deadline - now();
    if (remaining <= 0) return false;
    try {
      // Asynchrone : la requête est abandonnée (le signal) quand le temps
      // qui reste est écoulé, même si l'API endormie la fait patienter.
      const response = await fetch(`${baseUrl}/api/health`, { method: 'GET', signal: timeoutSignal(remaining) });
      if (response.status === 200) return true;
    } catch {
      // Pas de réponse du tout (réseau, réveil en cours, abandon) : on réessaie.
    }
    const left = deadline - now();
    if (left <= 0) return false;
    const pause = Math.min(intervalMs, left);
    onWait(Math.round((timeoutMs - left + pause) / 1000));
    await sleep(pause);
  }
}

// Lance toutes les vérifications, l'une après l'autre. Reçoit { baseUrl,
// fetch, expectedHeaders, expectedAssetHeaders } : les en-têtes attendus
// sur la page d'accueil et sur les fichiers de /assets/ (ELS-119), tous
// deux lus par readExpectedHeaders. Renvoie une liste de { name, ok, detail } : le nom
// de la vérification, réussie ou non, et ce qui a été constaté.
// Une vérification qui lève une erreur (réseau coupé, JSON illisible) est
// notée en échec, sans arrêter les suivantes.
export async function runChecks({ baseUrl, fetch, expectedHeaders, expectedAssetHeaders }) {
  const get = (path, method = 'GET') => fetch(`${baseUrl}${path}`, { method, redirect: 'follow' });
  const checks = [
    ['API en marche (GET /api/health)', checkHealth],
    ['Lieux (GET /api/places)', checkPlaces],
    ['Thèmes (GET /api/themes)', checkThemes],
    ['Documentation de l’API (GET /api/docs/)', checkDocsPage],
    ['Document OpenAPI (GET /api/openapi.json)', checkOpenApiDocument],
    ['En-têtes de sécurité et de cache de la page d’accueil (HEAD /)', (request) => checkInterfaceHeaders(request, expectedHeaders)],
    [`Adresse profonde (GET ${DEEP_PATH})`, checkDeepLink],
    [`Page toujours revérifiée (HEAD ${DEEP_PATH})`, checkDeepLinkRevalidated],
    ['Cache long des fichiers du site (HEAD /assets/…)', (request) => checkAssetCache(request, expectedAssetHeaders)],
  ];
  const results = [];
  for (const [name, check] of checks) {
    try {
      results.push({ name, ...(await check(get)) });
    } catch (error) {
      results.push({ name, ok: false, detail: `erreur : ${error.message}` });
    }
  }
  return results;
}

// Met les résultats en tableau lisible (format Markdown, pour le coller tel
// quel dans une pull request). Reçoit la liste de runChecks ; renvoie le
// texte.
export function formatReport(results) {
  const lines = ['| Vérification | Résultat |', '| --- | --- |'];
  for (const { name, ok, detail } of results) {
    lines.push(`| ${name} | ${ok ? 'OK' : 'ÉCHEC'} : ${detail} |`);
  }
  const failed = results.filter((result) => !result.ok).length;
  lines.push('', failed === 0 ? `${results.length} vérifications sur ${results.length} réussies.` : `${failed} vérification(s) en échec sur ${results.length}.`);
  return lines.join('\n');
}

// --- Chaque vérification reçoit get(chemin, méthode) et renvoie { ok, detail }.

async function checkHealth(get) {
  const response = await get('/api/health');
  return { ok: response.status === 200, detail: `statut ${response.status}` };
}

async function checkPlaces(get) {
  const response = await get('/api/places');
  if (response.status !== 200) return { ok: false, detail: `statut ${response.status}` };
  const places = (await response.json())?.places;
  if (!Array.isArray(places) || places.length === 0) return { ok: false, detail: 'aucun lieu' };
  // Les positions servent à la carte des lieux sur ordinateur (ELS-80).
  const misplaced = places.filter((place) => typeof place.latitude !== 'number' || typeof place.longitude !== 'number');
  if (misplaced.length > 0) {
    return { ok: false, detail: `position manquante : ${misplaced.map((place) => place.name).join(', ')}` };
  }
  return { ok: true, detail: `${places.length} lieux, tous avec latitude et longitude` };
}

async function checkThemes(get) {
  const response = await get('/api/themes');
  if (response.status !== 200) return { ok: false, detail: `statut ${response.status}` };
  const themes = (await response.json())?.themes;
  if (!Array.isArray(themes) || themes.length === 0) return { ok: false, detail: 'aucun thème' };
  return { ok: true, detail: `${themes.length} thèmes` };
}

// ELS-75 : Render ne doit pas poser la politique de contenu de l'interface
// sur la page de documentation relayée sous /api/* (elle bloquerait les
// styles de Swagger UI, voir ADR-0013).
async function checkDocsPage(get) {
  const response = await get('/api/docs/');
  if (response.status !== 200) return { ok: false, detail: `statut ${response.status}` };
  if (response.headers.has('content-security-policy')) {
    return { ok: false, detail: 'statut 200, mais une Content-Security-Policy est posée' };
  }
  return { ok: true, detail: 'statut 200, sans Content-Security-Policy' };
}

async function checkOpenApiDocument(get) {
  const response = await get('/api/openapi.json');
  if (response.status !== 200) return { ok: false, detail: `statut ${response.status}` };
  const document = await response.json();
  if (typeof document?.openapi !== 'string') return { ok: false, detail: 'statut 200, mais pas un document OpenAPI' };
  return { ok: true, detail: `OpenAPI ${document.openapi}, ${Object.keys(document.paths ?? {}).length} chemins` };
}

// Compare chaque en-tête de render.yaml à celui reçu, valeur exacte.
async function checkInterfaceHeaders(get, expectedHeaders) {
  const names = Object.keys(expectedHeaders);
  if (names.length === 0) return { ok: false, detail: 'aucun en-tête trouvé dans render.yaml' };
  const response = await get('/', 'HEAD');
  if (response.status !== 200) return { ok: false, detail: `statut ${response.status}` };
  const wrong = names.filter((name) => response.headers.get(name) !== expectedHeaders[name]);
  if (wrong.length > 0) return { ok: false, detail: `absent ou différent de render.yaml : ${wrong.join(', ')}` };
  return { ok: true, detail: `${names.length} en-têtes conformes à render.yaml (${names.join(', ')})` };
}

// La page profonde doit être exactement la page d'accueil (index.html).
async function checkDeepLink(get) {
  const [home, deep] = [await get('/'), await get(DEEP_PATH)];
  if (deep.status !== 200) return { ok: false, detail: `statut ${deep.status}` };
  const isHtml = (deep.headers.get('content-type') ?? '').includes('text/html');
  const same = (await home.text()) === (await deep.text());
  if (!isHtml || !same) return { ok: false, detail: 'statut 200, mais pas la page de l’application' };
  return { ok: true, detail: 'statut 200, même page que l’accueil (index.html)' };
}

// ELS-119 : une adresse profonde (réécrite vers index.html) ne doit jamais
// être gardée sans revérification, sinon le navigateur garderait une page
// qui vise d'anciens fichiers. Sans règle à elle dans render.yaml, Render
// pose sa valeur par défaut (max-age=0, mesuré le 01/12/2026) : les deux
// formes sont acceptées.
async function checkDeepLinkRevalidated(get) {
  const response = await get(DEEP_PATH, 'HEAD');
  if (response.status !== 200) return { ok: false, detail: `statut ${response.status}` };
  const cacheControl = response.headers.get('cache-control') ?? '';
  const revalidated = /no-cache|max-age=0\b/.test(cacheControl) && !cacheControl.includes('immutable');
  return { ok: revalidated, detail: `Cache-Control : ${cacheControl || 'absent'}` };
}

// ELS-119 : les fichiers de /assets/ portent une empreinte dans leur nom
// (Vite la change à chaque version) : le navigateur peut les garder un an.
// On lit la page d'accueil pour trouver un de ces fichiers, puis on compare
// son Cache-Control à render.yaml, valeur exacte.
async function checkAssetCache(get, expectedAssetHeaders = {}) {
  const expected = expectedAssetHeaders['Cache-Control'];
  if (!expected) return { ok: false, detail: 'aucun Cache-Control pour /assets/ dans render.yaml' };
  const html = await (await get('/')).text();
  const asset = html.match(/\/assets\/[\w.-]+\.js/)?.[0];
  if (!asset) return { ok: false, detail: 'aucun fichier /assets/…js dans la page d’accueil' };
  const response = await get(asset, 'HEAD');
  if (response.status !== 200) return { ok: false, detail: `${asset} : statut ${response.status}` };
  const received = response.headers.get('cache-control');
  if (received !== expected) return { ok: false, detail: `${asset} : Cache-Control « ${received ?? 'absent'} », attendu « ${expected} »` };
  return { ok: true, detail: `${asset} : ${received}` };
}

function defaultSleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
