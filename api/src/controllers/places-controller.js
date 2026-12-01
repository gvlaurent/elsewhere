// Rôle : couche « contrôleurs » des lieux (F1). Fait le lien entre HTTP et
// places-service.js : lit les données validées (req.validated) et le pool,
// appelle le service, écrit la réponse JSON. Aucune règle métier ici.
// Seule la liste des lieux passe par la mémoire courte (ELS-119) ; le
// tableau du direct et le tirage restent lus à chaque demande (titres
// frais, jamais de faux titre).
import { drawRandomStation, getPlaceBoard, listPlaces } from '../services/places-service.js';

// Ce que le navigateur peut garder des listes publiques (ELS-119,
// ADR-0029) : une minute, partagée par tous (public), car la réponse ne
// dépend ni du compte ni d'un cookie. Le thème est dans l'adresse
// (?theme=), et le navigateur range chaque adresse à part : la liste d'un
// thème ne remplace jamais celle d'un autre. Posé seulement sur une
// réponse réussie : une erreur n'est jamais gardée.
export const PUBLIC_LIST_CACHE_CONTROL = 'public, max-age=60';

// Le slug du filtre par thème (?theme=, ELS-86), ou null sans filtre.
// Reçoit la requête, déjà validée.
function themeOf(req) {
  return req.validated.query.theme ?? null;
}

// GET /api/places. Répond 200 avec { places }, les lieux qui ont au moins
// une station active (du thème demandé, s'il y en a un).
// La liste passe par la mémoire courte du serveur (ELS-119, ADR-0029) : une
// clé par thème, « places: » sans thème. Un thème inconnu lève sa 404 dans
// listPlaces, et une erreur n'est jamais gardée : la réponse reste la même
// qu'avant la mémoire.
export async function getPlaces(req, res) {
  const themeSlug = themeOf(req);
  const places = await req.app.locals.memoCache.remember(`places:${themeSlug ?? ''}`, () =>
    listPlaces(req.app.locals.db, { themeSlug }),
  );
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
