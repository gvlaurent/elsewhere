// Rôle : les appels des moments (F5, F6), un par route de /api/moments
// décrite dans docs/architecture.md : garder un moment depuis le lecteur
// (ELS-26), lister tous les moments et en supprimer un (ELS-20). Toutes
// demandent une session : sans elle, l'API répond 401. Chaque fonction passe
// par apiRequest() : aucun écran n'appelle fetch lui-même (ADR-0006).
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

// Tous les moments du membre connecté, du plus récent au plus ancien. Ne
// reçoit rien ; renvoie un tableau de moments.
export async function getMoments() {
  const { moments } = await apiRequest('/moments')
  return moments
}

// Supprime un moment du membre connecté. Reçoit son identifiant (un nombre
// reçu de l'API) et, en option, { keepalive } : true pour une suppression
// envoyée pendant la fermeture de l'onglet (ELS-104). Ne renvoie rien.
// Lève une ApiError si l'API refuse (404 si le moment n'existe plus ou
// n'est pas à ce membre, 401 si la session a expiré).
export async function deleteMoment(momentId, { keepalive = false } = {}) {
  await apiRequest(`/moments/${momentId}`, { method: 'DELETE', keepalive })
}
