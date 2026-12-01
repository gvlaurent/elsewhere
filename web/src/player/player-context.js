// Rôle : l'état du lecteur, partagé par toute l'interface (ELS-25), sur le
// modèle de auth/auth-context.js. PlayerProvider.jsx le remplit ; la ligne
// de station, le mini-lecteur et l'écran Lecteur le lisent avec usePlayer().
import { createContext, useContext } from 'react'

export const PlayerContext = createContext(null)

// Lit l'état du lecteur. Ne reçoit rien ; renvoie :
// - station : la station en cours ({ id, name, streamUrl, placeName,
//   countryCode, countryName, timezone }), ou null ;
// - entry : la liste d'entrée (voir entry-list.js), ou null ;
// - status : 'idle' (rien), 'loading' (le flux arrive), 'playing',
//   'paused', 'error' (flux en panne) ou 'blocked' (son bloqué par le
//   navigateur) ;
// - failure : la cause d'une panne ('timeout', 'network', 'decode',
//   'unsupported'), ou null ;
// - nowPlaying : { title, readAt } pendant la lecture, ou null ;
// - nextInEntry : la radio suivante de la liste d'entrée, ou null ;
// - play(station, entry), pause(), resume(), next() : les actions. Elles
//   doivent être appelées dans le gestionnaire d'un toucher ou d'un clic :
//   le son ne démarre jamais tout seul.
export function usePlayer() {
  const value = useContext(PlayerContext)
  if (!value) throw new Error('usePlayer doit être utilisé à l’intérieur de <PlayerProvider>')
  return value
}

// Les textes de l'état du lecteur, écrits en toutes lettres. Une seule
// table, lue par l'écran Lecteur (zone annoncée role="status") et par le
// mini-lecteur. « idle » n'a pas de texte : aucune radio n'est choisie.
export const STATUS_TEXT = {
  loading: 'Connexion à la radio…',
  playing: 'En direct',
  paused: 'En pause',
  error: 'Radio en panne',
  blocked: 'Son bloqué',
}

// Le texte d'un titre absent, le même sur tous les écrans (ordinateur et
// téléphone, ELS-100), lu par NowPlayingTitle, StationRow, MomentRow et le
// mini-lecteur du téléphone. « Titre non transmis par la radio » plutôt
// que l'ancien « Titre indisponible », qui ressemblait à une panne
// d'Elsewhere : c'est la radio qui ne donne pas de titre lisible, et on
// n'en invente pas.
export const MISSING_TITLE = 'Titre non transmis par la radio'

// Dit si le son est « en marche » : il joue, ou il est en train d'arriver.
// Reçoit l'état du lecteur ; renvoie true pendant le chargement et la
// lecture. Les boutons montrent alors « pause », et le téléphone aussi.
export function isSoundOn(status) {
  return status === 'playing' || status === 'loading'
}

// Le nom accessible d'un bouton lecture ou pause : il contient le nom de la
// station et dit ce que fera le bouton. Reçoit le nom de la station et
// soundOn (voir isSoundOn) ; renvoie « Mettre en pause Cool FM » ou
// « Écouter Cool FM ».
export function toggleLabel(stationName, soundOn) {
  return soundOn ? `Mettre en pause ${stationName}` : `Écouter ${stationName}`
}
