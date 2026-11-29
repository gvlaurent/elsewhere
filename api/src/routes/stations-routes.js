// Rôle : couche « routes » des stations (ELS-71). Associe chaque adresse
// sous /api/stations à son contrôleur, avec la validation des entrées
// (400). Route publique : pas de requireAuth, on écoute sans compte (PRD,
// principe n° 1). Seul l'identifiant est lu dans la requête : le reste de
// l'adresse (paramètres ?…) est ignoré, et le flux lu est celui de la base.
import { Router } from 'express';
import { z, pathId } from '../config/zod.js';
import { validate } from '../middlewares/validate.js';
import { getStationNowPlaying } from '../controllers/stations-controller.js';

// L'identifiant de la station : chiffres seulement, entier positif
// (pathId, la même règle que pour les lieux, voir config/zod.js).
const stationParams = z.object({ id: pathId });

// Fabrique le routeur des stations. Ne reçoit rien ; renvoie un routeur
// Express neuf, comme createPlacesRoutes.
export function createStationsRoutes() {
  const router = Router();

  // Contrat commun avec le lecteur (ELS-25), qui l'appelle toutes les 30 s
  // pendant l'écoute : 200 { stationId, title, readAt }, 400, 404.
  router.get('/:id/now-playing', validate({ params: stationParams }), getStationNowPlaying);

  return router;
}
