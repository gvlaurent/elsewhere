// Rôle : couche « contrôleurs » des thèmes (F2). Fait le lien entre HTTP et
// le service : lit les données validées, appelle themes-service.js, écrit la
// réponse. Aucune règle métier ici.
import { getThemeWithStations, listThemes } from '../services/themes-service.js';

// GET /api/themes. Répond 200 avec { themes } : les 11 thèmes de la liste
// fermée et leur nombre de stations actives.
export async function getThemes(req, res) {
  const themes = await listThemes(req.app.locals.db);
  res.json({ themes });
}

// GET /api/themes/:slug/stations. Répond 200 avec { theme, stations,
// neighbor }. Un thème hors de la liste part en 404 (levé par le service,
// traduit par la gestion d'erreurs centrale).
export async function getThemeStations(req, res) {
  const result = await getThemeWithStations(req.app.locals.db, req.validated.params.slug);
  res.json(result);
}
