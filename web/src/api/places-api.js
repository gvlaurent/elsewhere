// Rôle : les appels des lieux et du tableau du direct (F1), un par route
// publique de l'API décrite dans docs/architecture.md. Aucun compte n'est
// demandé. Chaque fonction passe par apiRequest() (ADR-0006).
import { ApiError, apiRequest } from './api-client.js'

// Les lieux qui ont au moins une radio en direct, triés par pays en
// français puis par nom (l'API trie, ELS-70). Ne reçoit rien ; renvoie
// [{ id, name, countryCode, countryName, timezone, latitude, longitude,
// stationCount }].
export async function getPlaces() {
  const { places } = await apiRequest('/places')
  return places
}

// Le tableau du direct d'un lieu. Reçoit l'identifiant tel qu'il est lu dans
// l'adresse de l'écran ; renvoie { place, stations }, où chaque station est
// { id, name, streamUrl, homepageUrl, title } et title vaut null quand le
// titre est indisponible. Lève une ApiError 404 si le lieu est inconnu.
export async function getPlaceBoard(placeId) {
  // Sécurité : l'identifiant vient de la barre d'adresse, que n'importe qui
  // peut modifier. encodeURIComponent ne suffirait pas : il laisse passer
  // « .. », qui ferait remonter l'appel d'un dossier (/api/places/../…).
  // On n'appelle donc l'API que pour des chiffres seulement, la même règle
  // que l'API ; sinon le lieu est introuvable, sans aucune requête.
  if (!/^\d+$/.test(placeId)) throw new ApiError(404, 'Lieu introuvable')
  return apiRequest(`/places/${placeId}/stations`)
}

// « Surprends-moi » (ELS-70, ADR-0019) : une radio tirée au hasard par
// l'API. Ne reçoit rien ; renvoie { place, stations, stationId } (le
// tableau du direct du lieu tiré et la radio tirée), ou null si aucune
// radio n'est en direct (404). Lève une ApiError pour toute autre erreur.
export async function getRandomStation() {
  try {
    return await apiRequest('/places/random')
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}
