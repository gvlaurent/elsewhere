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

// Lit, dans le texte de render.yaml, les en-têtes que Render pose sur les
// pages de l'interface (service elsewhere-web). Reçoit le texte du fichier ;
// renvoie un objet { nom: valeur }. Les en-têtes ne sont jamais recopiés
// ici : si render.yaml change, la vérification suit.
export function readExpectedHeaders(renderYamlText) {
  const blueprint = parse(renderYamlText);
  const web = blueprint.services.find((service) => service.name === 'elsewhere-web');
  return Object.fromEntries((web?.headers ?? []).map((header) => [header.name, header.value]));
}

// Attend que l'API réponde. En offre gratuite, Render endort l'API après une
// période sans visite ; la première requête la réveille, ce qui prend
// jusqu'à une minute environ.
// Reçoit { baseUrl, fetch, timeoutMs, intervalMs, sleep, onWait } : sleep
// attend un délai (remplacé par les tests pour ne pas attendre vraiment) ;
// onWait(secondes écoulées) est appelé à chaque nouvel essai, pour afficher
// un message. Renvoie true si /api/health a répondu 200 à temps, sinon false.
export async function waitForApi({ baseUrl, fetch, timeoutMs = 120_000, intervalMs = 5_000, sleep = defaultSleep, onWait = () => {} }) {
  const started = Date.now();
  let waited = 0;
  for (;;) {
    try {
      const response = await fetch(`${baseUrl}/api/health`, { method: 'GET' });
      if (response.status === 200) return true;
    } catch {
      // Pas de réponse du tout (réseau, réveil en cours) : on réessaie.
    }
    // Le temps compté est celui de l'horloge, ou celui des pauses quand les
    // tests les simulent : le plus grand des deux.
    waited = Math.max(waited + intervalMs, Date.now() - started);
    if (waited > timeoutMs) return false;
    onWait(Math.round(waited / 1000));
    await sleep(intervalMs);
  }
}

// Lance toutes les vérifications, l'une après l'autre. Reçoit { baseUrl,
// fetch, expectedHeaders } (expectedHeaders : le résultat de
// readExpectedHeaders). Renvoie une liste de { name, ok, detail } : le nom
// de la vérification, réussie ou non, et ce qui a été constaté.
// Une vérification qui lève une erreur (réseau coupé, JSON illisible) est
// notée en échec, sans arrêter les suivantes.
export async function runChecks({ baseUrl, fetch, expectedHeaders }) {
  const get = (path, method = 'GET') => fetch(`${baseUrl}${path}`, { method, redirect: 'follow' });
  const checks = [
    ['API en marche (GET /api/health)', checkHealth],
    ['Lieux (GET /api/places)', checkPlaces],
    ['Thèmes (GET /api/themes)', checkThemes],
    ['Documentation de l’API (GET /api/docs/)', checkDocsPage],
    ['Document OpenAPI (GET /api/openapi.json)', checkOpenApiDocument],
    ['En-têtes de sécurité de la page d’accueil (HEAD /)', (request) => checkInterfaceHeaders(request, expectedHeaders)],
    [`Adresse profonde (GET ${DEEP_PATH})`, checkDeepLink],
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

function defaultSleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
