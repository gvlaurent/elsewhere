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
// clics lancent l'écoute : « Écouter » et « Surprends-moi ».
//
// Les radios du lieu choisi viennent de la même route que le tableau du
// direct (GET /api/places/:id/stations) : un titre n'y figure que s'il a été
// lu il y a moins de 5 minutes. Jamais de faux titre.
import { useMemo, useRef, useState } from 'react'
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

// Reçoit l'état de la liste des lieux, lue par PlacesPage avec useApiData :
// { status, places, error, retry }. Renvoie la page.
export function PlacesDesktop({ status, places, error, retry }) {
  const loadedPlaces = status === 'success' ? places : []
  const [placeId, setPlaceId] = useState(null)
  // La radio choisie dans le menu, ou null : on prend alors la première
  // radio du lieu (voir chosenStation).
  const [stationId, setStationId] = useState(null)
  // Le message de « Surprends-moi » quand il n'a rien pu lancer.
  const [surpriseMessage, setSurpriseMessage] = useState(null)
  const board = useApiData(loadBoard, placeId)
  const player = usePlayer()
  const stationMenuRef = useRef(null)
  // Le numéro du dernier tirage de « Surprends-moi » : un tirage plus
  // ancien, dont la réponse arrive en retard, est ignoré.
  const surpriseRef = useRef(0)

  const place = loadedPlaces.find((candidate) => candidate.id === placeId) ?? null
  const boardData = board.status === 'success' ? board.data : null
  const stations = boardData?.stations ?? []
  const chosenStation = stations.find((station) => station.id === stationId) ?? stations[0] ?? null
  // La liste d'entrée du lecteur : les radios de ce lieu, dans l'ordre du
  // menu. « Radio suivante » restera dans ce lieu, comme depuis le tableau.
  const entry = useMemo(() => (boardData ? placeEntry(boardData.place, boardData.stations) : null), [boardData])

  // Choisit un lieu (menu « Lieu » ou antenne). Reçoit son identifiant, ou
  // null pour « aucun lieu ». La radio revient à la première du lieu.
  function choosePlace(id) {
    surpriseRef.current += 1 // un tirage en cours ne doit plus rien changer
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
    const playable = entry?.stations.find((station) => station.id === chosenStation?.id)
    if (playable) player.play(playable, entry)
  }

  // « Surprends-moi » : tire un lieu qui a des radios, puis une de ses
  // radios ; met les deux menus à jour et lance l'écoute, car ce clic est
  // le geste de l'auditeur. Le hasard vient de Math.random, simulé dans les
  // tests (le tirage lui-même est dans surprise.js).
  async function surprise() {
    const target = pickAtRandom(surprisePlaces(loadedPlaces), Math.random)
    if (!target) {
      setSurpriseMessage('Aucune radio n’est en direct pour l’instant.')
      return
    }
    choosePlace(target.id)
    const draw = surpriseRef.current
    let targetBoard
    try {
      // Asynchrone : on lit les radios du lieu tiré. La même demande part
      // aussi pour le menu « Radio » (useApiData) : une seconde lecture,
      // légère, plutôt qu'un cache de plus.
      targetBoard = await getPlaceBoard(String(target.id))
    } catch {
      if (draw === surpriseRef.current) setSurpriseMessage('Impossible de lire les radios de ce lieu. Réessayez.')
      return
    }
    // L'auditeur a choisi autre chose pendant la lecture : on n'impose rien.
    if (draw !== surpriseRef.current) return
    const station = pickAtRandom(targetBoard.stations, Math.random)
    if (!station) {
      setSurpriseMessage('Aucune radio n’est en direct ici pour l’instant.')
      return
    }
    setStationId(station.id)
    const targetEntry = placeEntry(targetBoard.place, targetBoard.stations)
    // Asynchrone : le son démarre après la lecture des radios, et non
    // pendant le clic lui-même. Les navigateurs d'ordinateur l'autorisent
    // d'ordinaire, l'auditeur venant de cliquer sur la page. S'ils le
    // refusaient, le lecteur afficherait « Son bloqué » et son bouton pour
    // relancer (PlayerProvider).
    player.play(
      targetEntry.stations.find((candidate) => candidate.id === station.id),
      targetEntry,
    )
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
              <button type="button" className="button-secondary place-picker__surprise" onClick={surprise}>
                <PixelDice />
                Surprends-moi
              </button>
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
