// Rôle : le mini-lecteur (maquette 04, ELS-25), au-dessus de la barre
// d'onglets dès qu'une radio est lancée. Il montre la station et son titre
// (ou son état : chargement, panne, son bloqué), un bouton lecture ou
// pause, et mène à l'écran Lecteur. Il se cache sur l'écran Lecteur, qui
// montre déjà tout cela en grand.
import { Link, useLocation } from 'react-router'
import { usePlayer } from '../player/player-context.js'
import { Icon } from './Icon.jsx'

// Ne reçoit rien. Renvoie le mini-lecteur, ou rien s'il n'y a pas de radio.
export function MiniPlayer() {
  const { station, status, nowPlaying, pause, resume } = usePlayer()
  const { pathname } = useLocation()
  if (!station || pathname === '/lecteur') return null

  const isOn = status === 'playing' || status === 'loading'
  return (
    <section className="mini-player" aria-label="Mini-lecteur">
      <span className="station-row__badge">
        <Icon name="radio" size={22} />
      </span>
      <Link to="/lecteur" className="mini-player__link">
        <span className="mini-player__name">{station.name}</span>
        <span className="mini-player__detail">{describeState(status, nowPlaying)}</span>
      </Link>
      {/* Le son ne démarre qu'ici, au toucher (ELS-65). Après un son bloqué
          ou une panne, ce bouton relance le flux. */}
      <button
        type="button"
        className="play-button"
        aria-label={isOn ? `Mettre en pause ${station.name}` : `Écouter ${station.name}`}
        onClick={isOn ? pause : resume}
      >
        <Icon name={isOn ? 'pause' : 'play'} size={22} />
      </button>
    </section>
  )
}

// La ligne sous le nom de la station. Reçoit l'état du lecteur et le titre
// en cours ; renvoie un texte court.
function describeState(status, nowPlaying) {
  if (status === 'loading') return 'Connexion à la radio…'
  if (status === 'error') return 'Radio en panne : ouvrez le lecteur'
  if (status === 'blocked') return 'Son bloqué : touchez lecture'
  if (status === 'paused') return 'En pause'
  return nowPlaying?.title ?? 'Titre indisponible'
}
