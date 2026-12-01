// Rôle : le mini-lecteur de la colonne passeport (ELS-97), en bas de la
// colonne, dans toutes les vues sauf Écoute (qui montre déjà le lecteur en
// grand). Il montre la ville, son heure locale et la radio, avec un bouton
// lecture/pause :
//
//   (⏸)  Lagos · 22 h 58
//        Cool FM
//
// Il ne possède aucun son : il lit et pilote le lecteur commun
// (usePlayer, PlayerProvider), comme la vue Écoute. Il est écrit pour
// servir aussi au tiroir replié du téléphone (ELS-110).
//
// Règle Safari et ELS-65 : resume() est appelé pendant le clic lui-même,
// sans rien attendre. Ce bouton ne lance jamais une nouvelle radio : il
// reprend ou met en pause celle qui est en cours.
import { Link } from 'react-router'
import { isSoundOn, toggleLabel, usePlayer } from '../player/player-context.js'
import { formatLocalTime } from '../time/local-time.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { Icon } from './Icon.jsx'

// Ne reçoit rien. Renvoie le mini-lecteur, ou rien s'il n'y a pas de radio.
export function PassportMiniPlayer() {
  const { station, status, pause, resume } = usePlayer()
  // L'heure locale avance chaque minute.
  const now = useCurrentMinute()
  if (!station) return null

  const isOn = isSoundOn(status)
  const time = station.timezone ? formatLocalTime(station.timezone, now) : null
  return (
    <section className="passport-mini" aria-label="Mini-lecteur">
      <button
        type="button"
        className="passport-mini__toggle"
        aria-label={toggleLabel(station.name, isOn)}
        onClick={isOn ? pause : resume}
      >
        <Icon name={isOn ? 'pause' : 'play'} size={22} />
      </button>
      {/* Toute la ligne ramène à la vue Écoute. */}
      <Link to="/lieux" className="passport-mini__link">
        <span className="visually-hidden">Revenir à l’écoute : </span>
        <span className="passport-mini__place">{time ? `${station.placeName} · ${time}` : station.placeName}</span>
        <span className="passport-mini__station">{station.name}</span>
      </Link>
    </section>
  )
}
