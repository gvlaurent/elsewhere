// Rôle : le titre en cours dans le lecteur (maquette 06, ELS-25) : le titre
// et son âge (« Titre relevé il y a 2 minutes »), ou « Titre non transmis
// par la radio » écrit en toutes lettres, avec une icône (RGAA 3.1). Jamais de faux
// titre : seul un titre réellement transmis par l'API est montré.
import { describeTitleAge } from '../player/title-age.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { Icon } from './Icon.jsx'

// Le texte d'un titre absent, le même sur tous les écrans (ordinateur et
// téléphone, ELS-100). « Titre non transmis par la radio » plutôt que
// l'ancien « Titre indisponible », qui ressemblait à une panne d'Elsewhere : c'est
// la radio qui ne donne pas de titre lisible, et on n'en invente pas.
export const MISSING_TITLE = 'Titre non transmis par la radio'

// Reçoit nowPlaying = { title, readAt, failed? } ou null (rien de reçu,
// ou radio qui ne joue pas), et isPlaying : true si la radio joue. Renvoie
// la carte du titre.
export function NowPlayingTitle({ nowPlaying, isPlaying }) {
  if (!nowPlaying?.title) {
    return (
      <div className="now-playing now-playing--missing">
        <p className="now-playing__title">
          <Icon name="info" size={20} />
          {MISSING_TITLE}
        </p>
        {/* Accessibilité : la raison change seule (attente, puis réponse) ;
            role="status" la fait annoncer poliment, sans déplacer le focus. */}
        <p role="status" className="now-playing__age">
          {missingReason(nowPlaying, isPlaying)}
        </p>
      </div>
    )
  }
  return (
    <div className="now-playing">
      <p className="now-playing__title">
        <Icon name="music" size={20} />
        {nowPlaying.title}
      </p>
      <TitleAge readAt={nowPlaying.readAt} />
    </div>
  )
}

// Pourquoi il n'y a pas de titre. Reçoit la réponse (ou null) et
// isPlaying ; renvoie une phrase qui dit seulement ce que l'on sait. Avant
// la première réponse (nowPlaying null pendant l'écoute), on ne sait rien :
// on cherche, sans accuser la radio. Un appel en échec n'accuse pas la
// radio non plus : c'est le relevé qui a échoué, pas elle qui se tait.
function missingReason(nowPlaying, isPlaying) {
  if (!isPlaying) return 'Le titre en cours s’affiche pendant l’écoute.'
  if (!nowPlaying) return 'Recherche du titre…'
  if (nowPlaying.failed) return "Le titre n'a pas pu être relevé."
  return 'Cette radio ne transmet pas de titre lisible en ce moment.'
}

// L'âge du titre, renouvelé chaque minute. Reçoit l'heure de lecture.
function TitleAge({ readAt }) {
  const now = useCurrentMinute()
  const age = describeTitleAge(readAt, now)
  return age && <p className="now-playing__age">{age}</p>
}
