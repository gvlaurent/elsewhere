// Rôle : la carte du monde en pixels de la page des lieux, sur ordinateur
// (ELS-80, ADR-0017), avec une petite antenne par lieu, posée à sa latitude
// et sa longitude (map/map-markers.js, même projection que la carte).
//
// Chaque antenne est un vrai bouton, nommé « Choisir Lagos, Nigeria » : le
// toucher choisit ce lieu dans le menu « Lieu » de la page (PlacesDesktop).
// Une bulle montre le nom et l'heure locale du lieu, au survol comme au
// focus clavier. Le menu « Lieu » reste l'autre moyen de choisir, pour qui
// ne vise pas à la souris.
//
// Sur téléphone, cette carte n'existe pas : la page garde sa carte
// décorative (PlacesPage.jsx).
import { useId, useMemo, useState } from 'react'
import { placeMarkers } from '../map/map-markers.js'
import { placeSummary } from '../time/place-summary.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { MapAntennaMast, WorldMap } from './PixelArt.jsx'

// Reçoit :
// - places : les lieux de GET /api/places (avec latitude et longitude, ou
//   null : un lieu sans position n'a pas d'antenne) ;
// - selectedId : l'identifiant du lieu choisi, ou null ;
// - onChoose(id) : appelé au clic (ou Entrée, Espace) sur une antenne.
// Renvoie la carte et ses antennes.
export function PlacesMap({ places, selectedId, onChoose }) {
  const now = useCurrentMinute()
  // useMemo : les places ne sont recalculées que si la liste change, et non
  // à chaque minute qui fait avancer l'heure des bulles.
  const markers = useMemo(() => placeMarkers(places), [places])

  return (
    <div className="places-map">
      <WorldMap className="world-map--places" />
      {markers.length > 0 && (
        <ul className="places-map__antennas" aria-label="Lieux sur la carte">
          {markers.map((marker) => (
            <MapAntenna
              key={marker.place.id}
              marker={marker}
              isSelected={marker.place.id === selectedId}
              onChoose={onChoose}
              now={now}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

// Une antenne sur la carte, avec sa bulle. Reçoit l'antenne ({ place, x,
// y, side, gapCells }, voir map-markers.js), isSelected (le lieu choisi est
// mis en valeur), onChoose et l'instant présent (pour l'heure locale).
// Renvoie un élément de liste.
function MapAntenna({ marker, isSelected, onChoose, now }) {
  const { place } = marker
  const [isTipOpen, setIsTipOpen] = useState(false)
  // useId : un identifiant unique dans la page, pour relier le bouton au
  // texte de sa bulle (aria-describedby).
  const summaryId = useId()
  const label = `${place.name}, ${place.countryName}`

  // La place de l'antenne est donnée au CSS par des variables (index.css,
  // .map-antenna) : left et top en pourcentage de la carte, et l'écart
  // avec une voisine trop proche. Sécurité : la politique de contenu
  // (style-src 'self') interdit les attributs style écrits dans le HTML,
  // mais React pose ces valeurs par le code (element.style), ce qu'elle
  // permet ; le test de bout en bout de la politique le vérifie.
  const position = {
    left: `${marker.x * 100}%`,
    top: `${marker.y * 100}%`,
    '--cote': marker.side,
    '--ecart': marker.gapCells,
  }

  // Échap ferme la bulle sans déplacer le focus (WCAG 1.4.13 : un contenu
  // qui apparaît au survol ou au focus doit pouvoir être retiré).
  function handleKeyDown(event) {
    if (event.key === 'Escape') setIsTipOpen(false)
  }

  return (
    // Le survol est suivi sur tout l'élément, bulle comprise : on peut
    // passer la souris sur la bulle sans qu'elle disparaisse.
    <li
      className={isSelected ? 'map-antenna map-antenna--selected' : 'map-antenna'}
      style={position}
      onMouseEnter={() => setIsTipOpen(true)}
      onMouseLeave={() => setIsTipOpen(false)}
    >
      {/* aria-pressed : l'antenne du lieu choisi est « enfoncée », ce
          qu'un lecteur d'écran annonce, en plus de sa mise en valeur. */}
      <button
        type="button"
        className="map-antenna__button"
        aria-label={`Choisir ${label}`}
        aria-describedby={summaryId}
        aria-pressed={isSelected}
        onClick={() => onChoose(place.id)}
        onFocus={() => setIsTipOpen(true)}
        onBlur={() => setIsTipOpen(false)}
        onKeyDown={handleKeyDown}
      >
        {/* Deux anneaux d'ondes et la lumière, animés en CSS autour du
            haut du mât (immobiles si l'on demande moins d'animations). */}
        <span className="map-antenna__wave" aria-hidden="true" />
        <span className="map-antenna__wave map-antenna__wave--late" aria-hidden="true" />
        <MapAntennaMast />
        <span className="map-antenna__beacon" aria-hidden="true" />
      </button>
      {/* La bulle reste dans la page quand elle est fermée (hidden) : le
          lecteur d'écran lit son heure avec le bouton (aria-describedby). */}
      <span role="tooltip" className="map-antenna__tip" hidden={!isTipOpen}>
        <span className="map-antenna__tip-name">{label}</span>
        <span id={summaryId}>{placeSummary(place, now)}</span>
      </span>
    </li>
  )
}
