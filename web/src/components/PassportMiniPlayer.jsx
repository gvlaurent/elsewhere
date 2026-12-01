// Rôle : le mini-lecteur de la colonne passeport (ELS-97, ELS-100), en
// bas de la colonne, dans toutes les vues sauf Écoute (qui montre déjà le
// lecteur en grand) : un seul bouton lecture visible à la fois. Il montre
// la ville, son heure locale et la radio, avec un bouton lecture/pause :
//
//   (⏸)  Séoul, 17 h 24
//        Fred Film Radio
//
// Il ne possède aucun son : il lit et pilote le lecteur commun
// (usePlayer, PlayerProvider), comme la vue Écoute, avec le même bouton
// (PlayToggle) et la même heure locale (withLocalTime). Il est écrit pour
// servir aussi au tiroir replié du téléphone (ELS-110).
//
// Ce bouton ne lance jamais une nouvelle radio : il reprend ou met en
// pause celle qui est en cours, pendant le clic (règle Safari, ELS-65).
import { Link } from 'react-router'
import { usePlayer } from '../player/player-context.js'
import { withLocalTime } from '../time/local-time.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { PlayToggle } from './PlayToggle.jsx'

// Ne reçoit rien. Renvoie le mini-lecteur, ou rien s'il n'y a pas de radio.
export function PassportMiniPlayer() {
  const { station } = usePlayer()
  // L'heure locale avance chaque minute.
  const now = useCurrentMinute()
  if (!station) return null

  return (
    <section className="passport-mini" aria-label="Mini-lecteur">
      <PlayToggle className="passport-mini__toggle" iconSize={22} />
      {/* Toute la ligne ramène à la vue Écoute. */}
      <Link to="/lieux" className="passport-mini__link">
        <span className="visually-hidden">Revenir à l’écoute : </span>
        <span className="passport-mini__place">{withLocalTime(station.placeName, station.timezone, now)}</span>
        <span className="passport-mini__station">{station.name}</span>
      </Link>
    </section>
  )
}
