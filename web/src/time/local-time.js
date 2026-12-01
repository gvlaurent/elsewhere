// Rôle : l'heure locale d'un lieu, calculée dans le navigateur à partir de
// son fuseau IANA (« Africa/Dakar »), sans appel à l'API (ADR-0007). Le
// navigateur connaît déjà les fuseaux et leurs changements d'heure.

// Formateurs déjà prêts, un par fuseau : en créer un est coûteux, et l'écran
// des lieux redessine chaque heure locale toutes les minutes.
const formatters = new Map()

// Reçoit un fuseau IANA et un instant (Date). Renvoie l'heure de ce lieu à
// la française, « 21 h 58 », ou null si le navigateur ne connaît pas ce
// fuseau (l'écran n'affiche alors pas d'heure plutôt que de planter).
export function formatLocalTime(timeZone, date) {
  let formatter = formatters.get(timeZone)
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat('fr-FR', {
        timeZone,
        hour: 'numeric',
        minute: '2-digit',
        hourCycle: 'h23', // de 0 à 23 h, jamais « 24 h 05 »
      })
    } catch {
      // Intl lève une RangeError pour un fuseau inconnu.
      return null
    }
    formatters.set(timeZone, formatter)
  }
  // formatToParts découpe « 21:58 » en morceaux : on garde l'heure et les
  // minutes, et on écrit « 21 h 58 » comme les maquettes.
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]))
  return `${parts.hour} h ${parts.minute}`
}

// Un texte suivi de l'heure locale : « Nigeria, 22 h 58 » dans la vue
// Écoute, « Lagos, 22 h 58 » dans le mini-lecteur (maquette Atlas,
// ELS-100). Existe pour que les deux écrivent l'heure de la même façon, au
// lieu de recopier chacun le même calcul. Reçoit le texte, le fuseau IANA
// (ou null) et l'instant présent (Date). Renvoie « texte, heure », ou le
// texte seul si le fuseau manque ou est inconnu : jamais une heure inventée.
export function withLocalTime(label, timeZone, date) {
  const time = timeZone ? formatLocalTime(timeZone, date) : null
  return time ? `${label}, ${time}` : label
}

// Formateurs de la date et de l'heure complètes, un par fuseau.
const dateTimeFormatters = new Map()

// La date et l'heure sur place à un instant donné, écrites comme l'API
// écrit l'heure locale d'un moment (« 2026-11-30T22:05:00 », sans fuseau,
// à la minute). Existe pour le tampon du visiteur (ELS-103) : le moment en
// attente note l'heure sur place au toucher, que formatMomentShortTime
// sait ensuite écrire. Reçoit un fuseau IANA (ou null) et un instant
// (Date). Renvoie le texte, ou null sans fuseau ou pour un fuseau inconnu :
// jamais une heure inventée.
export function localDateTimeAt(timeZone, date) {
  if (!timeZone) return null
  let formatter = dateTimeFormatters.get(timeZone)
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    } catch {
      return null // fuseau inconnu (RangeError)
    }
    dateTimeFormatters.set(timeZone, formatter)
  }
  // formatToParts : chaque nombre à part, sans dépendre de l'ordre ni des
  // séparateurs de la langue choisie.
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00`
}
