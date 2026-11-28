// Rôle : couche « routes » des lieux et du tableau du direct (F1). Associe
// chaque adresse sous /api/places à son contrôleur, avec la validation des
// entrées (400). Routes publiques : pas de requireAuth, on écoute sans
// compte (PRD, principe n° 1).
import { Router } from 'express';
import { z } from '../config/zod.js';
import { validate } from '../middlewares/validate.js';
import { getPlaceStations, getPlaces } from '../controllers/places-controller.js';

// L'identifiant arrive en texte dans l'adresse. On exige d'abord des
// chiffres seulement : une simple conversion en nombre accepterait aussi
// « 1e3 », « 0x10 » ou « 1 » précédé d'une espace. Puis on le convertit et
// on exige un entier positif : « abc », « 0 » ou « 1.5 » repartent en 400
// avant d'atteindre la base. Le plafond est celui du type integer de
// PostgreSQL : au-delà, la base lèverait une erreur (500).
const PG_INTEGER_MAX = 2_147_483_647;
const placeId = z
  .string()
  .regex(/^\d+$/, { error: 'Identifiant invalide : des chiffres seulement' })
  .transform(Number)
  .pipe(z.number().int().positive().max(PG_INTEGER_MAX));
const placeParams = z.object({ id: placeId });

// Fabrique le routeur des lieux. Ne reçoit rien ; renvoie un routeur
// Express neuf, comme createAuthRoutes.
export function createPlacesRoutes() {
  const router = Router();

  router.get('/', getPlaces);
  router.get('/:id/stations', validate({ params: placeParams }), getPlaceStations);

  return router;
}
