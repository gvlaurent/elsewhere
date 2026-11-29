// Rôle : couche « routes » des lieux et du tableau du direct (F1). Associe
// chaque adresse sous /api/places à son contrôleur, avec la validation des
// entrées (400). Les trois routes acceptent un seul paramètre de requête,
// facultatif : ?theme=<slug>, le filtre par thème de la page des lieux sur
// ordinateur (ELS-86, ADR-0021). Routes publiques : pas de requireAuth, on
// écoute sans compte (PRD, principe n° 1).
import { Router } from 'express';
import { z, pathId } from '../config/zod.js';
import { themeSlugSchema } from '../config/themes.js';
import { validate } from '../middlewares/validate.js';
import { getPlaceStations, getPlaces, getRandomStation } from '../controllers/places-controller.js';

// L'identifiant du lieu : chiffres seulement, entier positif (pathId,
// partagé avec les autres routes, voir config/zod.js).
const placeParams = z.object({ id: pathId });

// Le filtre par thème (ELS-86) : ?theme=<slug>, facultatif. Sa forme est
// vérifiée par themeSlugSchema (partagé avec les thèmes et les moments) :
// mal formé ou vide, 400 ; bien formé mais hors de la liste fermée, 404
// depuis le service. strict() refuse en 400 tout autre paramètre (?…), au
// lieu de l'ignorer sans le dire.
const themeQuery = z.object({ theme: themeSlugSchema.optional() }).strict();

// Fabrique le routeur des lieux. Ne reçoit rien ; renvoie un routeur
// Express neuf, comme createAuthRoutes.
export function createPlacesRoutes() {
  const router = Router();

  router.get('/', validate({ query: themeQuery }), getPlaces);
  // Avant « /:id/stations » par lisibilité ; les deux ne se confondent pas
  // (un seul segment ici, deux là-bas).
  router.get('/random', validate({ query: themeQuery }), getRandomStation);
  router.get('/:id/stations', validate({ params: placeParams, query: themeQuery }), getPlaceStations);

  return router;
}
