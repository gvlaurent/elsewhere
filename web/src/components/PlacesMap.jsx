// Rôle : la carte Atlas de l'ordinateur (ELS-98, ADR-0027 ; avant : la
// carte en pixels d'ELS-80 et ses points animés d'ELS-83), à gauche de la
// coquille (AtlasShell.jsx), dans PlacesDesktop.jsx. On y choisit une ville
// pour l'écouter.
//
//   ┌ fond papier, terres en pointillé (land-dots.svg, masque CSS) ─────┐
//   │        ○ ville en direct     ◌ déjà tamponnée (connecté)          │
//   │                     ● ville choisie ┌──────────────────┐          │
//   │   (3) villes groupées               │ Séoul            │          │
//   │                                     │ 17 h 24, 24 radios│         │
//   │ ○ Ville en direct  ◌ Déjà tamponnée └──────────────────┘          │
//   └───────────────────────────────────────────────────────────────────┘
//
// Ce que fait la carte, et où c'est calculé :
// - la place de chaque ville : une seule projection, partagée avec le
//   dessin du fond (map/world-map-grid.js) ;
// - les villes à moins de 12 px l'une de l'autre forment un point groupé,
//   avec un compteur (map/map-markers.js) ; son clic ouvre une petite liste
//   de vrais boutons (GroupList) ;
// - au clavier, la carte n'est qu'un seul arrêt de la touche Tab ; les
//   flèches, Début, Fin et les lettres passent d'une ville à l'autre
//   (map/map-keyboard.js), Entrée écoute ;
// - au survol ou au focus d'une ville, une info-bulle (nom, heure locale,
//   nombre de radios), et la lecture d'avance de ses radios (onPrefetch),
//   pour que le clic lance le son tout de suite (PlacesDesktop.jsx).
//
// Le composant ne lance rien lui-même : il appelle onChoose(id), et
// PlacesDesktop choisit la ville et lance la radio pendant le clic.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useElementSize } from '../hooks/use-element-size.js'
import { nextPointIndex } from '../map/map-keyboard.js'
import { clusterPlaces } from '../map/map-markers.js'
import { cityCaption, cityName, groupName, hintAnnouncement } from '../map/map-text.js'
import { stampKey } from '../map/use-stamped-places.js'
import { MAP_ASPECT_RATIO } from '../map/world-map-grid.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { PixelFlag } from './PixelArt.jsx'

// Le texte d'aide du clavier, lu par le lecteur d'écran avec chaque point
// (aria-describedby).
const KEYBOARD_HELP =
  'Flèches pour passer d’une ville à l’autre, Début et Fin pour la première et la dernière, ' +
  'une lettre pour aller à une ville, Entrée pour écouter.'

// Le style du cadre de la carte : ses proportions, en variable CSS.
const FRAME_STYLE = { '--map-ratio': MAP_ASPECT_RATIO }

// Le délai avant de lire d'avance les radios d'une ville survolée à la
// souris : une souris qui traverse l'Europe passe sur des dizaines de
// villes en une seconde ; on ne demande que celles où elle s'arrête un
// instant. Le focus du clavier, lui, demande tout de suite (ADR-0027).
export const HOVER_PREFETCH_DELAY_MS = 120

// Reçoit :
// - places : les lieux de GET /api/places (avec latitude et longitude, ou
//   null : un lieu sans position n'a pas de point) ;
// - selectedId : l'identifiant de la ville choisie, ou null ;
// - stamped : un Set des villes tamponnées (clés stampKey), vide sans compte ;
// - hint : l'indice de la ville choisie dont le son n'a pas pu partir,
//   { placeId, text } (« Choisis-la encore pour écouter. », « Aucune radio en
//   direct ici pour l'instant. »), ou null ;
// - isMember : un membre est-il connecté ? (la légende ne parle des villes
//   tamponnées qu'à lui, comme les cercles) ;
// - onChoose(id) : appelé au clic ou à Entrée sur une ville ;
// - onPrefetch(id) : appelé au survol ou au focus d'une ville ;
// - message : un texte écrit au milieu de la carte quand elle n'a aucune
//   ville à montrer (« Aucune radio de ce thème en ce moment. », ELS-99),
//   ou null.
// Renvoie la carte, ses points, l'étiquette de la ville choisie et la
// légende.
export function PlacesMap({ places, selectedId, stamped, hint, isMember, onChoose, onPrefetch, message = null }) {
  const [frameRef, size] = useElementSize()
  // useMemo : les points ne sont recalculés que si la liste ou la taille
  // de la carte change, jamais au survol.
  const points = useMemo(() => clusterPlaces(places, size), [places, size])
  // Le point qui porte l'arrêt de la touche Tab (tabindex itinérant).
  const [activeKey, setActiveKey] = useState(null)
  // Le point dont l'info-bulle est ouverte (survol ou focus), et celui dont
  // la liste de villes est ouverte (points groupés).
  const [tipKey, setTipKey] = useState(null)
  const [openGroupKey, setOpenGroupKey] = useState(null)
  // Les boutons des points, par clé : les flèches y déplacent le focus.
  const buttonsRef = useRef(new Map())
  // La clé du groupe ouvert, aussi gardée hors de l'état : closeGroup en a
  // besoin pour rendre le focus, sans changer à chaque ouverture (elle
  // reste ainsi la même fonction, et les points ne sont pas redessinés).
  const openGroupRef = useRef(null)

  const selectedPoint = points.find((point) => point.places.some((place) => place.id === selectedId)) ?? null
  // L'arrêt de Tab : le point actif s'il existe encore (le regroupement
  // change avec la taille de la carte), sinon celui de la ville choisie,
  // sinon le premier.
  const activeCandidate = points.some((point) => point.key === activeKey) ? activeKey : selectedPoint?.key
  const activeIndex = Math.max(
    0,
    points.findIndex((point) => point.key === activeCandidate),
  )

  // Échap ferme l'info-bulle sans bouger la souris (WCAG 1.4.13). Le point
  // survolé n'a pas forcément le focus : on écoute toute la page, et
  // seulement tant qu'une info-bulle est ouverte.
  useEffect(() => {
    if (tipKey === null) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') setTipKey(null)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [tipKey])

  // Les flèches, Début, Fin et les lettres, sur un point qui a le focus.
  // Les autres touches (Tab, Entrée, Espace), et toute touche avec Ctrl,
  // Cmd ou Alt (raccourcis du navigateur), font leur travail habituel.
  function handleKeyDown(event) {
    if (!event.target.classList.contains('map-point__button')) return
    const next = nextPointIndex(points, activeIndex, event.key, size, event)
    if (next === null) return
    // preventDefault : les flèches ne font pas défiler la page.
    event.preventDefault()
    const { key } = points[next]
    setActiveKey(key)
    buttonsRef.current.get(key)?.focus()
  }

  // Les fonctions passées aux points sont stables (useCallback) : un point
  // (memo) n'est redessiné que si ce qui le concerne change.
  const registerButton = useCallback((key, element) => {
    if (element) buttonsRef.current.set(key, element)
    else buttonsRef.current.delete(key)
  }, [])
  const showTip = useCallback((key) => setTipKey(key), [])
  const hideTip = useCallback((key) => setTipKey((current) => (current === key ? null : current)), [])
  const activate = useCallback((key) => setActiveKey(key), [])
  const toggleGroup = useCallback((key) => {
    const next = openGroupRef.current === key ? null : key
    openGroupRef.current = next
    setTipKey(null)
    setOpenGroupKey(next)
  }, [])
  // Ferme la liste d'un point groupé. Reçoit returnFocus : true pour rendre
  // le focus au point (Échap, ville choisie), false quand le focus est déjà
  // parti ailleurs (clic hors de la liste, Tab).
  const closeGroup = useCallback((returnFocus) => {
    const key = openGroupRef.current
    openGroupRef.current = null
    setOpenGroupKey(null)
    if (returnFocus && key !== null) buttonsRef.current.get(key)?.focus()
  }, [])

  const hintPlace = hint ? (places.find((place) => place.id === hint.placeId) ?? null) : null

  return (
    <div className="places-map">
      {/* --map-ratio : les proportions de la carte, données au CSS depuis
          la seule source (MAP_ASPECT_RATIO). React les pose par le code
          (element.style), ce que la politique de contenu permet. */}
      <div className="places-map__frame" ref={frameRef} style={FRAME_STYLE}>
        {/* Le fond : les terres en pointillé, dessinées par le CSS (masque
            land-dots.svg sur la couleur du jeton --pointille-carte).
            Décoratif : les villes sont les boutons ci-dessous. */}
        <div className="places-map__land" aria-hidden="true" />
        {points.length > 0 && (
          <ul className="places-map__points" aria-label="Villes en direct sur la carte" onKeyDown={handleKeyDown}>
            {points.map((point, index) => (
              <MapPoint
                key={point.key}
                point={point}
                isActive={index === activeIndex}
                isSelected={point === selectedPoint}
                isStamped={point.places.some((place) => stamped.has(stampKey(place.countryCode, place.name)))}
                isTipOpen={tipKey === point.key}
                isGroupOpen={openGroupKey === point.key}
                selectedId={point === selectedPoint ? selectedId : null}
                onChoose={onChoose}
                onPrefetch={onPrefetch}
                registerButton={registerButton}
                showTip={showTip}
                hideTip={hideTip}
                activate={activate}
                toggleGroup={toggleGroup}
                closeGroup={closeGroup}
              />
            ))}
          </ul>
        )}
        {selectedPoint && (
          <SelectedLabel
            point={selectedPoint}
            place={selectedPoint.places.find((place) => place.id === selectedId)}
            hint={hintPlace?.id === selectedId ? hint.text : null}
          />
        )}
        <MapLegend isMember={isMember} />
        {/* Toujours présent, pour que le lecteur d'écran annonce le message
            dès qu'il s'y écrit (thème sans radio, aucune ville). */}
        <p role="status" className="places-map__message">
          {message ?? ''}
        </p>
      </div>
      <p id="map-help" className="visually-hidden">
        {KEYBOARD_HELP}
      </p>
      {/* Toujours présent, pour que le lecteur d'écran annonce ce qui s'y
          écrit : l'indice de la ville choisie (cliquer encore, ou aucune
          radio en direct). */}
      <p role="status" className="visually-hidden">
        {hintPlace ? hintAnnouncement(hintPlace.name, hint.text) : ''}
      </p>
    </div>
  )
}

// La place d'un élément sur la carte, en pourcentage (left, top).
// Sécurité : la politique de contenu (style-src 'self') interdit les
// attributs style écrits dans le HTML, mais React pose ces valeurs par le
// code (element.style), ce qu'elle permet ; le test de bout en bout de la
// politique le vérifie.
function positionOf(point) {
  return { left: `${point.x * 100}%`, top: `${point.y * 100}%` }
}

// Un point de la carte : une ville seule, ou un groupe de villes trop
// proches. Reçoit le point ({ key, x, y, places }), son état (actif,
// choisi, tamponné, info-bulle ou liste ouverte) et les fonctions de
// PlacesMap. Renvoie un élément de liste.
// memo : survoler un point ne redessine que lui, pas les 200 autres.
const MapPoint = memo(function MapPoint({
  point,
  isActive,
  isSelected,
  isStamped,
  isTipOpen,
  isGroupOpen,
  selectedId,
  onChoose,
  onPrefetch,
  registerButton,
  showTip,
  hideTip,
  activate,
  toggleGroup,
  closeGroup,
}) {
  const isGroup = point.places.length > 1
  const city = point.places[0]
  const classes = [
    'map-point',
    isGroup && 'map-point--group',
    isStamped && 'map-point--stamped',
    isSelected && 'map-point--selected',
  ]

  const hoverPrefetch = useHoverPrefetch(onPrefetch)

  // L'arrivée sur un point : l'info-bulle, et la lecture d'avance des radios
  // d'une ville seule (pour un groupe, celles de la ville choisie dans sa
  // liste) : tout de suite au clavier, après un court arrêt à la souris.
  function arriveByKeyboard() {
    showTip(point.key)
    if (!isGroup) onPrefetch(city.id)
  }
  function arriveByMouse() {
    showTip(point.key)
    if (!isGroup) hoverPrefetch.start(city.id)
  }

  return (
    // Le survol est suivi sur tout l'élément, info-bulle comprise : on peut
    // passer la souris sur l'info-bulle sans qu'elle disparaisse.
    <li
      className={classes.filter(Boolean).join(' ')}
      style={positionOf(point)}
      onMouseEnter={arriveByMouse}
      onMouseLeave={() => {
        hoverPrefetch.cancel()
        hideTip(point.key)
      }}
    >
      {/* tabIndex : 0 pour le seul point actif (l'arrêt de la touche Tab
          dans la carte), -1 pour les autres, que les flèches atteignent.
          aria-pressed : la ville choisie est « enfoncée ». Un groupe dit
          s'il a ouvert sa liste (aria-expanded). */}
      <button
        type="button"
        ref={(element) => registerButton(point.key, element)}
        className="map-point__button"
        tabIndex={isActive ? 0 : -1}
        aria-label={isGroup ? groupName(point.places) : cityName(city)}
        aria-describedby="map-help"
        aria-pressed={isGroup ? undefined : isSelected}
        aria-expanded={isGroup ? isGroupOpen : undefined}
        onFocus={() => {
          activate(point.key)
          arriveByKeyboard()
        }}
        onBlur={() => hideTip(point.key)}
        onClick={() => (isGroup ? toggleGroup(point.key) : onChoose(city.id))}
      >
        {isGroup && (
          <span className="map-point__count" aria-hidden="true">
            {point.places.length}
          </span>
        )}
      </button>
      {/* L'étiquette de la ville choisie dit déjà tout : pas d'info-bulle
          en plus sur elle. */}
      {isTipOpen && !(isSelected && !isGroup) && <PointTip places={point.places} />}
      {isGroupOpen && (
        <GroupList
          places={point.places}
          selectedId={selectedId}
          onChoose={(id) => {
            closeGroup(true)
            onChoose(id)
          }}
          onPrefetch={onPrefetch}
          onClose={closeGroup}
        />
      )}
    </li>
  )
})

// L'info-bulle d'un point : le drapeau (décoratif, ELS-85), le nom de
// chaque ville et son pays, son heure locale et son nombre de radios.
// Reçoit les villes du point ; renvoie l'info-bulle.
// Elle n'existe que pendant le survol ou le focus : l'heure de 200 villes
// n'est pas recalculée chaque minute pour rien.
function PointTip({ places }) {
  const now = useCurrentMinute()
  return (
    <span role="tooltip" className="map-point__tip">
      {places.map((place) => (
        <CityLine key={place.id} place={place} now={now} withCountry />
      ))}
    </span>
  )
}

// Une ville dans l'info-bulle ou dans la liste d'un point groupé : son
// drapeau (décoratif, ELS-85), son nom (et son pays, dans l'info-bulle) et
// sa légende « 17 h 24, 24 radios ». Écrite une fois pour les deux.
// Reçoit le lieu, l'instant présent et withCountry ; renvoie la ligne.
function CityLine({ place, now, withCountry = false }) {
  return (
    <span className="map-city">
      <PixelFlag countryCode={place.countryCode} size={18} />
      <span className="map-city__name">{withCountry ? `${place.name}, ${place.countryName}` : place.name}</span>
      <span className="map-city__caption">{cityCaption(place, now)}</span>
    </span>
  )
}

// La lecture d'avance au survol de la souris, après HOVER_PREFETCH_DELAY_MS.
// Reçoit onPrefetch(id). Renvoie { start(id), cancel() } : start programme
// la lecture (en annulant la précédente), cancel l'annule (la souris est
// partie avant le délai). Le minuteur est aussi annulé si l'élément quitte
// la page.
function useHoverPrefetch(onPrefetch) {
  const timerRef = useRef(null)
  const cancel = useCallback(() => {
    clearTimeout(timerRef.current)
    timerRef.current = null
  }, [])
  const start = useCallback(
    (id) => {
      clearTimeout(timerRef.current)
      // Asynchrone : la lecture part plus tard, si rien ne l'a annulée.
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        onPrefetch(id)
      }, HOVER_PREFETCH_DELAY_MS)
    },
    [onPrefetch],
  )
  useEffect(() => cancel, [cancel])
  return { start, cancel }
}

// La liste des villes d'un point groupé, ouverte par son clic : de vrais
// boutons, nommés comme les points d'une ville seule. Le focus va sur la
// première ville à l'ouverture ; Échap ferme la liste et rend le focus au
// point ; un clic ou un focus hors de la liste la ferme. Les flèches haut
// et bas passent d'une ville à l'autre.
// Reçoit les villes, l'identifiant de la ville choisie (ou null),
// onChoose(id), onPrefetch(id) et onClose(returnFocus). Renvoie la liste.
function GroupList({ places, selectedId, onChoose, onPrefetch, onClose }) {
  const listRef = useRef(null)
  const now = useCurrentMinute()
  const hoverPrefetch = useHoverPrefetch(onPrefetch)

  // À l'ouverture : le focus sur la première ville. Puis, tant que la liste
  // est ouverte, un clic ailleurs dans la page la ferme.
  useEffect(() => {
    listRef.current?.querySelector('button')?.focus()
    function handlePointerDown(event) {
      // Le point lui-même (son bouton) ouvre et ferme la liste : on le
      // laisse faire, sinon la liste se fermerait puis se rouvrirait.
      if (!listRef.current?.parentElement.contains(event.target)) onClose(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [onClose])

  function handleKeyDown(event) {
    // stopPropagation : ces touches ne concernent pas la carte (PlacesMap
    // déplacerait le focus vers un autre point).
    event.stopPropagation()
    if (event.key === 'Escape') {
      onClose(true)
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const buttons = [...listRef.current.querySelectorAll('button')]
    const index = buttons.indexOf(document.activeElement)
    const next = event.key === 'ArrowDown' ? Math.min(index + 1, buttons.length - 1) : Math.max(index - 1, 0)
    buttons[next].focus()
  }

  return (
    <ul
      ref={listRef}
      className="map-group"
      aria-label="Villes de ce groupe"
      onKeyDown={handleKeyDown}
      // Le focus quitte la liste (Tab) pour un élément hors du point : la
      // liste se ferme, sans reprendre le focus.
      onBlur={(event) => {
        if (!event.currentTarget.parentElement.contains(event.relatedTarget)) onClose(false)
      }}
    >
      {places.map((place) => (
        <li key={place.id}>
          <button
            type="button"
            className="map-group__city"
            aria-label={cityName(place)}
            aria-pressed={place.id === selectedId}
            onMouseEnter={() => hoverPrefetch.start(place.id)}
            onMouseLeave={hoverPrefetch.cancel}
            onFocus={() => onPrefetch(place.id)}
            onClick={() => onChoose(place.id)}
          >
            <CityLine place={place} now={now} />
          </button>
        </li>
      ))}
    </ul>
  )
}

// L'étiquette de la ville choisie, sous son point : « Séoul » et « 17 h 24,
// 24 radios », comme sur la maquette, et l'indice si le son n'a pas pu
// partir (« Choisis-la encore pour écouter. », « Aucune radio en direct ici
// pour l'instant. »). Reçoit le point, la ville et l'indice (ou null). Décorative pour le lecteur d'écran (aria-hidden) : le bouton de la
// ville dit déjà son nom et qu'il est choisi, et le message est annoncé par
// la zone role="status" de la carte.
function SelectedLabel({ point, place, hint }) {
  const now = useCurrentMinute()
  if (!place) return null
  return (
    <div className="map-label" style={positionOf(point)} aria-hidden="true">
      <strong className="map-label__name">{place.name}</strong>
      <span className="map-label__caption">{cityCaption(place, now)}</span>
      {hint && <span className="map-label__hint">{hint}</span>}
    </div>
  )
}

// La légende, discrète, en bas à gauche de la carte : ce que veulent dire
// les cercles. « Déjà tamponnée » seulement pour un membre connecté, le
// seul à voir des cercles en pointillé. Reçoit isMember.
function MapLegend({ isMember }) {
  return (
    <ul className="map-legend" aria-label="Légende de la carte">
      <li className="map-legend__item">
        <span className="map-legend__mark map-legend__mark--live" aria-hidden="true" />
        Ville en direct
      </li>
      {isMember && (
        <li className="map-legend__item">
          <span className="map-legend__mark map-legend__mark--stamped" aria-hidden="true" />
          Déjà tamponnée
        </li>
      )}
    </ul>
  )
}
