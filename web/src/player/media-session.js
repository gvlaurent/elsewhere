// Rôle : Media Session (ELS-65), l'outil du navigateur qui montre la radio
// sur l'écran verrouillé du téléphone, dans le centre de notifications ou
// sur un casque Bluetooth, avec les boutons lecture, pause et suivant.
// La lecture continue écran verrouillé quand le navigateur le permet :
// c'est l'élément <audio> qui joue, Media Session ne fait que l'afficher.
//
// Jamais de faux titre : le titre en cours n'est affiché que s'il est
// réellement transmis par l'API ; sinon, seulement le nom de la station.
import { formatPlace } from '../pages/place-text.js'
import { isSoundOn } from './player-context.js'

// Les trois boutons branchés, avec l'action du lecteur qui leur répond.
const ACTIONS = [
  ['play', 'play'],
  ['pause', 'pause'],
  ['nexttrack', 'next'],
]

// Met à jour Media Session. Reçoit :
// - session : navigator.mediaSession, ou undefined si le navigateur ne
//   l'a pas (on ne fait alors rien) ;
// - Metadata : la classe MediaMetadata du navigateur (ou undefined) ;
// - { station, title, status, actions } : la station en cours (ou null),
//   le titre transmis (ou null), l'état du lecteur, et les fonctions
//   { play, pause, next } (next vaut null sans autre station).
// Ne renvoie rien.
export function updateMediaSession(session, Metadata, { station, title, status, actions }) {
  if (!session) return

  if (!station) {
    session.metadata = null
    session.playbackState = 'none'
    for (const [action] of ACTIONS) setHandler(session, action, null)
    return
  }

  const place = formatPlace(station)
  if (typeof Metadata === 'function') {
    session.metadata = new Metadata({ title: station.name, artist: title ?? '', album: place })
  }
  // « playing » pendant le chargement aussi : le téléphone montre le bouton
  // pause, qui permet d'arrêter un flux trop long à venir.
  session.playbackState = isSoundOn(status) ? 'playing' : 'paused'
  for (const [action, name] of ACTIONS) {
    const run = actions[name]
    setHandler(session, action, run ? () => run() : null)
  }
}

// Branche (ou retire, avec null) le gestionnaire d'un bouton.
function setHandler(session, action, handler) {
  try {
    session.setActionHandler(action, handler)
  } catch {
    // Contournement : un navigateur qui ne connaît pas une action lève une
    // erreur au lieu de l'ignorer. On garde les autres boutons.
  }
}
