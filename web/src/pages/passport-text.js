// Rôle : les textes des écrans du passeport et des moments (F6, ELS-20),
// comme theme-text.js pour les thèmes.

// La seule règle de pluriel des textes du passeport : en français, 0 et 1
// prennent le singulier (« 0 moment », « 1 moment »), 2 et plus le
// pluriel. Reçoit le nombre, le mot au singulier et au pluriel ; renvoie
// le bon mot.
export function plural(count, singular, pluralForm) {
  return count > 1 ? pluralForm : singular
}

// Reçoit un nombre de moments ; renvoie « 1 moment » ou « 3 moments ».
export function formatMomentCount(count) {
  return `${count} ${plural(count, 'moment', 'moments')}`
}

// Reçoit le nombre de villes tamponnées ces 7 derniers jours. Renvoie le
// titre des tampons de la vue Passeport (ELS-103) : « Cette semaine,
// 6 villes », « 1 ville », ou « aucune ville ».
export function formatWeekTitle(count) {
  if (count === 0) return 'Cette semaine, aucune ville'
  return `Cette semaine, ${count} ${plural(count, 'ville', 'villes')}`
}

// Reçoit un nombre de pays ; renvoie « 1 pays traversé » ou « 42 pays
// traversés ».
export function formatCountryCount(count) {
  return `${count} pays ${plural(count, 'traversé', 'traversés')}`
}

// Reçoit un nombre de moments ; renvoie « 1 moment gardé » ou « 12 moments
// gardés ».
export function formatKeptCount(count) {
  return `${count} ${plural(count, 'moment gardé', 'moments gardés')}`
}

// Reçoit le nombre de moments de la vue Mes moments (ELS-104). Renvoie son
// sous-titre : « 8 tampons, du plus récent au plus ancien. Toi seul les
// vois. », « 1 tampon, … ».
export function formatMomentsLead(count) {
  return `${count} ${plural(count, 'tampon', 'tampons')}, du plus récent au plus ancien. Toi seul les vois.`
}
