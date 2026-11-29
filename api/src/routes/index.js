// Rôle : rassemble toutes les routes de l'API sous un seul routeur.
// app.js n'importe que ce fichier : ajouter une ressource se fait ici.
import { Router } from 'express';
import healthRoutes from './health-routes.js';
import { createAuthRoutes } from './auth-routes.js';
import { createPlacesRoutes } from './places-routes.js';
import { createMomentsRoutes } from './moments-routes.js';
import { createThemesRoutes } from './themes-routes.js';
import { createPassportRoutes } from './passport-routes.js';
import { createStationsRoutes } from './stations-routes.js';
import { createDocsRoutes } from './docs-routes.js';

// Fabrique le routeur de l'API. Ne reçoit rien ; renvoie un routeur Express
// neuf à chaque appel (voir createAuthRoutes).
export function createRoutes() {
  const router = Router();

  router.use('/health', healthRoutes);
  router.use('/auth', createAuthRoutes());
  router.use('/places', createPlacesRoutes());
  router.use('/moments', createMomentsRoutes());
  router.use('/themes', createThemesRoutes());
  router.use('/passport', createPassportRoutes());
  router.use('/stations', createStationsRoutes());
  // Documentation de l'API (ELS-29) : /api/openapi.json et /api/docs/.
  router.use(createDocsRoutes());

  return router;
}
