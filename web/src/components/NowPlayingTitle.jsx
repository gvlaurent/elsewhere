// Rôle : le titre en cours dans le lecteur (maquette 06, ELS-25) : le titre
// et son âge (« Titre relevé il y a 2 minutes »), ou « Titre indisponible »
// écrit en toutes lettres, avec une icône (RGAA 3.1). Jamais de faux
// titre : seul un titre réellement transmis par l'API est montré.
import { describeTitleAge } from '../player/title-age.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { Icon } from './Icon.jsx'

// Reçoit nowPlaying = { title, readAt } ou null (rien de reçu, ou radio
// qui ne joue pas), et isPlaying : true si la radio joue. Renvoie la carte
// du titre.
export function NowPlayingTitle({ nowPlaying, isPlaying }) {
  if (!nowPlaying?.title) {
    return (
      <div className="now-playing now-playing--missing">
        <p className="now-playing__title">
          <Icon name="info" size={20} />
          Titre indisponible
        </p>
        <p className="now-playing__age">
          {isPlaying
            ? 'Cette radio ne transmet pas de titre lisible en ce moment.'
            : 'Le titre en cours s’affiche pendant l’écoute.'}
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

// L'âge du titre, renouvelé chaque minute. Reçoit l'heure de lecture.
function TitleAge({ readAt }) {
  const now = useCurrentMinute()
  const age = describeTitleAge(readAt, now)
  return age && <p className="now-playing__age">{age}</p>
}
