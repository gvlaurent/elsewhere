// Rôle : couche « contrôleurs » des lieux (F1). Fait le lien entre HTTP et
// places-service.js : lit les données validées (req.validated) et le pool,
// appelle le service, écrit la réponse JSON. Aucune règle métier ici.
import { drawRandomStation, getPlaceBoard, listPlaces } from '../services/places-service.js';

// GET /api/places. Répond 200 avec { places }, les lieux qui ont au moins
// une station active.
export async function getPlaces(req, res) {
  const places = await listPlaces(req.app.locals.db);
  res.json({ places });
}

// GET /api/places/:id/stations. Répond 200 avec { place, stations }, le
// tableau du direct du lieu. Un lieu inconnu part en 404 (levé par le
// service, traduit par la gestion d'erreurs centrale).
export async function getPlaceStations(req, res) {
  const board = await getPlaceBoard(req.app.locals.db, req.validated.params.id);
  res.json(board);
}

// GET /api/places/random (« Surprends-moi », ELS-70). Répond 200 avec
// { place, stations, stationId } : le tableau du direct d'un lieu tiré au
// hasard et la radio tirée. Aucune radio en direct : 404 (levé par le
// service). no-store : le navigateur ne garde jamais un tirage, chaque
// demande en refait un.
export async function getRandomStation(req, res) {
  const draw = await drawRandomStation(req.app.locals.db);
  res.set('Cache-Control', 'no-store');
  res.json(draw);
}
