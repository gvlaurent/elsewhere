// Rôle : la page des lieux dans la version ordinateur (ELS-80, ADR-0017),
// affichée par PlacesPage au-delà de 64rem de large. La carte du monde en
// pixels prend le plus de place possible, avec un point par case qui a des
// lieux (environ 200 lieux, ELS-70, ADR-0019) ; sous elle, la barre
// « Lieux en direct » :
//
//   [Lieu ▾ Nigeria — Lagos]  [Radio ▾ Cool FM — Fela Kuti - Zombie]
//   [▶ Écouter]  [🎲 Surprends-moi]  Voir tout le direct de Lagos →
//
// Règle du son (RGAA 4.10, et les navigateurs) : changer d'option dans un
// menu ne lance jamais la radio. Au clavier, les flèches parcourent les
// options une à une : un son à chaque flèche serait pénible. Seuls deux
// clics lancent l'écoute : « Écouter » et « Surprends-moi ». Dans les deux
// cas, player.play() est appelé pendant le clic lui-même, sans rien
// attendre : Safari (Mac et iPhone) bloque un son lancé après une attente.
// C'est pourquoi « Surprends-moi » lit d'avance un tirage de l'API
// (GET /api/places/random), renouvelé après chaque clic : une seule
// demande, quel que soit le nombre de lieux (ELS-70, ADR-0019).
//
// Les radios du lieu choisi viennent de la même route que le tableau du
// direct (GET /api/places/:id/stations) : un titre n'y figure que s'il a été
// lu il y a moins de 5 minutes. Jamais de faux titre.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { getPlaceBoard, getRandomStation } from '../api/places-api.js'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { PixelDice, PixelFlag } from '../components/PixelArt.jsx'
import { PlacesMap } from '../components/PlacesMap.jsx'
import { useApiData } from '../hooks/use-api-data.js'
import { placeEntry } from '../player/entry-list.js'
import { usePlayer } from '../player/player-context.js'
import { deName } from '../text/elision.js'

// Charge le tableau du direct du lieu choisi, ou rien s'il n'y en a pas.
// Reçoit l'identifiant du lieu (nombre) ou null ; renvoie { place,
// stations } ou null. Définie hors du composant : useApiData demande une
// fonction stable.
function loadBoard(placeId) {
  if (placeId === null) return Promise.resolve(null)
  return getPlaceBoard(String(placeId))
}

// Une liste vide, toujours la même : tant que les lieux ne sont pas
// chargés, la carte ne recalcule pas ses points à chaque affichage (un
// nouveau [] serait une nouvelle liste pour React).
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

// Lit d'avance un tirage de « Surprends-moi » auprès de l'API, dès
// l'affichage de la page : ainsi le clic n'a plus rien à attendre avant de
// lancer le son. Ne reçoit rien. Renvoie { status, draw, renew } :
// - status : 'loading' (lecture en cours), 'ready' (draw est le tirage
//   { place, stations, stationId }, ou null si aucune radio n'est en
//   direct) ou 'error' (le tirage n'a pas pu être lu) ;
// - renew() : lit un nouveau tirage, à appeler après chaque clic, pour que
//   le suivant tombe ailleurs.
function useSurpriseDraw() {
  // round : le numéro du tirage demandé ; renew l'augmente, ce qui relance
  // la lecture (il est dans les dépendances de useEffect).
  const [round, setRound] = useState(0)
  const [result, setResult] = useState({ round: -1, status: 'loading', draw: null })

  useEffect(() => {
    // Asynchrone : si un autre tirage est demandé avant la réponse, ou si
    // la page se ferme, celle-ci est ignorée.
    let isCurrent = true
    getRandomStation().then(
      (draw) => isCurrent && setResult({ round, status: 'ready', draw }),
      () => isCurrent && setResult({ round, status: 'error', draw: null }),
    )
    return () => {
      isCurrent = false
    }
  }, [round])

  const renew = useCallback(() => setRound((current) => current + 1), [])
  // La réponse porte sur un tirage précédent : on est en chargement.
  if (result.round !== round) return { status: 'loading', draw: null, renew }
  return { ...result, renew }
}

// Ce qui est écrit à côté du bouton « Surprends-moi » quand il n'est pas
// prêt, par état de la lecture d'avance (lié au bouton par
// aria-describedby). En erreur, le bouton lui-même devient « Réessayer le
// tirage » : pas besoin de recharger la page.
const SURPRISE_WAIT = {
  loading: 'Préparation du tirage…',
  error: 'Le tirage n’a pas pu être préparé.',
}

// Reçoit l'état de la liste des lieux, lue par PlacesPage avec useApiData
// ({ status, places, error, retry }), déjà triée par l'API (par pays, puis
// par nom). Renvoie la page.
export function PlacesDesktop({ status, places, error, retry }) {
  const loadedPlaces = status === 'success' ? places : NO_PLACES
  const [placeId, setPlaceId] = useState(null)
  // La radio choisie dans le menu, ou null : on prend alors la première
  // radio du lieu (voir chosenStation).
  const [stationId, setStationId] = useState(null)
  // Le message de « Surprends-moi » quand il n'a rien pu lancer.
  const [surpriseMessage, setSurpriseMessage] = useState(null)
  // Le lieu d'un tirage qui n'est pas dans la liste chargée (liste lue
  // avant une importation, par exemple), ou null. Il est ajouté au menu
  // « Lieu » pour que le menu montre toujours le lieu qui joue.
  const [drawnPlace, setDrawnPlace] = useState(null)
  const board = useApiData(loadBoard, placeId)
  const surpriseDraw = useSurpriseDraw()
  const player = usePlayer()
  const stationMenuRef = useRef(null)

  // Les lieux du menu : la liste chargée, plus le lieu tiré s'il n'y est pas.
  const menuPlaces = useMemo(
    () =>
      drawnPlace && !loadedPlaces.some((candidate) => candidate.id === drawnPlace.id)
        ? [...loadedPlaces, drawnPlace]
        : loadedPlaces,
    [loadedPlaces, drawnPlace],
  )
  const place = menuPlaces.find((candidate) => candidate.id === placeId) ?? null
  const boardData = board.status === 'success' ? board.data : null
  const stations = boardData?.stations ?? []
  const chosenStation = stations.find((station) => station.id === stationId) ?? stations[0] ?? null
  const isSurpriseReady = surpriseDraw.status === 'ready'
  const isSurpriseError = surpriseDraw.status === 'error'

  // Choisit un lieu (menu « Lieu » ou point de la carte). Reçoit son
  // identifiant, ou null pour « aucun lieu ». La radio revient à la
  // première du lieu. useCallback : la même fonction à chaque affichage
  // (elle ne touche qu'aux setters de useState, qui ne changent jamais).
  const choosePlace = useCallback((id) => {
    setPlaceId(id)
    setStationId(null)
    setSurpriseMessage(null)
  }, [])

  // Un point de la carte a été touché : le lieu est choisi, et le focus
  // passe au menu « Radio », pour enchaîner au clavier. flushSync applique
  // le choix tout de suite : le menu « Radio », désactivé sans lieu, est
  // activé avant de recevoir le focus. L'adresse de la page ne change pas.
  // useCallback : les 200 points de la carte (memo) ne sont pas redessinés
  // à chaque affichage de la page.
  const chooseFromMap = useCallback(
    (id) => {
      flushSync(() => choosePlace(id))
      stationMenuRef.current?.focus()
    },
    [choosePlace],
  )

  // « Écouter » : lance la radio choisie dans le lecteur commun. Le son
  // démarre ici, pendant le clic, et nulle part ailleurs.
  function listen() {
    if (boardData && chosenStation) playFromBoard(player, boardData, chosenStation.id)
  }

  // « Surprends-moi » : joue le tirage lu d'avance (un lieu qui a des
  // radios, puis une de ses radios, tirés par l'API), met les deux menus à
  // jour et lance l'écoute, car ce clic est le geste de l'auditeur. Tout est
  // synchrone : play() part pendant le clic. Puis un nouveau tirage est lu
  // d'avance pour le clic suivant.
  // En erreur, le même bouton relit un tirage, sans lancer aucun son.
  function surprise() {
    if (isSurpriseError) {
      surpriseDraw.renew()
      return
    }
    // aria-disabled n'empêche pas le clic : on l'ignore ici.
    if (!isSurpriseReady) return
    const { draw } = surpriseDraw
    if (!draw) {
      setSurpriseMessage('Aucune radio n’est en direct pour l’instant.')
      return
    }
    // Garde-fou : un lieu tiré absent de la liste chargée rejoint le menu,
    // qui n'a ainsi jamais une valeur sans option.
    if (!loadedPlaces.some((candidate) => candidate.id === draw.place.id)) setDrawnPlace(draw.place)
    choosePlace(draw.place.id)
    setStationId(draw.stationId)
    playFromBoard(player, draw, draw.stationId)
    surpriseDraw.renew()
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
                {/* ELS-85 (ADR-0020) : un <select> ne peut pas montrer
                    d'image, donc le drapeau du lieu choisi est posé juste
                    devant le menu, qui reste en texte. Sans lieu choisi, la
                    petite antenne. Décoratif : le pays est écrit dans le
                    menu. */}
                <div className="place-picker__place">
                  <PixelFlag countryCode={place?.countryCode} size={36} />
                  <select
                    id="place-menu"
                    className="field-input"
                    value={placeId ?? ''}
                    onChange={(event) => choosePlace(event.target.value === '' ? null : Number(event.target.value))}
                  >
                    <option value="">Choisir un lieu</option>
                    {menuPlaces.map((candidate) => (
                      // Le pays d'abord : la liste est triée par pays, et une
                      // lettre tapée au clavier saute au premier pays qui
                      // commence par elle.
                      <option key={candidate.id} value={candidate.id}>
                        {candidate.countryName} — {candidate.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="station-menu">
                  Radio
                </label>
                {/* Désactivé tant qu'aucun lieu n'est choisi. Pendant le
                    chargement, en cas d'erreur ou sans radio, il reste
                    activé (il reçoit le focus après un clic sur un point
                    de la carte) et sa seule option dit l'état. */}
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
                aria-disabled={surpriseDraw.status === 'loading' ? 'true' : undefined}
                aria-describedby={isSurpriseReady ? undefined : 'surprise-wait'}
                onClick={surprise}
              >
                <PixelDice />
                {isSurpriseError ? 'Réessayer le tirage' : 'Surprends-moi'}
              </button>
              {!isSurpriseReady && (
                <span id="surprise-wait" className="place-picker__wait">
                  {SURPRISE_WAIT[surpriseDraw.status]}
                </span>
              )}
              {place && (
                <Link to={`/lieux/${place.id}`} className="place-picker__board-link">
                  Voir tout le direct {deName(place.name)}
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
