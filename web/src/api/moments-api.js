// Rôle : les appels des moments (F5). Ici, « Garder ce moment » depuis le
// lecteur (ELS-26). La route exige une session (401 sinon). Passe par
// apiRequest(), comme tous les appels (ADR-0006).
import { apiRequest } from './api-client.js'

// Garde un moment. Reçoit { stationId, themeSlug, seenTitle } (d'autres
// champs, comme stationName, peuvent être là : ils ne sont pas envoyés).
// - themeSlug : le thème d'entrée, ou null si l'on est entré par un lieu ;
// - seenTitle : le titre que l'écran affichait, ou null. Le serveur ne garde
//   un titre que s'il est égal au titre frais qu'il lit lui-même.
// Renvoie le moment créé. Lève une ApiError (401 sans session, 404…).
export async function keepMoment({ stationId, themeSlug, seenTitle }) {
  const { moment } = await apiRequest('/moments', {
    method: 'POST',
    body: { stationId, themeSlug, seenTitle },
  })
  return moment
}
