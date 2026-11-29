// Rôle : empêche la documentation de l'API (api/openapi.yaml, ELS-29) de
// vieillir. Ces tests comparent le document écrit à la main avec
// l'application réellement assemblée par createApp :
// - chaque route montée dans Express est décrite, et chaque chemin décrit
//   existe (dans les deux sens) ;
// - le cookie de session est exigé dans le document exactement là où la
//   route branche requireAuth ;
// - le document est un OpenAPI 3.1 valide ;
// - les exemples de corps des comptes et des moments passent la vraie
//   validation Zod, et la réponse 400 décrite est bien celle que l'API
//   renvoie.
// Aucun test ne touche la base : ils tournent aussi sans DATABASE_URL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import express, { Router } from 'express';
import { Validator } from '@seriousme/openapi-schema-validator';
import { createApp } from './app.js';
import { loadOpenApiDocument } from './config/openapi-document.js';
import { requireAuth } from './middlewares/require-auth.js';
import { validate } from './middlewares/validate.js';
import { errorHandler } from './middlewares/error-handler.js';
import { registerBody, loginBody } from './routes/auth-routes.js';
import { keepBody } from './routes/moments-routes.js';
import { startApp, sendRequest } from './start-app-for-tests.js';

// Les verbes HTTP qu'un chemin OpenAPI peut décrire.
const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

// Contournement : Express 5 ne garde pas, dans un routeur, le chemin sous
// lequel un sous-routeur est monté (« /moments » dans router.use('/moments',
// …)) ; il ne garde qu'une fonction qui le reconnaît. On enveloppe donc
// Router.prototype.use, avant de fabriquer l'application, pour noter ce
// chemin sur chaque sous-routeur. Ce changement ne vit que dans ce fichier
// de test : node --test lance chaque fichier dans son propre processus.
const mountPaths = new Map();
const originalUse = Router.prototype.use;
Router.prototype.use = function use(...args) {
  if (typeof args[0] === 'string') {
    for (const handler of args.slice(1).flat(Infinity)) {
      if (typeof handler === 'function' && Array.isArray(handler.stack)) mountPaths.set(handler, args[0]);
    }
  }
  return originalUse.apply(this, args);
};

// Liste les routes réellement montées dans une application Express.
// Reçoit l'application ; renvoie un tableau de { route, protectedByAuth } :
// route vaut « GET /api/moments/{id} », au format des chemins OpenAPI
// (« :id » devient « {id} », barre finale retirée), et protectedByAuth dit
// si requireAuth est branché avant elle (sur la route ou sur son routeur).
// Limite connue : la protection n'est reconnue que si le middleware branché
// est requireAuth lui-même (layer.handle === requireAuth). Un futur
// middleware qui l'envelopperait (requireAdmin qui appelle requireAuth…)
// ne serait pas vu : il faudrait l'ajouter ici.
// Les middlewares montés avec use sans être des routeurs (la page de
// documentation, le 404) ne sont pas des routes : ils sont ignorés.
function listExpressRoutes(app) {
  const routes = [];

  function walk(router, prefix, inheritedAuth) {
    let protectedByAuth = inheritedAuth;
    for (const layer of router.stack) {
      if (layer.route) {
        const routeAuth = protectedByAuth || layer.route.stack.some((l) => l.handle === requireAuth);
        const path = toOpenApiPath(prefix + layer.route.path);
        for (const method of Object.keys(layer.route.methods)) {
          routes.push({ route: `${method.toUpperCase()} ${path}`, protectedByAuth: routeAuth });
        }
      } else if (Array.isArray(layer.handle.stack)) {
        walk(layer.handle, prefix + (mountPaths.get(layer.handle) ?? ''), protectedByAuth);
      } else if (layer.handle === requireAuth) {
        // router.use(requireAuth) : toutes les routes suivantes de ce routeur
        // exigent une session.
        protectedByAuth = true;
      }
    }
  }

  walk(app.router, '', false);
  return routes;
}

// Convertit un chemin Express en chemin OpenAPI : « /api/places/:id/stations/ »
// devient « /api/places/{id}/stations ».
function toOpenApiPath(expressPath) {
  const path = expressPath.replace(/:(\w+)/g, '{$1}').replace(/\/+$/, '');
  return path === '' ? '/' : path;
}

// Liste les opérations décrites dans le document. Reçoit le document ;
// renvoie un tableau de { route, protectedByAuth } comme listExpressRoutes.
// Une opération est protégée si elle (ou, à défaut, le document) déclare
// une sécurité non vide.
function listDocumentedOperations(document) {
  const operations = [];
  for (const [path, item] of Object.entries(document.paths)) {
    for (const method of HTTP_METHODS) {
      const operation = item[method];
      if (!operation) continue;
      const security = operation.security ?? document.security ?? [];
      operations.push({ route: `${method.toUpperCase()} ${path}`, protectedByAuth: security.length > 0 });
    }
  }
  return operations;
}

// Démarre une petite application qui ne contient qu'une route POST /essai,
// branchée exactement comme les vraies : lecture du JSON, validate avec le
// schéma Zod de la vraie route, puis gestion d'erreurs centrale. Elle ne
// touche pas la base : on vérifie seulement ce que la validation renvoie.
// Reçoit le contexte du test et le schéma du corps ; renvoie l'adresse de
// la route.
async function startValidationApp(t, bodySchema) {
  const app = express();
  app.use(express.json());
  app.post('/essai', validate({ body: bodySchema }), (req, res) => res.status(204).end());
  app.use(errorHandler);
  return `${await startApp(t, app)}/essai`;
}

// Lit l'exemple nommé d'un corps de requête JSON dans le document.
function requestExample(document, path, method, name) {
  return document.paths[path][method].requestBody.content['application/json'].examples[name].value;
}

// Lit l'exemple de la réponse 400 d'une opération ; elle est rangée dans
// components/responses, d'où le $ref à suivre.
function badRequestExample(document, path, method) {
  const response = resolveRef(document, document.paths[path][method].responses['400']);
  return Object.values(response.content['application/json'].examples)[0].value;
}

// Suit un $ref interne (« #/components/responses/… ») jusqu'à l'objet visé.
function resolveRef(document, object) {
  if (!object.$ref) return object;
  return object.$ref.slice(2).split('/').reduce((node, key) => node[key], document);
}

test('chaque route montée dans Express est décrite dans openapi.yaml, et réciproquement', () => {
  const document = loadOpenApiDocument();
  const expressRoutes = listExpressRoutes(createApp()).map(({ route }) => route).sort();
  const documented = listDocumentedOperations(document).map(({ route }) => route).sort();

  // Garde-fou du test lui-même : s'il ne trouvait plus aucune route, la
  // comparaison ne prouverait rien.
  assert.ok(expressRoutes.includes('GET /api/health'));
  assert.ok(expressRoutes.includes('DELETE /api/moments/{id}'));

  const missingFromDocument = expressRoutes.filter((route) => !documented.includes(route));
  const missingFromExpress = documented.filter((route) => !expressRoutes.includes(route));
  assert.deepEqual(missingFromDocument, [], 'routes à décrire dans api/openapi.yaml');
  assert.deepEqual(missingFromExpress, [], 'chemins décrits qui ne correspondent à aucune route');
});

test('le cookie de session est exigé dans le document exactement sur les routes qui branchent requireAuth', () => {
  const document = loadOpenApiDocument();
  const expected = listExpressRoutes(createApp()).filter((r) => r.protectedByAuth).map((r) => r.route).sort();
  const documented = listDocumentedOperations(document).filter((r) => r.protectedByAuth).map((r) => r.route).sort();

  // Garde-fou du test lui-même : si la détection de requireAuth ne
  // trouvait plus aucune route protégée, la comparaison ne prouverait rien.
  assert.ok(expected.length > 0, 'aucune route protégée trouvée : la détection de requireAuth ne marche plus');
  assert.ok(expected.includes('GET /api/auth/me'));
  assert.ok(expected.includes('GET /api/passport/{countryCode}'));
  assert.deepEqual(documented, expected);
  // Le nom du cookie décrit est celui que l'API pose vraiment.
  assert.deepEqual(document.components.securitySchemes.sessionCookie, {
    type: 'apiKey',
    in: 'cookie',
    name: 'elsewhere_session',
    description: document.components.securitySchemes.sessionCookie.description,
  });
});

test('openapi.yaml est un document OpenAPI 3.1 valide', async () => {
  const document = loadOpenApiDocument();
  const validator = new Validator();

  const result = await validator.validate(document);

  assert.equal(document.openapi.startsWith('3.1'), true);
  assert.deepEqual(result.errors, undefined);
  assert.equal(result.valid, true);
});

test('les exemples de corps des comptes et des moments passent la validation Zod de leur route', () => {
  const document = loadOpenApiDocument();
  const cases = [
    [registerBody, requestExample(document, '/api/auth/register', 'post', 'inscription')],
    [loginBody, requestExample(document, '/api/auth/login', 'post', 'connexion')],
    [keepBody, requestExample(document, '/api/moments', 'post', 'parUnTheme')],
    [keepBody, requestExample(document, '/api/moments', 'post', 'parUnLieuSansTitre')],
  ];

  for (const [schema, example] of cases) {
    const result = schema.safeParse(example);
    assert.equal(result.success, true, JSON.stringify(result.error?.issues));
  }
});

test('un corps d\'inscription invalide reçoit exactement la réponse 400 décrite', async (t) => {
  const document = loadOpenApiDocument();
  const url = await startValidationApp(t, registerBody);

  // Le même corps que le test HTTP des comptes (auth-routes.test.js).
  const response = await sendRequest(url, {
    method: 'POST',
    body: { email: 'pas-un-email', password: 'court', consent: false },
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.json, badRequestExample(document, '/api/auth/register', 'post'));
});

test('un corps de connexion invalide reçoit exactement la réponse 400 décrite', async (t) => {
  const document = loadOpenApiDocument();
  const url = await startValidationApp(t, loginBody);

  const response = await sendRequest(url, {
    method: 'POST',
    body: { email: 'pas-un-email', password: '' },
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.json, badRequestExample(document, '/api/auth/login', 'post'));
});

test('un corps de moment invalide reçoit exactement la réponse 400 décrite', async (t) => {
  const document = loadOpenApiDocument();
  const url = await startValidationApp(t, keepBody);

  // Le même corps que le test HTTP des moments (moments-routes.test.js).
  const response = await sendRequest(url, {
    method: 'POST',
    body: { stationId: 'abc', themeSlug: '../auth', seenTitle: 42 },
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.json, badRequestExample(document, '/api/moments', 'post'));
});

test('GET /api/openapi.json renvoie le document brut, et GET /api/docs/ la page de documentation', async (t) => {
  const baseUrl = await startApp(t, createApp());

  const raw = await fetch(`${baseUrl}/api/openapi.json`);
  const page = await fetch(`${baseUrl}/api/docs/`);
  const script = await fetch(`${baseUrl}/api/docs/swagger-ui-bundle.js`);

  assert.equal(raw.status, 200);
  assert.deepEqual(await raw.json(), loadOpenApiDocument());
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  const html = await page.text();
  assert.match(html, /<title>Elsewhere · documentation de l'API<\/title>/);
  // Les scripts de la page sont servis par l'API elle-même, jamais par un
  // autre site.
  assert.doesNotMatch(html, /<script[^>]+src=["']https?:/);
  assert.equal(script.status, 200);
});

test('la page de documentation est en lecture seule : « Try it out » est coupé pour toutes les méthodes', async (t) => {
  const baseUrl = await startApp(t, createApp());

  // Le script de démarrage de Swagger UI porte ses réglages : sans
  // supportedSubmitMethods vide, un visiteur connecté pourrait envoyer de
  // vraies requêtes (supprimer un moment) depuis la page.
  const init = await fetch(`${baseUrl}/api/docs/swagger-ui-init.js`);

  assert.equal(init.status, 200);
  assert.match(await init.text(), /"supportedSubmitMethods": \[\]/);
});

test('GET /api/docs, sans barre finale, redirige vers /api/docs/ pour que la page trouve ses fichiers', async (t) => {
  const baseUrl = await startApp(t, createApp());

  const response = await fetch(`${baseUrl}/api/docs`, { redirect: 'manual' });

  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), '/api/docs/');
});
