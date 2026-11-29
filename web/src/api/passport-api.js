// Rôle : les appels du passeport (F6, ELS-20), un par route de
// /api/passport décrite dans docs/architecture.md : les pays du membre et
// les moments d'un pays. Ces routes demandent une session : sans elle,
// l'API répond 401. Lister ou supprimer les moments passe par
// moments-api.js. Chaque fonction passe par apiRequest() (ADR-0006).
import { ApiError, apiRequest } from './api-client.js'

// Le passeport du membre connecté. Ne reçoit rien ; renvoie
// [{ countryCode, countryName, momentCount, lastKeptAt, lastLocalTime }],
// du pays le plus récemment visité au plus ancien.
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
