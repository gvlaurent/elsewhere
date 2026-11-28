// Rôle : la seule définition de la date longue de l'interface,
// « 28 novembre 2026 ». Partagée par le compte (date du consentement) et
// les moments (jour vécu sur place).

// Formateurs déjà prêts, un par fuseau : en créer un est coûteux. La clé
// « appareil » sert quand aucun fuseau n'est donné.
const formatters = new Map()

// Reçoit un instant (Date ou nombre de millisecondes) et, en option, un
// fuseau IANA ; sans fuseau, c'est celui de l'appareil. Renvoie la date en
// toutes lettres, « 28 novembre 2026 ».
export function formatLongDate(instant, timeZone) {
  const key = timeZone ?? 'appareil'
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone })
    formatters.set(key, formatter)
  }
  return formatter.format(instant)
}
