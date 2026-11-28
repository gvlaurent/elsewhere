// Rôle : les textes de date des écrans de moments (F6, ELS-20). L'heure
// locale d'un moment est calculée une fois pour toutes par le serveur,
// avec le fuseau du lieu (ADR-0009) : le navigateur la recopie telle
// quelle, sans jamais lui appliquer un fuseau.

// « 28 novembre 2026 » : seul le nom du mois demande Intl. Le calcul se
// fait en UTC, qui n'a jamais de changement d'heure : le jour donné reste
// le jour écrit, quel que soit le fuseau de l'appareil.
const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

// Reçoit localTime, l'heure sur place renvoyée par l'API, en texte sans
// fuseau (« 2026-11-28T21:30:00 »). Renvoie « 28 novembre 2026 à 21 h 30 »,
// ou null si le texte n'a pas cette forme (l'écran n'écrit alors pas
// d'heure plutôt que d'en inventer une).
export function formatMomentLocalTime(localTime) {
  // Contournement : new Date('2026-11-28T21:30:00') lirait ce texte dans le
  // fuseau de l'appareil, et le décalerait à l'affichage dans certains cas.
  // On découpe donc le texte nous-mêmes, nombre par nombre.
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(localTime ?? '')
  if (!match) return null
  const [, year, month, day, hour, minute] = match.map(Number)
  const date = DATE_FORMAT.format(Date.UTC(year, month - 1, day))
  return `${date} à ${hour} h ${String(minute).padStart(2, '0')}`
}

// Reçoit un nombre de moments ; renvoie « 1 moment » ou « 3 moments ».
export function formatMomentCount(count) {
  return count === 1 ? '1 moment' : `${count} moments`
}
