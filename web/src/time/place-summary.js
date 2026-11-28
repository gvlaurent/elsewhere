// Rôle : la petite ligne qui résume un lieu, « 21 h 58 · 7 radios en
// direct », écrite pareil sur l'écran des lieux (maquette 01) et dans
// l'en-tête du tableau du direct (maquette 02). Une seule fonction pour
// les deux écrans : ils ne peuvent pas diverger.
import { formatLocalTime } from './local-time.js'

// Reçoit le lieu { timezone, stationCount } et l'instant présent (Date).
// Renvoie « 21 h 58 · 7 radios en direct ». Si le navigateur ne connaît pas
// le fuseau, l'heure est omise plutôt qu'inventée : « 7 radios en direct ».
export function placeSummary({ timezone, stationCount }, now) {
  return [formatLocalTime(timezone, now), radioCount(stationCount)].filter(Boolean).join(' · ')
}

// Reçoit un nombre de radios ; renvoie « 1 radio en direct » ou
// « 7 radios en direct ».
function radioCount(count) {
  return count === 1 ? '1 radio en direct' : `${count} radios en direct`
}
