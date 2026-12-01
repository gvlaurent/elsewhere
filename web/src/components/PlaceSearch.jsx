// Rôle : la recherche au-dessus de la carte de l'ordinateur (ELS-99), dans
// PlacesDesktop.jsx, entre « Elsewhere » et les puces de thèmes :
//
//   Elsewhere  [🔍 Aller à une ville ou une radio ]  (Tout) (Jazz) (Fado)…
//              ┌──────────────────────────────────┐
//              │ 🇳🇬 Lagos, Nigeria                │  ← villes (nom ou pays)
//              │ 🇳🇬 Cool FM — Lagos, Nigeria      │  ← puis radios
//              └──────────────────────────────────┘
//
// Elle suit le motif « combobox » d'ARIA 1.2 (liste de suggestions
// attachée à un champ) : le focus reste dans le champ ; les flèches
// déplacent une suggestion « active », que le lecteur d'écran lit grâce à
// aria-activedescendant ; Entrée la choisit (la première, sans suggestion
// active) ; Échap ferme la liste, puis vide le champ. Taper un pays propose
// ses villes : il n'y a pas de suggestion « pays » à part.
//
// D'où viennent les suggestions, sans aucun appel réseau au moment du
// choix (règle Safari : play() dans le geste, jamais après une attente) :
// - les villes : la liste des lieux, déjà dans le navigateur ;
// - les radios : les tableaux du direct déjà lus, dans le cache de la carte
//   (map/use-place-boards.js, ELS-98) : villes survolées ou choisies, les
//   3 premières villes trouvées, lues d'avance pendant la frappe, et la
//   ville active, lue d'avance quand les flèches s'y arrêtent.
// Limite assumée (ADR-0026 §7, ELS-118) : une radio se trouve par son nom
// seulement si sa ville a déjà été lue ; par le nom de sa ville, toujours.
//
// Une ville choisie dont les radios ne sont pas encore lues (frappe
// rapide) reste dans le champ comme suggestion active : la carte dit
// « Choisis-la encore pour écouter », et un second Entrée (ou clic) joue.
//
// La comparaison est celle du téléphone (places/match-place.js, ELS-92) :
// une seule logique pour les deux tailles d'écran.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { CHOICE } from '../map/use-choose-or-play.js'
import { buildSuggestions, filterPlaces, isSearchable } from '../places/match-place.js'
import { Icon } from './Icon.jsx'
import { PixelFlag } from './PixelArt.jsx'

// Le délai après la dernière lettre (ou la dernière flèche) avant de lire
// d'avance les radios des villes trouvées : on ne demande pas les radios
// de chaque lettre tapée.
export const SEARCH_PREFETCH_DELAY_MS = 150

// Le nombre de villes trouvées dont on lit les radios d'avance, au plus,
// par frappe.
const PREFETCH_CITY_COUNT = 3

// Le délai après la dernière lettre avant d'annoncer le nombre de
// suggestions : une annonce par recherche, pas une par lettre.
const ANNOUNCE_DELAY_MS = 500

// Le texte annoncé : « 1 suggestion », « 3 suggestions », « Aucune
// suggestion ». Reçoit le nombre ; renvoie le texte.
function countText(count) {
  if (count === 0) return 'Aucune suggestion'
  return count === 1 ? '1 suggestion' : `${count} suggestions`
}

// Reçoit :
// - places : les lieux visibles sur la carte (ceux du thème choisi, ou tous) ;
// - peekBoard(id), loadBoard(id) : le cache des tableaux de la carte, déjà
//   lié au thème du filtre (PlacesDesktop.jsx) ;
// - onChoosePlace(id) : une ville est choisie (même chemin que le clic sur
//   la carte) ; renvoie CHOICE (map/use-choose-or-play.js) ;
// - onChooseStation(placeId, stationId) : une radio est choisie.
// Les deux sont appelées pendant le geste (clic ou Entrée) : le son peut y
// partir. Renvoie le champ, sa liste et la zone annoncée.
export function PlaceSearch({ places, peekBoard, loadBoard, onChoosePlace, onChooseStation }) {
  const [query, setQuery] = useState('')
  // La liste peut être fermée (Échap, focus parti) sans vider le champ.
  const [isOpen, setIsOpen] = useState(false)
  // La suggestion active, par sa clé (stable quand des radios arrivent).
  const [activeKey, setActiveKey] = useState(null)
  // Augmenté quand un tableau lu d'avance arrive : la liste se redessine
  // et montre ses radios (le cache, lui, ne redessine rien).
  const [, setBoardArrivals] = useState(0)
  // L'annonce et la recherche à laquelle elle répond : une annonce d'une
  // recherche précédente n'est jamais montrée (ni relue).
  const [announcement, setAnnouncement] = useState({ query: '', text: '' })
  const listId = useId()
  const optionIdPrefix = useId()

  const searchable = isSearchable(query)
  // Les villes trouvées, pour la lecture d'avance (useMemo : une même
  // liste tant que la recherche ne change pas, sinon l'effet repartirait).
  const matchedPlaces = useMemo(() => (searchable ? filterPlaces(places, query) : []), [searchable, places, query])
  // Les tableaux déjà lus des villes visibles, lus dans le cache sans
  // attendre (peek) : seulement à partir de 2 lettres.
  const boards = searchable ? places.map((place) => peekBoard(place.id)).filter(Boolean) : []
  const suggestions = buildSuggestions(places, boards, query)
  const isListShown = isOpen && suggestions.length > 0
  const activeIndex = suggestions.findIndex((item) => item.key === activeKey)
  const active = activeIndex === -1 ? null : suggestions[activeIndex]

  // Le nombre de suggestions, gardé hors de l'état pour l'annonce (qui ne
  // doit pas repartir quand des radios arrivent). Mis à jour après chaque
  // affichage, jamais pendant.
  const countRef = useRef(0)
  useEffect(() => {
    countRef.current = suggestions.length
  })

  // Les villes dont on lit les radios d'avance, après un court arrêt de la
  // frappe ou des flèches : les 3 premières trouvées, et la ville active si
  // elle est plus bas. Le texte de leurs identifiants sert de dépendance :
  // l'effet ne repart que si la liste change vraiment.
  const activePlaceId = active?.kind === 'place' ? active.place.id : null
  const prefetchIds = matchedPlaces.slice(0, PREFETCH_CITY_COUNT).map((place) => place.id)
  if (activePlaceId !== null && !prefetchIds.includes(activePlaceId)) prefetchIds.push(activePlaceId)
  const prefetchList = prefetchIds.join(',')

  // La lecture d'avance elle-même. loadBoard ne relance jamais une lecture
  // déjà faite ou en cours (même cache que la carte).
  useEffect(() => {
    if (prefetchList === '') return undefined
    const timer = setTimeout(() => {
      for (const id of prefetchList.split(',').map(Number)) {
        if (peekBoard(id)) continue
        // Asynchrone : la réponse arrive plus tard ; elle redessine la
        // liste. Une erreur ne dit rien ici (la ville reste proposée).
        loadBoard(id).then(
          () => setBoardArrivals((count) => count + 1),
          () => {},
        )
      }
    }, SEARCH_PREFETCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [prefetchList, peekBoard, loadBoard])

  // Annonce le nombre de suggestions une fois la frappe arrêtée : une seule
  // fois par recherche, même si des radios arrivent ensuite.
  useEffect(() => {
    if (!searchable) return undefined
    const timer = setTimeout(() => setAnnouncement({ query, text: countText(countRef.current) }), ANNOUNCE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query, searchable])
  const announced = searchable && announcement.query === query ? announcement.text : ''

  // Le texte change : la liste s'ouvre, sans suggestion active.
  function handleChange(event) {
    setQuery(event.target.value)
    setIsOpen(true)
    setActiveKey(null)
  }

  // Choisit une suggestion : prévient la page pendant le geste (le son peut
  // y partir), puis vide le champ et ferme la liste. Une ville dont les
  // radios ne sont pas encore lues reste dans le champ comme suggestion
  // active, la liste ouverte : le geste suivant (Entrée ou clic) jouera.
  function choose(item) {
    const result = item.kind === 'place' ? onChoosePlace(item.place.id) : onChooseStation(item.place.id, item.station.id)
    if (result === CHOICE.PENDING) {
      setIsOpen(true)
      setActiveKey(item.key)
      return
    }
    setQuery('')
    setIsOpen(false)
    setActiveKey(null)
  }

  // Les touches du motif combobox. Les autres font leur travail habituel.
  function handleKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (suggestions.length === 0) return
      // preventDefault : le curseur du champ ne saute pas au début ou à la fin.
      event.preventDefault()
      setIsOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      // Sans suggestion active : la première (vers le bas) ou la dernière
      // (vers le haut). Sinon, la suivante, en revenant au début après la fin.
      const start = activeIndex === -1 ? (step === 1 ? -1 : 0) : activeIndex
      const next = (start + step + suggestions.length) % suggestions.length
      setActiveKey(suggestions[next].key)
    } else if (event.key === 'Enter') {
      if (!isListShown) return
      event.preventDefault()
      choose(active ?? suggestions[0])
    } else if (event.key === 'Escape') {
      // preventDefault : un champ type="search" se viderait de lui-même dès
      // le premier Échap ; on ferme d'abord la liste.
      event.preventDefault()
      if (isListShown) {
        setIsOpen(false)
        setActiveKey(null)
      } else {
        setQuery('')
      }
    }
  }

  return (
    <div className="atlas-search">
      <label className="visually-hidden" htmlFor={`${listId}-input`}>
        Chercher une ville ou une radio
      </label>
      <div className="atlas-search__field">
        <Icon name="search" size={16} />
        <input
          id={`${listId}-input`}
          className="atlas-search__input"
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isListShown}
          aria-controls={listId}
          aria-activedescendant={isListShown && active ? `${optionIdPrefix}-${active.key}` : undefined}
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setIsOpen(false)}
          placeholder="Aller à une ville ou une radio"
          autoComplete="off"
          // Pas de correction automatique sur un nom de ville étranger.
          autoCorrect="off"
          spellCheck={false}
        />
      </div>
      {isListShown && (
        <ul id={listId} className="atlas-search__list" role="listbox" aria-label="Suggestions">
          {suggestions.map((item) => (
            // mousedown sans effet : le focus reste dans le champ (motif
            // combobox), et le clic qui suit choisit la suggestion.
            <li
              key={item.key}
              id={`${optionIdPrefix}-${item.key}`}
              className="atlas-search__option"
              role="option"
              aria-selected={item.key === active?.key}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(item)}
            >
              <PixelFlag countryCode={item.place.countryCode} size={20} />
              <SuggestionText item={item} />
            </li>
          ))}
        </ul>
      )}
      {/* Zone annoncée (polite), présente dès l'affichage : une zone ajoutée
          en même temps que son texte n'est pas toujours lue. */}
      <p className="visually-hidden" aria-live="polite">
        {announced}
      </p>
    </div>
  )
}

// Le texte d'une suggestion. Reçoit la suggestion ; renvoie « Lagos,
// Nigeria » pour une ville, « Cool FM — Lagos, Nigeria » pour une radio.
function SuggestionText({ item }) {
  const where = `${item.place.name}, ${item.place.countryName}`
  if (item.kind === 'place') return <span className="atlas-search__name">{where}</span>
  return (
    <span>
      <span className="atlas-search__name">{item.station.name}</span>
      {/* Le tiret entre les deux, hors des balises : le nom lu par le
          lecteur d'écran garde ses espaces. */}
      {' — '}
      <span className="atlas-search__where">{where}</span>
    </span>
  )
}
