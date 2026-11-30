// Rôle : couche « routes » des stations (ELS-71). Associe chaque adresse
// sous /api/stations à son contrôleur, avec la validation des entrées
// (400). Route publique : pas de requireAuth, on écoute sans compte (PRD,
// principe n° 1). Seul l'identifiant est lu dans la requête : le reste de
// l'adresse (paramètres ?…) est ignoré, et le flux lu est celui de la base.
// Une limite par visiteur (429) passe avant tout le reste (ELS-90).
import { Router } from 'express';
import { z, pathId } from '../config/zod.js';
import { validate } from '../middlewares/validate.js';
import { getStationNowPlaying } from '../controllers/stations-controller.js';
import { createNowPlayingRateLimit } from '../middlewares/now-playing-rate-limit.js';

// L'identifiant de la station : chiffres seulement, entier positif
// (pathId, la même règle que pour les lieux, voir config/zod.js).
const stationParams = z.object({ id: pathId });

// Fabrique le routeur des stations. Ne reçoit rien ; renvoie un routeur
// Express neuf, avec son propre compteur de demandes, comme
// createAuthRoutes.
export function createStationsRoutes() {
  const router = Router();

  // Contrat commun avec le lecteur (ELS-25), qui l'appelle toutes les 30 s
  // pendant l'écoute, et avec les écrans qui montrent des titres dès leur
  // ouverture (ELS-90) : 200 { stationId, title, readAt }, 400, 404, 429.
  // La limite passe avant la validation : une demande mal formée compte.
  router.get('/:id/now-playing', createNowPlayingRateLimit(), validate({ params: stationParams }), getStationNowPlaying);

  return router;
}
