// Rôle : le mini-lecteur (maquette 04, ELS-25), au-dessus de la barre
// d'onglets dès qu'une radio est lancée. Il montre la station et son titre
// (ou son état : chargement, panne, son bloqué), un bouton lecture ou
// pause, et mène à l'écran Lecteur. Il se cache sur l'écran Lecteur, qui
// montre déjà tout cela en grand.
//
// Téléphone seulement : sur ordinateur, depuis la refonte Atlas (ELS-97),
// la colonne passeport a son propre mini-lecteur (PassportMiniPlayer.jsx)
// et Layout.jsx n'affiche pas celui-ci. Le tiroir du téléphone (ELS-110)
// le remplacera. « Radio suivante » est sur l'écran Lecteur.
import { Link, useLocation } from 'react-router'
import { STATUS_TEXT, usePlayer } from '../player/player-context.js'
import { PixelFlag } from './PixelArt.jsx'
import { MISSING_TITLE } from './NowPlayingTitle.jsx'
import { PlayToggle } from './PlayToggle.jsx'

// Le mini-lecteur du téléphone (maquette 04). Ne reçoit rien ; renvoie le
// mini-lecteur, ou rien s'il n'y a pas de radio ou sur l'écran Lecteur.
export function MiniPlayer() {
  const { station, status, nowPlaying } = usePlayer()
  const { pathname } = useLocation()
  if (!station || pathname === '/lecteur') return null

  return (
    <section className="mini-player" aria-label="Mini-lecteur">
      <span className="station-row__badge">
        <PixelFlag countryCode={station.countryCode} size={30} />
      </span>
      <Link to="/lecteur" className="mini-player__link">
        <span className="mini-player__name">{station.name}</span>
        <span className="mini-player__detail">{describeState(status, nowPlaying)}</span>
      </Link>
      {/* Le son ne démarre qu'ici, au toucher (ELS-65). Après un son bloqué
          ou une panne, ce bouton relance le flux. Le même bouton que la
          colonne de l'ordinateur (PlayToggle, ELS-100), avec l'apparence
          du téléphone (play-button). */}
      <PlayToggle className="play-button" iconSize={22} />
    </section>
  )
}

// La ligne sous le nom de la station. Reçoit l'état du lecteur et le titre
// en cours ; renvoie le titre pendant la lecture, sinon le texte de l'état
// (table commune STATUS_TEXT). Sans titre : « Titre non transmis par la
// radio » (MISSING_TITLE), jamais un titre inventé.
function describeState(status, nowPlaying) {
  if (status === 'playing') return nowPlaying?.title ?? MISSING_TITLE
  return STATUS_TEXT[status]
}
