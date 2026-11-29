// Rôle : la carte du monde en pixels de la page des lieux, sur ordinateur
// (ELS-80, ADR-0017), avec un petit point par case qui a des lieux
// (map/map-markers.js, même grille que le dessin de la carte). Avec la
// capitale de chaque pays, environ 200 lieux (ELS-70, ADR-0019) : des
// antennes partout se chevaucheraient. L'antenne animée (mât, lumière qui
// pulse, ondes) n'apparaît donc que sur le lieu choisi et sur le point
// survolé.
//
// Chaque point est un vrai bouton, nommé « Choisir Lagos, Nigeria » : le
// toucher choisit ce lieu dans le menu « Lieu » de la page (PlacesDesktop).
// Plusieurs lieux dans la même case forment un seul point ; un clic choisit
// le premier, et sa bulle les nomme tous. Les autres se choisissent dans
// le menu.
//
// Accessibilité : avec autant de points, le menu « Lieu » est le chemin
// clavier principal. Les points sortent de l'ordre de tabulation
// (tabIndex -1) : le menu offre le même choix, ce que permet l'exception
// « équivalent » du critère WCAG 2.5.8 pour des cibles plus petites que
// 24 × 24 px. Ils restent des boutons nommés pour un lecteur d'écran.
//
// Sur téléphone, cette carte n'existe pas : la page garde sa carte
// décorative (PlacesPage.jsx).
import { memo, useEffect, useMemo, useState } from 'react'
import { placeDots } from '../map/map-markers.js'
import { placeSummary } from '../time/place-summary.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { MapAntennaMast, PixelFlag, WorldMap } from './PixelArt.jsx'

// Reçoit :
// - places : les lieux de GET /api/places (avec latitude et longitude, ou
//   null : un lieu sans position n'a pas de point) ;
// - selectedId : l'identifiant du lieu choisi, ou null ;
// - onChoose(id) : appelé au clic sur un point, avec le premier lieu du point.
// Renvoie la carte et ses points.
export function PlacesMap({ places, selectedId, onChoose }) {
  // useMemo : les points ne sont recalculés que si la liste des lieux change.
  const dots = useMemo(() => placeDots(places), [places])

  return (
    <div className="places-map">
      <WorldMap />
      {dots.length > 0 && (
        <ul className="places-map__dots" aria-label="Lieux sur la carte">
          {dots.map((dot) => (
            <MapDot
              key={dot.key}
              dot={dot}
              isSelected={dot.places.some((place) => place.id === selectedId)}
              onChoose={onChoose}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

// Le nom d'un lieu tel qu'il est écrit sur la carte : « Lagos, Nigeria ».
function placeLabel(place) {
  return `${place.name}, ${place.countryName}`
}

// Le nom du bouton d'un point. Reçoit les lieux du point ; renvoie
// « Choisir Lagos, Nigeria », ou « Choisir Lagos, Nigeria (et 2 autres
// lieux ici) » pour un point qui en réunit plusieurs.
function dotLabel(places) {
  const [first, ...others] = places
  const label = `Choisir ${placeLabel(first)}`
  if (others.length === 0) return label
  return `${label} (et ${others.length} ${others.length === 1 ? 'autre lieu' : 'autres lieux'} ici)`
}

// Un point sur la carte, avec son antenne et sa bulle quand il le faut.
// Reçoit le point ({ x, y, places }, voir map-markers.js), isSelected (il
// contient le lieu choisi) et onChoose. Renvoie un élément de liste.
// memo : survoler un point ne redessine que lui, pas les 200 autres.
const MapDot = memo(function MapDot({ dot, isSelected, onChoose }) {
  const [isHovered, setIsHovered] = useState(false)
  // La bulle a sa propre ouverture : Échap la ferme sans que la souris
  // quitte le point.
  const [isTipOpen, setIsTipOpen] = useState(false)

  // Échap ferme la bulle (WCAG 1.4.13 : un contenu qui apparaît au survol
  // doit pouvoir être retiré sans bouger la souris). Le point n'a pas le
  // focus pendant le survol : on écoute donc toute la page, et seulement
  // tant que la bulle est ouverte.
  useEffect(() => {
    if (!isTipOpen) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsTipOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isTipOpen])

  // La place du point est donnée au CSS en pourcentage de la carte (left,
  // top : le centre de sa case). Sécurité : la politique de contenu
  // (style-src 'self') interdit les attributs style écrits dans le HTML,
  // mais React pose ces valeurs par le code (element.style), ce qu'elle
  // permet ; le test de bout en bout de la politique le vérifie.
  const position = { left: `${dot.x * 100}%`, top: `${dot.y * 100}%` }
  const showAntenna = isSelected || isHovered
  const classes = ['map-dot', isSelected && 'map-dot--selected', showAntenna && 'map-dot--raised']

  return (
    // Le survol est suivi sur tout l'élément, bulle comprise : on peut
    // passer la souris sur la bulle sans qu'elle disparaisse.
    <li
      className={classes.filter(Boolean).join(' ')}
      style={position}
      onMouseEnter={() => {
        setIsHovered(true)
        setIsTipOpen(true)
      }}
      onMouseLeave={() => {
        setIsHovered(false)
        setIsTipOpen(false)
      }}
    >
      {/* tabIndex -1 : hors de l'ordre de tabulation (le menu « Lieu » est
          le chemin clavier). aria-pressed : le point du lieu choisi est
          « enfoncé », ce qu'un lecteur d'écran annonce. L'antenne est dans
          le bouton : au survol, la souris peut monter sur elle, puis sur
          la bulle, sans quitter le point, et un clic sur elle choisit le
          lieu. */}
      <button
        type="button"
        className="map-dot__button"
        tabIndex={-1}
        aria-label={dotLabel(dot.places)}
        aria-pressed={isSelected}
        onClick={() => onChoose(dot.places[0].id)}
      >
        {showAntenna && <MapAntenna />}
      </button>
      {isTipOpen && <DotTip places={dot.places} />}
    </li>
  )
})

// L'antenne animée posée sur un point : le mât en pixels, la lumière qui
// pulse et deux anneaux d'ondes, en CSS (immobiles si l'on demande moins
// d'animations). Décorative : le bouton du point porte le nom du lieu.
function MapAntenna() {
  return (
    <span className="map-dot__antenna" aria-hidden="true">
      <span className="map-dot__wave" />
      <span className="map-dot__wave map-dot__wave--late" />
      <MapAntennaMast />
      <span className="map-dot__beacon" />
    </span>
  )
}

// La bulle d'un point : le drapeau et le nom de chaque lieu (drapeau
// depuis ELS-85, décoratif), son heure locale et son nombre de radios.
// Reçoit les lieux du point ; renvoie la bulle.
// Elle n'existe que pendant le survol : l'heure de 200 lieux n'est pas
// recalculée chaque minute pour rien.
function DotTip({ places }) {
  const now = useCurrentMinute()
  return (
    <span role="tooltip" className="map-dot__tip">
      {places.map((place) => (
        <span key={place.id} className="map-dot__tip-place">
          <span className="map-dot__tip-name">
            <PixelFlag countryCode={place.countryCode} size={18} />
            {placeLabel(place)}
          </span>
          <span>{placeSummary(place, now)}</span>
        </span>
      ))}
    </span>
  )
}
