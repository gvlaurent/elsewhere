// Rôle : l'état du lecteur, partagé par toute l'interface (ELS-25), sur le
// modèle de auth/auth-context.js. PlayerProvider.jsx le remplit ; la ligne
// de station, le mini-lecteur et l'écran Lecteur le lisent avec usePlayer().
import { createContext, useContext } from 'react'

export const PlayerContext = createContext(null)

// Lit l'état du lecteur. Ne reçoit rien ; renvoie :
// - station : la station en cours ({ id, name, streamUrl, placeName,
//   countryName, timezone }), ou null ;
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
