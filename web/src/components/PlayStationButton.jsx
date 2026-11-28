// Rôle : le bouton de lecture rond d'une ligne de station (maquettes 02 et
// 04, ELS-25). Il lance la station dans le lecteur commun, avec la liste
// d'entrée de l'écran (lieu ou thème) : « Radio suivante » restera dans
// cette liste. Si la station joue déjà, il la met en pause.
import { usePlayer } from '../player/player-context.js'
import { Icon } from './Icon.jsx'

// Reçoit la station de la ligne ({ id, name }) et la liste d'entrée de
// l'écran (voir player/entry-list.js). Renvoie le bouton.
export function PlayStationButton({ station, entry }) {
  const player = usePlayer()
  const isCurrent = player.station?.id === station.id
  const isOn = isCurrent && (player.status === 'playing' || player.status === 'loading')

  // Le son démarre ici, dans le gestionnaire du toucher ou du clic, et
  // nulle part ailleurs : les navigateurs mobiles l'exigent (ELS-65), et
  // rien ne doit jouer sans geste de l'auditeur (RGAA 4.10).
  function handleClick() {
    if (isOn) {
      player.pause()
      return
    }
    // La station à jouer est prise dans la liste d'entrée, qui porte son
    // flux, son lieu et son fuseau.
    const playable = entry.stations.find((candidate) => candidate.id === station.id)
    if (playable) player.play(playable, entry)
  }

  // Le nom accessible contient le nom de la station, et dit ce que fera le
  // bouton : « Écouter Cool FM » ou « Mettre en pause Cool FM ».
  return (
    <button
      type="button"
      className="play-button"
      aria-label={isOn ? `Mettre en pause ${station.name}` : `Écouter ${station.name}`}
      onClick={handleClick}
    >
      <Icon name={isOn ? 'pause' : 'play'} size={22} />
    </button>
  )
}
