// Rôle : couche « routes » des lieux et du tableau du direct (F1). Associe
// chaque adresse sous /api/places à son contrôleur, avec la validation des
// entrées (400). Routes publiques : pas de requireAuth, on écoute sans
// compte (PRD, principe n° 1).
import { Router } from 'express';
import { z, pathId } from '../config/zod.js';
import { validate } from '../middlewares/validate.js';
import { getPlaceStations, getPlaces } from '../controllers/places-controller.js';

// L'identifiant du lieu : chiffres seulement, entier positif (pathId,
// partagé avec les autres routes, voir config/zod.js).
const placeParams = z.object({ id: pathId });

// Fabrique le routeur des lieux. Ne reçoit rien ; renvoie un routeur
// Express neuf, comme createAuthRoutes.
export function createPlacesRoutes() {
  const router = Router();

  router.get('/', getPlaces);
  router.get('/:id/stations', validate({ params: placeParams }), getPlaceStations);

  return router;
}
