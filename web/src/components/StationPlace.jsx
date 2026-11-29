// Rôle : le lieu d'une radio en cours et son heure locale, « Dakar, Sénégal
// · 21 h 58 heure locale ». Écrit à un seul endroit, partagé par l'écran
// Lecteur du téléphone (ELS-25) et le bandeau de lecture de l'ordinateur
// (ELS-86, ADR-0021). L'heure avance chaque minute (time/).
import { formatPlace } from '../pages/place-text.js'
import { formatLocalTime } from '../time/local-time.js'
import { useCurrentMinute } from '../time/use-current-minute.js'

// Reçoit la station en cours ({ placeName, countryName, timezone }) et, en
// option, la classe CSS du paragraphe (« lead » par défaut, celle de
// l'écran Lecteur). Renvoie le paragraphe ; sans fuseau connu, le lieu seul.
export function StationPlace({ station, className = 'lead' }) {
  const now = useCurrentMinute()
  const place = formatPlace(station)
  const time = station.timezone ? formatLocalTime(station.timezone, now) : null
  return <p className={className}>{time ? `${place} · ${time} heure locale` : place}</p>
}
