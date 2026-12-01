// Rôle : les appels d'une station. Pour l'instant un seul : le titre en
// cours, demandé par le lecteur pendant la lecture (ELS-25), et par les
// écrans qui montrent des titres dès leur ouverture (ELS-90). La route est
// celle du contrat commun avec ELS-71 : GET /api/stations/:id/now-playing,
// publique, qui renvoie { stationId, title, readAt }. Passe par
// apiRequest(), comme tous les appels (ADR-0006).
import { ApiError, apiRequest } from './api-client.js'

// Demande le titre en cours d'une station. Reçoit son identifiant (nombre)
// et, en option, { signal } : le signal d'un AbortController, qui coupe la
// demande quand l'écran qui l'a lancée est quitté (use-live-titles.js,
// ELS-90). Renvoie { title, readAt } : title est le texte « Artiste – Titre » ou
// null (titre non transmis par la radio), readAt l'heure de sa lecture ou null. Lève une
// ApiError si l'API refuse ou ne répond pas.
export async function getNowPlaying(stationId, { signal } = {}) {
  // Sécurité : on n'appelle l'API qu'avec un entier positif, la même règle
  // que l'API. Rien d'autre ne peut changer le chemin demandé.
  if (!Number.isInteger(stationId) || stationId <= 0) throw new ApiError(404, 'Station introuvable')
  const data = await apiRequest(`/stations/${stationId}/now-playing`, { signal })
  // Jamais de faux titre : on ne croit que du texte. Une réponse d'une autre
  // forme compte comme « titre non transmis par la radio ».
  if (typeof data?.title !== 'string') return { title: null, readAt: null }
  return { title: data.title, readAt: typeof data.readAt === 'string' ? data.readAt : null }
}
