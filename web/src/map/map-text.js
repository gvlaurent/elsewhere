// Rôle : les textes de la carte Atlas de l'ordinateur (ELS-98) : le nom
// accessible de chaque point (ce que lit un lecteur d'écran) et
// l'étiquette de la ville choisie (« 17 h 24, 24 radios »). Réunis ici pour
// que l'info-bulle, l'étiquette et les noms disent la même chose.
import { formatLocalTime } from '../time/local-time.js'

// « 1 radio », « 24 radios ». Reçoit le nombre ; renvoie le texte.
function radioCount(count) {
  return count === 1 ? '1 radio' : `${count} radios`
}

// Le nom accessible d'une ville, comme le demande le ticket : « Séoul,
// Corée du Sud, 24 radios ». Reçoit le lieu de GET /api/places ; renvoie
// le texte.
export function cityName({ name, countryName, stationCount }) {
  return `${name}, ${countryName}, ${radioCount(stationCount)}`
}

// L'étiquette d'une ville : son heure locale (celle de son fuseau, pas
// celle de l'auditeur) et son nombre de radios. Reçoit le lieu et l'instant
// présent ; renvoie « 17 h 24, 24 radios ». Si le fuseau est inconnu du
// navigateur, l'heure est omise plutôt qu'inventée.
export function cityCaption({ timezone, stationCount }, now) {
  return [formatLocalTime(timezone, now), radioCount(stationCount)].filter(Boolean).join(', ')
}

// Le nom accessible d'un point groupé (ELS-98) : « 3 villes : Paris,
// Bruxelles, Amsterdam ». Reçoit les lieux du point ; renvoie le texte.
export function groupName(places) {
  return `${places.length} villes : ${places.map((place) => place.name).join(', ')}`
}

// Les indices de la carte, sous la ville choisie, quand son choix n'a pas
// pu lancer de son (ELS-98) : ses radios ne sont pas encore lues (le geste
// suivant jouera), ou elle n'a aucune radio en direct. « Choisis-la » vaut
// pour la souris comme pour le clavier, sur la carte comme dans la
// recherche (ELS-99).
export const SECOND_CLICK_HINT = 'Choisis-la encore pour écouter.'
export const NO_RADIO_HINT = 'Aucune radio en direct ici pour l’instant.'

// Les indices d'une ligne de Mes moments (ELS-104), quand son clic n'a pas
// pu relancer la radio : son tableau n'est pas encore lu (le geste suivant
// sur la même ligne jouera : « le », c'est le moment), sa ville n'est plus
// sur la carte, ou sa radio n'y est plus en direct.
export const REPLAY_AGAIN_HINT = 'Choisis-le encore pour écouter.'
export const NOT_LIVE_HINT = 'Cette radio n’est plus en direct.'

// « Lima n'est plus sur la carte. » Reçoit le nom de la ville ; renvoie le
// texte.
export function offMapHint(placeName) {
  return `${placeName} n’est plus sur la carte.`
}

// La phrase annoncée au lecteur d'écran avec un indice : « Lagos :
// choisis-la encore pour écouter. ». Reçoit le nom de la ville et l'indice ; renvoie
// le texte.
export function hintAnnouncement(placeName, hint) {
  return `${placeName} : ${hint.charAt(0).toLowerCase()}${hint.slice(1)}`
}
