// Rôle : couche « contrôleurs » des lieux (F1). Fait le lien entre HTTP et
// places-service.js : lit les données validées (req.validated) et le pool,
// appelle le service, écrit la réponse JSON. Aucune règle métier ici.
// La mémoire courte de l'application (ELS-119) est passée au service avec
// le pool ; c'est le service qui décide ce qu'il y garde.
import { PUBLIC_LIST_CACHE_CONTROL } from '../config/cache-control.js';
import { drawRandomStation, getPlaceBoard, listPlaces } from '../services/places-service.js';

// Le slug du filtre par thème (?theme=, ELS-86), ou null sans filtre.
// Reçoit la requête, déjà validée.
function themeOf(req) {
  return req.validated.query.theme ?? null;
}

// GET /api/places. Répond 200 avec { places }, les lieux qui ont au moins
// une station active (du thème demandé, s'il y en a un), avec un cache
// d'une minute dans le navigateur (ELS-119, ADR-0029).
export async function getPlaces(req, res) {
  const places = await listPlaces(req.app.locals.db, {
    themeSlug: themeOf(req),
    memo: req.app.locals.memoCache,
  });
  res.set('Cache-Control', PUBLIC_LIST_CACHE_CONTROL);
  res.json({ places });
}

// GET /api/places/:id/stations. Répond 200 avec { place, stations }, le
// tableau du direct du lieu (seulement les radios du thème demandé, s'il y
// en a un). Un lieu ou un thème inconnu part en 404 (levé par le
// service, traduit par la gestion d'erreurs centrale).
export async function getPlaceStations(req, res) {
  const board = await getPlaceBoard(req.app.locals.db, req.validated.params.id, {
    themeSlug: themeOf(req),
  });
  res.json(board);
}

// GET /api/places/random (« Surprends-moi », ELS-70). Répond 200 avec
// { place, stations, stationId } : le tableau du direct d'un lieu tiré au
// hasard et la radio tirée (dans le thème demandé, s'il y en a un). Aucune
// radio en direct, ou thème inconnu : 404 (levé par le
// service). no-store : le navigateur ne garde jamais un tirage, chaque
// demande en refait un.
export async function getRandomStation(req, res) {
  const draw = await drawRandomStation(req.app.locals.db, { themeSlug: themeOf(req) });
  res.set('Cache-Control', 'no-store');
  res.json(draw);
}
