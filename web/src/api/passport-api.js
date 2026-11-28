// Rôle : les appels de l'historique des moments (F6, ELS-20) : le
// passeport par pays, les moments d'un pays, tous les moments, et la
// suppression d'un moment. Toutes ces routes demandent une session : sans
// elle, l'API répond 401. Chaque fonction passe par apiRequest() : aucun
// écran n'appelle fetch lui-même (ADR-0006).
//
// Garder un moment (POST /api/moments) n'est pas ici : il appartient à
// l'écoute et au bouton « Garder ce moment » (ELS-26).
import { ApiError, apiRequest } from './api-client.js'

// Le passeport du membre connecté. Ne reçoit rien ; renvoie
// [{ countryCode, countryName, momentCount, lastKeptAt }], du pays le plus
// récemment visité au plus ancien.
export async function getPassport() {
  const { countries } = await apiRequest('/passport')
  return countries
}

// Un pays du passeport. Reçoit le code du pays tel qu'il est lu dans
// l'adresse de l'écran ; renvoie { country, moments }, moments du plus
// récent au plus ancien. Lève une ApiError 404 si le membre n'a aucun
// moment dans ce pays.
export async function getPassportCountry(countryCode) {
  // Sécurité : le code vient de la barre d'adresse. encodeURIComponent
  // laisse passer « .. », qui ferait remonter l'appel d'un dossier
  // (/api/passport/../moments). On n'appelle donc l'API que pour deux
  // lettres, la même règle que l'API ; sinon, le pays est absent, sans
  // aucune requête.
  if (!/^[A-Za-z]{2}$/.test(countryCode)) throw new ApiError(404, 'Pays absent de votre passeport')
  return apiRequest(`/passport/${countryCode}`)
}

// Tous les moments du membre connecté, du plus récent au plus ancien. Ne
// reçoit rien ; renvoie un tableau de moments.
export async function getMoments() {
  const { moments } = await apiRequest('/moments')
  return moments
}

// Supprime un moment du membre connecté. Reçoit son identifiant (un nombre
// reçu de l'API). Ne renvoie rien. Lève une ApiError si l'API refuse
// (404 si le moment n'existe plus ou n'est pas à ce membre).
export async function deleteMoment(momentId) {
  await apiRequest(`/moments/${momentId}`, { method: 'DELETE' })
}
