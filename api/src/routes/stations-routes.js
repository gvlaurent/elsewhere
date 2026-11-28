// Rôle : couche « routes » des stations (ELS-71). Associe chaque adresse
// sous /api/stations à son contrôleur, avec la validation des entrées
// (400). Route publique : pas de requireAuth, on écoute sans compte (PRD,
// principe n° 1). Seul l'identifiant est lu dans la requête : le reste de
// l'adresse (paramètres ?…) est ignoré, et le flux lu est celui de la base.
import { Router } from 'express';
import { z } from '../config/zod.js';
import { validate } from '../middlewares/validate.js';
import { getStationNowPlaying } from '../controllers/stations-controller.js';

// L'identifiant arrive en texte dans l'adresse : chiffres seulement (pas
// « 1e3 », « 0x10 » ni « 1 » précédé d'une espace), puis un entier positif
// qui tient dans le type integer de PostgreSQL. Même règle que pour les
// lieux (places-routes.js).
const PG_INTEGER_MAX = 2_147_483_647;
const stationId = z
  .string()
  .regex(/^\d+$/, { error: 'Identifiant invalide : des chiffres seulement' })
  .transform(Number)
  .pipe(z.number().int().positive().max(PG_INTEGER_MAX));
const stationParams = z.object({ id: stationId });

// Fabrique le routeur des stations. Ne reçoit rien ; renvoie un routeur
// Express neuf, comme createPlacesRoutes.
export function createStationsRoutes() {
  const router = Router();

  // Contrat commun avec le lecteur (ELS-25), qui l'appelle toutes les 30 s
  // pendant l'écoute : 200 { stationId, title, readAt }, 400, 404.
  router.get('/:id/now-playing', validate({ params: stationParams }), getStationNowPlaying);

  return router;
}
