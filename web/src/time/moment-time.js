// Rôle : les textes de date des écrans de moments (F6, ELS-20). L'heure
// locale d'un moment est calculée une fois pour toutes par le serveur,
// avec le fuseau du lieu (ADR-0009) : le navigateur la recopie telle
// quelle, sans jamais lui appliquer un fuseau.
import { formatLongDate } from './long-date.js'

// Découpe une heure locale renvoyée par l'API, en texte sans fuseau
// (« 2026-11-28T21:30:00 »). Renvoie { year, month, day, hour, minute } en
// nombres, ou null si le texte n'a pas cette forme.
function parseLocalTime(localTime) {
  // Contournement : new Date('2026-11-28T21:30:00') lirait ce texte dans le
  // fuseau de l'appareil, et le décalerait à l'affichage dans certains cas.
  // On découpe donc le texte nous-mêmes, nombre par nombre.
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(localTime ?? '')
  if (!match) return null
  const [, year, month, day, hour, minute] = match.map(Number)
  return { year, month, day, hour, minute }
}

// Reçoit une heure locale de l'API. Renvoie le jour vécu sur place,
// « 28 novembre 2026 », ou null si le texte est illisible (l'écran n'écrit
// alors pas de date plutôt que d'en inventer une).
export function formatMomentLocalDate(localTime) {
  const parts = parseLocalTime(localTime)
  if (!parts) return null
  // Le jour est rangé comme un instant UTC et écrit en UTC, qui n'a jamais
  // de changement d'heure : le jour donné reste le jour écrit, quel que
  // soit le fuseau de l'appareil.
  return formatLongDate(Date.UTC(parts.year, parts.month - 1, parts.day), 'UTC')
}

// Reçoit une heure locale de l'API. Renvoie « 28 novembre 2026 à 21 h 30 »,
// ou null si le texte est illisible.
export function formatMomentLocalTime(localTime) {
  const parts = parseLocalTime(localTime)
  if (!parts) return null
  return `${formatMomentLocalDate(localTime)} à ${parts.hour} h ${String(parts.minute).padStart(2, '0')}`
}

// Le jour et le mois courts (« 30 nov. »), écrits en UTC pour la même
// raison que formatMomentLocalDate : le jour donné reste le jour écrit.
const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })

// Reçoit une heure locale de l'API. Renvoie le texte court d'un tampon du
// passeport (ELS-103), « 30 nov., 22 h 05 », ou null si le texte est
// illisible.
export function formatMomentShortTime(localTime) {
  const parts = parseLocalTime(localTime)
  if (!parts) return null
  const day = SHORT_DAY.format(Date.UTC(parts.year, parts.month - 1, parts.day))
  return `${day}, ${parts.hour} h ${String(parts.minute).padStart(2, '0')}`
}
