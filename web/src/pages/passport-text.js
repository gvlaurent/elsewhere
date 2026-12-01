// Rôle : les textes des écrans du passeport et des moments (F6, ELS-20),
// comme theme-text.js pour les thèmes.

// Reçoit un nombre de moments ; renvoie « 1 moment » ou « 3 moments ».
export function formatMomentCount(count) {
  return count === 1 ? '1 moment' : `${count} moments`
}

// Reçoit le nombre de villes tamponnées ces 7 derniers jours. Renvoie le
// titre des tampons de la vue Passeport (ELS-103) : « Cette semaine,
// 6 villes », « 1 ville », ou « aucune ville ».
export function formatWeekTitle(count) {
  if (count === 0) return 'Cette semaine, aucune ville'
  return `Cette semaine, ${count} ${count === 1 ? 'ville' : 'villes'}`
}

// Reçoit un nombre de pays ; renvoie « 1 pays traversé » ou « 42 pays
// traversés ». En français, 0 prend le singulier, comme 1.
export function formatCountryCount(count) {
  return `${count} pays ${count > 1 ? 'traversés' : 'traversé'}`
}

// Reçoit un nombre de moments ; renvoie « 1 moment gardé » ou « 12 moments
// gardés ».
export function formatKeptCount(count) {
  return count > 1 ? `${count} moments gardés` : `${count} moment gardé`
}
