// Rôle : couche « routes » des lieux et du tableau du direct (F1). Associe
// chaque adresse sous /api/places à son contrôleur, avec la validation des
// entrées (400). Routes publiques : pas de requireAuth, on écoute sans
// compte (PRD, principe n° 1).
import { Router } from 'express';
import { z, pathId } from '../config/zod.js';
import { validate } from '../middlewares/validate.js';
import { getPlaceStations, getPlaces, getRandomStation } from '../controllers/places-controller.js';

// L'identifiant du lieu : chiffres seulement, entier positif (pathId,
// partagé avec les autres routes, voir config/zod.js).
const placeParams = z.object({ id: pathId });

// « Surprends-moi » ne prend aucun paramètre : strict() refuse en 400 tout
// paramètre de requête (?…), au lieu de l'ignorer sans le dire.
const randomQuery = z.object({}).strict();

// Fabrique le routeur des lieux. Ne reçoit rien ; renvoie un routeur
// Express neuf, comme createAuthRoutes.
export function createPlacesRoutes() {
  const router = Router();

  router.get('/', getPlaces);
  // Avant « /:id/stations » par lisibilité ; les deux ne se confondent pas
  // (un seul segment ici, deux là-bas).
  router.get('/random', validate({ query: randomQuery }), getRandomStation);
  router.get('/:id/stations', validate({ params: placeParams }), getPlaceStations);

  return router;
}
