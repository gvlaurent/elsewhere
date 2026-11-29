// Rôle : couche « contrôleurs » des stations (ELS-71). Fait le lien entre
// HTTP et le service du titre en cours : lit l'identifiant validé, le pool
// et le service rangés dans app.locals, écrit la réponse JSON. Aucune
// règle métier ici.

// GET /api/stations/:id/now-playing. Répond 200 avec { stationId, title,
// readAt }. Une station inconnue ou masquée part en 404 (levé par le
// service, traduit par la gestion d'erreurs centrale).
export async function getStationNowPlaying(req, res) {
  const { db, nowPlaying } = req.app.locals;
  const result = await nowPlaying.getNowPlaying(db, req.validated.params.id);
  res.json(result);
}
