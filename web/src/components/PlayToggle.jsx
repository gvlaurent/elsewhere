// Rôle : le bouton lecture/pause de la radio en cours, écrit une seule fois
// (ELS-100) pour les endroits qui le montrent : la vue Écoute
// (ListenView.jsx) et le mini-lecteur du passeport (PassportMiniPlayer.jsx),
// dans la colonne de l'ordinateur comme dans le tiroir du téléphone
// (ELS-110). Seuls la classe CSS et la taille de l'icône changent : chacun
// garde ainsi son apparence.
//
// Il ne possède aucun son : il pilote le lecteur commun (usePlayer,
// PlayerProvider). Règle Safari et ELS-65 : pause() et resume() sont
// appelés pendant le clic lui-même, sans rien attendre. Après une panne
// ou un son bloqué, resume() relance le flux.
import { isSoundOn, toggleLabel, usePlayer } from '../player/player-context.js'
import { Icon } from './Icon.jsx'

// Reçoit className (l'apparence du bouton à cet endroit) et iconSize (la
// taille de l'icône, en pixels). Renvoie le bouton, ou rien s'il n'y a pas
// de radio en cours.
export function PlayToggle({ className, iconSize }) {
  const { station, status, pause, resume } = usePlayer()
  if (!station) return null

  const isOn = isSoundOn(status)
  return (
    <button
      type="button"
      className={className}
      // Le nom dit la radio et ce que fera le bouton : « Mettre en pause
      // Cool FM » ou « Écouter Cool FM ».
      aria-label={toggleLabel(station.name, isOn)}
      onClick={isOn ? pause : resume}
    >
      <Icon name={isOn ? 'pause' : 'play'} size={iconSize} />
    </button>
  )
}
