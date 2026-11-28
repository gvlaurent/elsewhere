// Rôle : les appels des moments (F5, F6), un par route de /api/moments
// décrite dans docs/architecture.md. Toutes demandent une session : sans
// elle, l'API répond 401. Chaque fonction passe par apiRequest() : aucun
// écran n'appelle fetch lui-même (ADR-0006).
import { apiRequest } from './api-client.js'

// Tous les moments du membre connecté, du plus récent au plus ancien. Ne
// reçoit rien ; renvoie un tableau de moments.
export async function getMoments() {
  const { moments } = await apiRequest('/moments')
  return moments
}

// Supprime un moment du membre connecté. Reçoit son identifiant (un nombre
// reçu de l'API). Ne renvoie rien. Lève une ApiError si l'API refuse
// (404 si le moment n'existe plus ou n'est pas à ce membre, 401 si la
// session a expiré).
export async function deleteMoment(momentId) {
  await apiRequest(`/moments/${momentId}`, { method: 'DELETE' })
}
