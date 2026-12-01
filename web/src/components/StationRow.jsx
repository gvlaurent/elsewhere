// Rôle : une ligne de station (composant « ligne de station » des
// maquettes 02 et 04) : son nom, son titre en cours ou « Titre non
// transmis par la radio », son lieu quand l'écran le demande, et son
// bouton de lecture (ELS-25). Partagée par le tableau du direct (ELS-23)
// et les thèmes (ELS-24).
import { formatPlace } from '../pages/place-text.js'
import { MISSING_TITLE } from '../player/player-context.js'
import { Icon } from './Icon.jsx'
import { PixelFlag } from './PixelArt.jsx'
import { PlayStationButton } from './PlayStationButton.jsx'

// Reçoit :
// - station = { id, name, title, countryCode, placeName?, countryName? } :
//   title vaut null quand l'API n'a pas de titre récent ; countryCode (code
//   pays ISO, à deux lettres) donne le drapeau en pixels de la vignette, ou
//   la petite antenne s'il manque (ELS-78) ; placeName et countryName ne
//   sont affichés que s'ils sont fournis (un thème mêle plusieurs lieux, le
//   tableau d'un lieu n'en a pas besoin) ;
// - entry : la liste d'entrée de l'écran (player/entry-list.js). Sans elle,
//   la ligne n'a pas de bouton de lecture.
// Renvoie un élément de liste <li>.
export function StationRow({ station, entry }) {
  const { name, title } = station
  const place = formatPlace(station)

  return (
    <li className={title ? 'station-row' : 'station-row station-row--no-title'}>
      <span className="station-row__badge">
        <PixelFlag countryCode={station.countryCode} size={30} />
      </span>
      <div className="station-row__text">
        <p className="station-row__name">{name}</p>
        {place && <p className="station-row__place">{place}</p>}
        {/* Jamais de faux titre : sans titre récent, on l'écrit en toutes
            lettres, avec une icône, pas seulement en gris (RGAA 3.1). */}
        {title ? (
          <p className="station-row__title">
            <Icon name="music" size={16} />
            {title}
          </p>
        ) : (
          <p className="station-row__title station-row__title--missing">
            <Icon name="info" size={16} />
            {MISSING_TITLE}
          </p>
        )}
      </div>
      {entry && <PlayStationButton station={station} entry={entry} />}
    </li>
  )
}
