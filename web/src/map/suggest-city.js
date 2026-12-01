// Rôle : choisir la ville que le passeport fermé propose d'écouter en un
// clic, sur ordinateur (ELS-101, ADR-0026 section 9) : « Écouter Séoul,
// 18 h 24 ». Module pur : il ne connaît ni React ni le réseau. Il reçoit la
// liste des lieux, l'instant présent, une fonction qui lit le tableau du
// direct d'une ville et un tirage au hasard, ce qui le rend testable seul
// (suggest-city.test.js).
//
// La règle, sans changer l'API :
//   1. les candidates sont les villes où il est entre 18 h 00 et 22 h 59
//      (GET /api/places donne le fuseau de chaque ville) ;
//   2. mélangées au hasard, elles sont lues une par une, au plus 5, par le
//      cache commun de la carte (GET /api/places/:id/stations) ; la
//      première qui a une radio qui transmet ses titres (givesTitles ===
//      true, ELS-89) est choisie ;
//   3. sinon, ou sans candidate, une ville avec une radio, au hasard, avec
//      une seule lecture de plus : la sienne.
// Pourquoi « au plus 5 » : GET /api/places ne dit pas quelles villes ont
// une radio à titres. Chaque lecture coûte un appel, fait pendant que la
// couverture s'affiche ; 5 lectures suffisent presque toujours, et la
// limite empêche d'en faire 140 si aucune ville ne convient.
import { localDateTimeAt } from '../time/local-time.js'

// Le soir : de 18 h 00 à 22 h 59, heure de la ville.
const EVENING_FIRST_HOUR = 18
const EVENING_LAST_HOUR = 22

// Le nombre maximal de tableaux du direct lus parmi les villes du soir.
export const MAX_BOARD_READS = 5

// L'heure (0 à 23) sur place à un instant donné. Reçoit un fuseau IANA (ou
// null) et une Date. Renvoie un entier, ou null pour un fuseau absent ou
// inconnu : une ville dont on ne sait pas l'heure n'est jamais « du soir ».
function localHour(timeZone, date) {
  // localDateTimeAt écrit « 2026-12-01T18:24:00 » : l'heure est aux
  // caractères 11 et 12.
  const text = localDateTimeAt(timeZone, date)
  return text === null ? null : Number(text.slice(11, 13))
}

// Les villes où c'est le soir. Reçoit la liste des lieux et l'instant
// présent ; renvoie une nouvelle liste, dans le même ordre.
export function eveningPlaces(places, now) {
  return places.filter((place) => {
    const hour = localHour(place.timezone, now)
    return hour !== null && hour >= EVENING_FIRST_HOUR && hour <= EVENING_LAST_HOUR
  })
}

// Mélange une liste (algorithme de Fisher-Yates : chaque ordre a la même
// chance). Reçoit la liste et un tirage au hasard (comme Math.random : un
// nombre de 0 inclus à 1 exclu). Renvoie une nouvelle liste ; l'originale
// n'est pas touchée.
export function shuffle(list, random) {
  const mixed = [...list]
  for (let index = mixed.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1))
    ;[mixed[index], mixed[other]] = [mixed[other], mixed[index]]
  }
  return mixed
}

// La radio à lancer dans une ville. Reçoit ses radios (tableau du direct).
// Renvoie la première qui transmet ses titres, sinon la première tout
// court, ou null sans radio. Jamais de faux titre : on préfère seulement
// une radio dont on sait qu'elle donne les siens.
export function pickStation(stations) {
  return stations.find((station) => station.givesTitles === true) ?? stations[0] ?? null
}

// Lit un tableau sans jamais lever d'erreur. Reçoit loadBoard et
// l'identifiant de la ville ; renvoie une promesse du tableau, ou de null
// si la lecture échoue (la ville est alors simplement passée).
async function readBoard(loadBoard, placeId) {
  try {
    return await loadBoard(placeId)
  } catch {
    return null
  }
}

// Choisit la ville suggérée. Reçoit un objet :
// - places : la liste de GET /api/places ({ id, timezone, stationCount… }) ;
// - now : l'instant présent (Date) ;
// - loadBoard(placeId) : une promesse du tableau { place, stations } ; en
//   pratique la lecture du cache commun de la carte (use-place-boards.js),
//   pour qu'une ville déjà lue ne soit jamais redemandée ;
// - random : un tirage au hasard (Math.random par défaut ; un faux dans
//   les tests).
// Renvoie une promesse de { placeId, stationId }, ou de null s'il n'y a
// rien à suggérer (aucune ville, ou plus aucune radio dans la ville de
// secours, ou sa lecture en échec).
export async function suggestCity({ places, now, loadBoard, random = Math.random }) {
  const candidates = shuffle(eveningPlaces(places, now), random).slice(0, MAX_BOARD_READS)
  // Asynchrone, et volontairement une ville après l'autre (pas de
  // Promise.all) : on s'arrête dès qu'une ville convient, sans lancer des
  // lectures dont on n'aura pas besoin.
  for (const place of candidates) {
    const board = await readBoard(loadBoard, place.id)
    const station = board?.stations.find((candidate) => candidate.givesTitles === true)
    if (station) return { placeId: place.id, stationId: station.id }
  }

  const withRadio = places.filter((place) => place.stationCount > 0)
  if (withRadio.length === 0) return null
  const fallback = withRadio[Math.floor(random() * withRadio.length)]
  const board = await readBoard(loadBoard, fallback.id)
  const station = board ? pickStation(board.stations) : null
  return station ? { placeId: fallback.id, stationId: station.id } : null
}
