// Rôle : couche « routes » des thèmes (F2, ELS-24). Associe chaque adresse
// sous /api/themes à son contrôleur, et branche avant lui la validation des
// entrées (400). Routes publiques, sans requireAuth : on écoute sans compte.
import { Router } from 'express';
import { z } from '../config/zod.js';
import { validate } from '../middlewares/validate.js';
import { getStationsOfTheme, getThemes } from '../controllers/themes-controller.js';

// Forme d'un slug, la même que la contrainte CHECK de la table themes
// (migration 001) : minuscules, chiffres et tirets. Un texte d'une autre
// forme est refusé (400) avant d'atteindre le service ; un slug bien formé
// mais hors de la liste fermée part en 404 depuis le service.
const themeParams = z.object({
  slug: z.string().max(64).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Thème mal formé'),
});

// Fabrique le routeur des thèmes. Ne reçoit rien ; renvoie un routeur Express.
export function createThemesRoutes() {
  const router = Router();

  router.get('/', getThemes);
  router.get('/:slug/stations', validate({ params: themeParams }), getStationsOfTheme);

  return router;
}
