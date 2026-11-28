// Rôle : couche « contrôleurs » du passeport (F6, ELS-20). Fait le lien
// entre HTTP et le service : lit le membre connecté (req.user, posé par
// requireAuth) et le code du pays validé (req.validated), appelle
// passport-service.js, puis écrit la réponse. Aucune règle métier ici.
import { getCountryMoments, getPassport } from '../services/passport-service.js';

// GET /api/passport. Répond 200 avec { countries } : les pays du membre
// connecté, du plus récemment visité au plus ancien.
export async function showPassport(req, res) {
  const countries = await getPassport(req.app.locals.db, req.user.id);
  res.json({ countries });
}

// GET /api/passport/:countryCode. Répond 200 avec { country, moments }. Un
// pays sans moment du membre part en 404 (levé par le service).
export async function showCountry(req, res) {
  const result = await getCountryMoments(req.app.locals.db, req.user.id, req.validated.params.countryCode);
  res.json(result);
}
