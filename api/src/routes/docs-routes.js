// Rôle : couche « routes » de la documentation de l'API (C12, ELS-29).
// Publique et en lecture seule :
// - GET /api/openapi.json : le document OpenAPI brut (api/openapi.yaml lu
//   et converti en JSON), pour un outil ou un jury qui veut le relire ;
// - GET /api/docs/ : la page lisible, Swagger UI, dont tous les fichiers
//   (HTML, scripts, styles) sont servis par l'API elle-même, sans bouton
//   d'essai (ADR-0014).
import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { loadOpenApiDocument } from '../config/openapi-document.js';
import { createGetOpenApiDocument } from '../controllers/docs-controller.js';

// Réglages de la page Swagger UI.
const SWAGGER_UI_OPTIONS = {
  customSiteTitle: "Elsewhere · documentation de l'API",
  swaggerOptions: {
    // Sécurité et confidentialité : par défaut, Swagger UI envoie le
    // document au validateur en ligne de swagger.io pour afficher un badge.
    // On le coupe : la page ne parle à aucun autre site que l'API.
    validatorUrl: null,
    // Sécurité : la page est en lecture seule. Sans ce réglage, le bouton
    // « Try it out » enverrait de vraies requêtes avec le cookie du
    // visiteur : un membre connecté pourrait supprimer ses moments depuis
    // la documentation. Liste vide : aucune méthode ne peut être envoyée.
    supportedSubmitMethods: [],
  },
};

// Fabrique le routeur de la documentation. Ne reçoit rien ; renvoie un
// routeur Express à monter à la racine de /api (il porte deux adresses :
// /openapi.json et /docs). Le document est lu une seule fois, ici.
export function createDocsRoutes() {
  const router = Router();
  const document = loadOpenApiDocument();

  router.get('/openapi.json', createGetOpenApiDocument(document));

  // La page charge ses fichiers par des adresses relatives
  // (« ./swagger-ui.css ») : ouverte sur /api/docs sans barre finale, le
  // navigateur les chercherait dans /api/. On redirige donc vers /api/docs/.
  // req.originalUrl est l'adresse complète demandée, req.baseUrl le chemin
  // de montage (/api/docs) : leur égalité signale l'absence de barre.
  router.use('/docs', (req, res, next) => {
    if (req.originalUrl.split('?')[0] === req.baseUrl) {
      return res.redirect(301, `${req.baseUrl}/`);
    }
    next();
  });
  // serveFiles sert les fichiers de Swagger UI (paquet swagger-ui-dist,
  // installé avec l'API) et le script de démarrage qui contient le
  // document ; setup sert la page HTML. Ce sont des middlewares (use), pas
  // des routes de l'API : openapi.test.js ne les attend pas dans le document.
  router.use(
    '/docs',
    swaggerUi.serveFiles(document, SWAGGER_UI_OPTIONS),
    swaggerUi.setup(document, SWAGGER_UI_OPTIONS),
  );

  return router;
}
