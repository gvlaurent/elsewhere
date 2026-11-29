// Rôle : les appels des thèmes (F2, ELS-24), un par route de l'API décrite
// dans docs/architecture.md. Chaque fonction passe par apiRequest() :
// aucun écran n'appelle fetch lui-même (ADR-0006).
import { apiRequest } from './api-client.js'

// Demande la liste fermée des thèmes. Ne reçoit rien ; renvoie
// [{ slug, name, stationCount }], dans l'ordre où l'écran les montre.
export async function getThemes() {
  const { themes } = await apiRequest('/themes')
  return themes
}

// Demande un thème et ses stations. Reçoit le slug lu dans l'adresse.
// Renvoie { theme, stations, neighbor } : neighbor est le thème voisin
// proposé quand le thème est vide, ou null. Lève une ApiError 404 si le
// thème n'existe pas.
export async function getThemeStations(slug) {
  // Sécurité : le slug vient de la barre d'adresse ; encodeURIComponent
  // l'empêche de changer le chemin demandé (« ../auth/me »).
  return apiRequest(`/themes/${encodeURIComponent(slug)}/stations`)
}

// La forme d'un slug de thème : minuscules, chiffres et tirets simples,
// 64 caractères au plus. C'est la même règle que themeSlugSchema côté API
// (api/src/config/themes.js) : à changer aux deux endroits ensemble.
const THEME_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
const THEME_SLUG_MAX_LENGTH = 64

// Reçoit un slug lu dans l'adresse (ThemeRoute, desktop-redirects.jsx,
// ELS-87). Renvoie true s'il a la forme d'un slug de thème, false sinon.
// Ne dit pas si le thème existe : seule la liste de l'API le sait.
export function isThemeSlug(slug) {
  return slug.length <= THEME_SLUG_MAX_LENGTH && THEME_SLUG_PATTERN.test(slug)
}
