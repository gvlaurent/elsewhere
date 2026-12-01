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
// (PlayToggle) et la même heure locale (withLocalTime). Il sert aussi au
// tiroir du téléphone (ELS-110, PassportDrawer.jsx) : replié, et en bas
// des vues plein écran. Là, toucher la ville et la radio ouvre le tiroir à
// mi-hauteur (onOpen) au lieu de suivre un lien, et le tiroir replié y
// ajoute son bouton tampon (children).
//
// Ce bouton ne lance jamais une nouvelle radio : il reprend ou met en
// pause celle qui est en cours, pendant le clic (règle Safari, ELS-65).
import { Link } from 'react-router'
import { usePlayer } from '../player/player-context.js'
import { withLocalTime } from '../time/local-time.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { PlayToggle } from './PlayToggle.jsx'

// Reçoit, en option, onOpen (la fonction qui ouvre la vue Écoute : la
// ligne devient alors un bouton) et children (des boutons ajoutés en bout
// de ligne). Sans eux, la ligne est un lien vers /lieux, comme dans la
// colonne de l'ordinateur. Renvoie le mini-lecteur, ou rien s'il n'y a pas
// de radio.
export function PassportMiniPlayer({ onOpen = null, children = null }) {
  const { station } = usePlayer()
  // L'heure locale avance chaque minute.
  const now = useCurrentMinute()
  if (!station) return null

  // La ville, son heure locale et la radio.
  const where = (
    <>
      <span className="passport-mini__place">{withLocalTime(station.placeName, station.timezone, now)}</span>
      <span className="passport-mini__station">{station.name}</span>
    </>
  )

  return (
    <section className="passport-mini" aria-label="Mini-lecteur">
      <PlayToggle className="passport-mini__toggle" iconSize={22} />
      {/* Toute la ligne ramène à la vue Écoute. */}
      {onOpen ? (
        <button type="button" className="passport-mini__link" onClick={onOpen}>
          <span className="visually-hidden">Ouvrir l’écoute : </span>
          {where}
        </button>
      ) : (
        <Link to="/lieux" className="passport-mini__link">
          <span className="visually-hidden">Revenir à l’écoute : </span>
          {where}
        </Link>
      )}
      {children}
    </section>
  )
}
