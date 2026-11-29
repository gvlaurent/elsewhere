// Rôle : la page des lieux dans la version ordinateur (ELS-80, ADR-0017),
// affichée par PlacesPage au-delà de 64rem de large. La carte du monde en
// pixels prend le plus de place possible, avec une antenne par lieu ; sous
// elle, la barre « Lieux en direct » :
//
//   [Lieu ▾ Lagos, Nigeria]  [Radio ▾ Cool FM — Fela Kuti - Zombie]
//   [▶ Écouter]  [🎲 Surprends-moi]  Voir tout le direct de Lagos →
//
// Règle du son (RGAA 4.10, et les navigateurs) : changer d'option dans un
// menu ne lance jamais la radio. Au clavier, les flèches parcourent les
// options une à une : un son à chaque flèche serait pénible. Seuls deux
// clics lancent l'écoute : « Écouter » et « Surprends-moi ». Dans les deux
// cas, player.play() est appelé pendant le clic lui-même, sans rien
// attendre : Safari (Mac et iPhone) bloque un son lancé après une attente.
// C'est pourquoi « Surprends-moi » lit d'avance les radios des lieux.
//
// Les radios du lieu choisi viennent de la même route que le tableau du
// direct (GET /api/places/:id/stations) : un titre n'y figure que s'il a été
// lu il y a moins de 5 minutes. Jamais de faux titre.
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { getPlaceBoard } from '../api/places-api.js'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { PixelDice } from '../components/PixelArt.jsx'
import { PlacesMap } from '../components/PlacesMap.jsx'
import { useApiData } from '../hooks/use-api-data.js'
import { placeEntry } from '../player/entry-list.js'
import { usePlayer } from '../player/player-context.js'
import { pickAtRandom, surprisePlaces } from './surprise.js'

// Charge le tableau du direct du lieu choisi, ou rien s'il n'y en a pas.
// Reçoit l'identifiant du lieu (nombre) ou null ; renvoie { place,
// stations } ou null. Définie hors du composant : useApiData demande une
// fonction stable.
function loadBoard(placeId) {
  if (placeId === null) return Promise.resolve(null)
  return getPlaceBoard(String(placeId))
}

// Une liste vide, toujours la même : tant que les lieux ne sont pas
// chargés, la lecture d'avance de « Surprends-moi » ne repart pas à chaque
// affichage (un nouveau [] serait une nouvelle liste pour React).
const NO_PLACES = []

// Lance une radio d'un lieu dans le lecteur commun, avec la liste d'entrée
// du lieu : « Radio suivante » restera dans ce lieu, comme depuis le
// tableau du direct. Partagée par « Écouter » et « Surprends-moi ». À
// appeler pendant le clic. Reçoit le lecteur (usePlayer), le tableau du
// direct du lieu ({ place, stations }) et l'identifiant de la radio ; ne
// renvoie rien (rien ne se passe si la radio n'est pas dans le lieu).
function playFromBoard(player, board, stationId) {
  const entry = placeEntry(board.place, board.stations)
  const playable = entry.stations.find((station) => station.id === stationId)
  if (playable) player.play(playable, entry)
}

// Lit d'avance les radios de chaque lieu candidat de « Surprends-moi »
// (surprisePlaces), toutes en même temps, dès que les lieux sont chargés :
// ainsi le clic n'a plus rien à attendre avant de lancer le son. Reçoit
// les lieux ; renvoie { status, boards } : status vaut 'loading', 'ready'
// (lecture finie, boards : les tableaux du direct lus) ou 'error' (aucun
// tableau n'a pu être lu). Un lieu dont la lecture échoue est seulement
// écarté du tirage.
function useSurpriseBoards(places) {
  const [result, setResult] = useState({ places: null, status: 'loading', boards: [] })

  useEffect(() => {
    const candidates = surprisePlaces(places)
    // Asynchrone : si les lieux changent avant les réponses, celles-ci
    // sont ignorées. allSettled attend toutes les lectures, réussies ou non.
    let isCurrent = true
    Promise.allSettled(candidates.map((place) => getPlaceBoard(String(place.id)))).then((outcomes) => {
      if (!isCurrent) return
      const boards = outcomes.filter((outcome) => outcome.status === 'fulfilled').map((outcome) => outcome.value)
      const failed = candidates.length > 0 && boards.length === 0
      setResult({ places, status: failed ? 'error' : 'ready', boards })
    })
    return () => {
      isCurrent = false
    }
  }, [places])

  // Aucun lieu candidat : rien à lire, le tirage est prêt (il dira qu'il
  // n'y a aucune radio).
  if (surprisePlaces(places).length === 0) return { status: 'ready', boards: [] }
  // La réponse porte sur une autre liste de lieux : on est en chargement.
  if (result.places !== places) return { status: 'loading', boards: [] }
  return result
}

// Ce que dit le bouton « Surprends-moi » quand il attend, par état de la
// lecture d'avance (lié au bouton par aria-describedby).
const SURPRISE_WAIT = {
  loading: 'Préparation du tirage…',
  error: 'Impossible de lire les radios des lieux. Rechargez la page pour réessayer.',
}

// Reçoit l'état de la liste des lieux, lue par PlacesPage avec useApiData
// ({ status, places, error, retry }), et random, la fonction de tirage de
// « Surprends-moi » (un nombre de 0 compris à 1 exclu) : Math.random par
// défaut, une fonction simulée dans les tests. Renvoie la page.
export function PlacesDesktop({ status, places, error, retry, random = Math.random }) {
  const loadedPlaces = status === 'success' ? places : NO_PLACES
  const [placeId, setPlaceId] = useState(null)
  // La radio choisie dans le menu, ou null : on prend alors la première
  // radio du lieu (voir chosenStation).
  const [stationId, setStationId] = useState(null)
  // Le message de « Surprends-moi » quand il n'a rien pu lancer.
  const [surpriseMessage, setSurpriseMessage] = useState(null)
  const board = useApiData(loadBoard, placeId)
  const surpriseBoards = useSurpriseBoards(loadedPlaces)
  const player = usePlayer()
  const stationMenuRef = useRef(null)

  const place = loadedPlaces.find((candidate) => candidate.id === placeId) ?? null
  const boardData = board.status === 'success' ? board.data : null
  const stations = boardData?.stations ?? []
  const chosenStation = stations.find((station) => station.id === stationId) ?? stations[0] ?? null
  const isSurpriseReady = surpriseBoards.status === 'ready'

  // Choisit un lieu (menu « Lieu » ou antenne). Reçoit son identifiant, ou
  // null pour « aucun lieu ». La radio revient à la première du lieu.
  function choosePlace(id) {
    setPlaceId(id)
    setStationId(null)
    setSurpriseMessage(null)
  }

  // Une antenne de la carte a été touchée : le lieu est choisi, et le focus
  // passe au menu « Radio », pour enchaîner au clavier. flushSync applique
  // le choix tout de suite : le menu « Radio », désactivé sans lieu, est
  // activé avant de recevoir le focus. L'adresse de la page ne change pas.
  function chooseFromMap(id) {
    flushSync(() => choosePlace(id))
    stationMenuRef.current?.focus()
  }

  // « Écouter » : lance la radio choisie dans le lecteur commun. Le son
  // démarre ici, pendant le clic, et nulle part ailleurs.
  function listen() {
    if (boardData && chosenStation) playFromBoard(player, boardData, chosenStation.id)
  }

  // « Surprends-moi » : tire un lieu parmi ceux dont les radios ont été lues
  // d'avance, puis une de ses radios, met les deux menus à jour et lance
  // l'écoute, car ce clic est le geste de l'auditeur. Tout est synchrone :
  // play() part pendant le clic. Le tirage lui-même est dans surprise.js.
  function surprise() {
    // aria-disabled n'empêche pas le clic : on l'ignore ici.
    if (!isSurpriseReady) return
    const withStations = surpriseBoards.boards.filter((candidate) => candidate.stations.length > 0)
    const target = pickAtRandom(withStations, random)
    if (!target) {
      setSurpriseMessage('Aucune radio n’est en direct pour l’instant.')
      return
    }
    const station = pickAtRandom(target.stations, random)
    choosePlace(target.place.id)
    setStationId(station.id)
    playFromBoard(player, target, station.id)
  }

  return (
    <div className="places-desktop">
      {/* Le titre de la page, lu par les lecteurs d'écran mais pas dessiné :
          le menu latéral montre déjà le logo et « Elsewhere » (ADR-0016). */}
      <h1 className="visually-hidden">Elsewhere</h1>
      <PlacesMap places={loadedPlaces} selectedId={placeId} onChoose={chooseFromMap} />
      <section className="place-picker" aria-labelledby="places-title">
        <h2 id="places-title">Lieux en direct</h2>
        {status === 'loading' && <p role="status">Chargement…</p>}
        {status === 'error' && <LoadError error={error} onRetry={retry} />}
        {status === 'success' && (
          <>
            {loadedPlaces.length === 0 && <p className="note">Aucun lieu n'a de radio en direct pour l'instant.</p>}
            <div className="place-picker__menus">
              <div className="field">
                <label className="field-label" htmlFor="place-menu">
                  Lieu
                </label>
                <select
                  id="place-menu"
                  className="field-input"
                  value={placeId ?? ''}
                  onChange={(event) => choosePlace(event.target.value === '' ? null : Number(event.target.value))}
                >
                  <option value="">Choisir un lieu</option>
                  {loadedPlaces.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.name}, {candidate.countryName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="station-menu">
                  Radio
                </label>
                {/* Désactivé tant qu'aucun lieu n'est choisi. Pendant le
                    chargement, en cas d'erreur ou sans radio, il reste
                    activé (il peut recevoir le focus d'une antenne) et sa
                    seule option dit l'état. */}
                <select
                  id="station-menu"
                  ref={stationMenuRef}
                  className="field-input"
                  disabled={placeId === null}
                  value={chosenStation?.id ?? ''}
                  onChange={(event) => setStationId(Number(event.target.value))}
                >
                  <StationOptions hasPlace={placeId !== null} board={board} stations={stations} />
                </select>
              </div>
            </div>
            <div className="place-picker__actions">
              <button type="button" className="button-primary" disabled={!chosenStation} onClick={listen}>
                <Icon name="play" size={18} />
                Écouter
              </button>
              {/* aria-disabled plutôt que disabled : le bouton reste
                  atteignable au clavier, et sa raison d'attendre est lue
                  avec lui (aria-describedby). */}
              <button
                type="button"
                className="button-secondary place-picker__surprise"
                aria-disabled={isSurpriseReady ? undefined : 'true'}
                aria-describedby={isSurpriseReady ? undefined : 'surprise-wait'}
                onClick={surprise}
              >
                <PixelDice />
                Surprends-moi
              </button>
              {!isSurpriseReady && (
                <span id="surprise-wait" className="place-picker__wait">
                  {SURPRISE_WAIT[surpriseBoards.status]}
                </span>
              )}
              {place && (
                <Link to={`/lieux/${place.id}`} className="place-picker__board-link">
                  Voir tout le direct de {place.name}
                  <Icon name="chevron" size={18} />
                </Link>
              )}
            </div>
            {board.status === 'error' && <LoadError error={board.error} onRetry={board.retry} />}
          </>
        )}
        {/* Toujours présent, pour que le lecteur d'écran annonce le message
            dès qu'il s'y écrit. */}
        <p role="status" className="place-picker__message">
          {surpriseMessage}
        </p>
      </section>
    </div>
  )
}

// Les options du menu « Radio ». Reçoit hasPlace (un lieu est-il choisi ?),
// l'état du chargement des radios (board) et les radios du lieu. Renvoie
// les options : une par radio, ou une seule qui dit l'état.
function StationOptions({ hasPlace, board, stations }) {
  if (!hasPlace) return <option value="">Choisissez d’abord un lieu</option>
  if (board.status === 'loading') return <option value="">Chargement des radios…</option>
  if (board.status === 'error') return <option value="">Radios indisponibles</option>
  if (stations.length === 0) return <option value="">Aucune radio en direct ici</option>
  return stations.map((station) => (
    // Le titre en cours n'est écrit que s'il est frais (l'API renvoie null
    // sinon) : sinon, le nom de la radio seul.
    <option key={station.id} value={station.id}>
      {station.title ? `${station.name} — ${station.title}` : station.name}
    </option>
  ))
}
