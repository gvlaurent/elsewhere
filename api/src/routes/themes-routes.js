// Rôle : couche « routes » des thèmes (F2, ELS-24). Associe chaque adresse
// sous /api/themes à son contrôleur, et branche avant lui la validation des
// entrées (400). Routes publiques, sans requireAuth : on écoute sans compte.
import { Router } from 'express';
import { z } from '../config/zod.js';
import { themeSlugSchema } from '../config/themes.js';
import { validate } from '../middlewares/validate.js';
import { getThemeStations, getThemes } from '../controllers/themes-controller.js';

// Le slug de l'adresse : sa forme est vérifiée par themeSlugSchema
// (config/themes.js, partagé avec les moments) ; mal formé, 400.
const themeParams = z.object({ slug: themeSlugSchema });

// Fabrique le routeur des thèmes. Ne reçoit rien ; renvoie un routeur Express.
export function createThemesRoutes() {
  const router = Router();

  router.get('/', getThemes);
  router.get('/:slug/stations', validate({ params: themeParams }), getThemeStations);

  return router;
}
