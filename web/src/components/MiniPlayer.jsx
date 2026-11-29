// Rôle : le mini-lecteur (maquette 04, ELS-25), au-dessus de la barre
// d'onglets dès qu'une radio est lancée. Il montre la station et son titre
// (ou son état : chargement, panne, son bloqué), un bouton lecture ou
// pause, et mène à l'écran Lecteur. Il se cache sur l'écran Lecteur, qui
// montre déjà tout cela en grand.
//
// Sur ordinateur (64rem de large et plus), il laisse la place au bandeau
// de lecture (PlayerBar.jsx, ELS-86, ADR-0021), qui porte tout le lecteur :
// il n'y a plus d'écran Lecteur sur ordinateur, donc plus de lien vers
// lui. Le lieu de la station et « Radio suivante », ajoutés ici pour
// l'ordinateur par ELS-79 (ADR-0016), restent cachés sur téléphone par le
// CSS (display: none, donc tus aussi par le lecteur d'écran) : le
// mini-lecteur du téléphone ne change pas.
import { Link, useLocation } from 'react-router'
import { useDesktop } from '../hooks/use-desktop.js'
import { formatPlace } from '../pages/place-text.js'
import { STATUS_TEXT, isSoundOn, toggleLabel, usePlayer } from '../player/player-context.js'
import { Icon } from './Icon.jsx'
import { PixelFlag } from './PixelArt.jsx'
import { PlayerBar } from './PlayerBar.jsx'

// Ne reçoit rien. Sur ordinateur, renvoie le bandeau de lecture. Sur
// téléphone, renvoie le mini-lecteur, ou rien s'il n'y a pas de radio.
// La largeur est suivie : agrandir la fenêtre passe de l'un à l'autre.
export function MiniPlayer() {
  const isDesktop = useDesktop()
  return isDesktop ? <PlayerBar /> : <PhoneMiniPlayer />
}

// Le mini-lecteur du téléphone (maquette 04). Ne reçoit rien ; renvoie le
// mini-lecteur, ou rien s'il n'y a pas de radio ou sur l'écran Lecteur.
function PhoneMiniPlayer() {
  const { station, status, nowPlaying, nextInEntry, pause, resume, next } = usePlayer()
  const { pathname } = useLocation()
  if (!station || pathname === '/lecteur') return null

  const isOn = isSoundOn(status)
  return (
    <section className="mini-player" aria-label="Mini-lecteur">
      <span className="station-row__badge">
        <PixelFlag countryCode={station.countryCode} size={30} />
      </span>
      <Link to="/lecteur" className="mini-player__link">
        <span className="mini-player__name">{station.name}</span>
        <span className="mini-player__place">{formatPlace(station)}</span>
        <span className="mini-player__detail">{describeState(status, nowPlaying)}</span>
      </Link>
      {/* Le son ne démarre qu'ici, au toucher (ELS-65). Après un son bloqué
          ou une panne, ce bouton relance le flux. */}
      <button
        type="button"
        className="play-button"
        aria-label={toggleLabel(station.name, isOn)}
        onClick={isOn ? pause : resume}
      >
        <Icon name={isOn ? 'pause' : 'play'} size={22} />
      </button>
      {/* Seulement s'il y a une autre radio dans la liste d'entrée (le lieu
          ou le thème d'où l'on vient), comme sur l'écran Lecteur. */}
      {nextInEntry && (
        <button type="button" className="mini-player__next" aria-label="Radio suivante" onClick={next}>
          <Icon name="next" size={22} />
        </button>
      )}
    </section>
  )
}

// La ligne sous le nom de la station. Reçoit l'état du lecteur et le titre
// en cours ; renvoie le titre pendant la lecture, sinon le texte de l'état
// (table commune STATUS_TEXT).
function describeState(status, nowPlaying) {
  if (status === 'playing') return nowPlaying?.title ?? 'Titre indisponible'
  return STATUS_TEXT[status]
}
