// Rôle : les appels des lieux et du tableau du direct (F1), un par route
// publique de l'API décrite dans docs/architecture.md. Aucun compte n'est
// demandé. Chaque fonction passe par apiRequest() (ADR-0006).
import { ApiError, apiRequest } from './api-client.js'

// La fin d'adresse du filtre par thème (ELS-86, ADR-0021) : « ?theme=jazz »,
// ou rien sans thème. Reçoit le slug du thème, ou null / undefined.
// encodeURIComponent : le slug vient d'une liste de l'API, mais rien de ce
// qui entre dans une adresse ne doit pouvoir en changer la forme.
function themeQuery(themeSlug) {
  return themeSlug ? `?theme=${encodeURIComponent(themeSlug)}` : ''
}

// Les lieux qui ont au moins une radio en direct, triés par pays en
// français puis par nom (l'API trie, ELS-70). Reçoit, en option, le slug
// d'un thème : seuls les lieux qui ont une radio de ce thème, et
// stationCount ne compte qu'elles (ELS-86). Renvoie [{ id, name,
// countryCode, countryName, timezone, latitude, longitude, stationCount }].
export async function getPlaces(themeSlug) {
  const { places } = await apiRequest(`/places${themeQuery(themeSlug)}`)
  return places
}

// Le tableau du direct d'un lieu. Reçoit l'identifiant tel qu'il est lu dans
// l'adresse de l'écran et, en option, le slug d'un thème (seulement les
// radios de ce thème, ELS-86) ; renvoie { place, stations }, où chaque station est
// { id, name, streamUrl, homepageUrl, title } et title vaut null quand le
// titre n'est pas transmis. Lève une ApiError 404 si le lieu est inconnu.
export async function getPlaceBoard(placeId, themeSlug) {
  // Sécurité : l'identifiant vient de la barre d'adresse, que n'importe qui
  // peut modifier. encodeURIComponent ne suffirait pas : il laisse passer
  // « .. », qui ferait remonter l'appel d'un dossier (/api/places/../…).
  // On n'appelle donc l'API que pour des chiffres seulement, la même règle
  // que l'API ; sinon le lieu est introuvable, sans aucune requête.
  if (!/^\d+$/.test(placeId)) throw new ApiError(404, 'Lieu introuvable')
  return apiRequest(`/places/${placeId}/stations${themeQuery(themeSlug)}`)
}

// « Ailleurs » (ELS-100 ; avant, « Surprends-moi », ELS-70, ADR-0019) :
// une radio tirée au hasard par
// l'API. Reçoit, en option, le slug d'un thème : le tirage reste dans ce
// thème (ELS-86). Renvoie { place, stations, stationId } (le tableau du
// direct du lieu tiré et la radio tirée), ou null si aucune radio n'est en
// direct (404). Lève une ApiError pour toute autre erreur.
export async function getRandomStation(themeSlug) {
  try {
    return await apiRequest(`/places/random${themeQuery(themeSlug)}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}
