// Rôle : la carte des lieux de la version ordinateur (ELS-80, ADR-0017),
// à gauche de la coquille Atlas (AtlasShell.jsx, ELS-97). Depuis ELS-98
// (ADR-0027), c'est la carte Atlas en pointillé (PlacesMap.jsx), qui prend
// toute la hauteur libre : cliquer une ville (ou Entrée sur elle) la choisit,
// lance une de ses radios et montre la vue Écoute de la colonne. Sous elle,
// jusqu'à ELS-99, la barre « Lieux en direct » :
//
//   [Thème ▾ Jazz]  [Lieu ▾ Nigeria — Lagos]  [Radio ▾ Cool FM — Fela Kuti - Zombie]
//                  [▶ Écouter]  [🎲 Surprends-moi]
//
// On y choisit un thème, un lieu et une radio, et on écoute (ELS-86,
// ADR-0021) ; depuis ELS-97, le lecteur est dans la vue Écoute de la
// colonne passeport (ListenView.jsx). Ces trois menus restent jusqu'à
// ELS-99 (recherche et thèmes sur la carte) : ce sont eux qui permettent
// de choisir un lieu et une radio au clavier. /lieux/:id ramène ici avec
// ce lieu choisi (desktop-redirects.jsx, state.placeId).
//
// Depuis ELS-97, ce composant est monté une seule fois, dans la coquille,
// et plus par la route /lieux : il reste affiché sous toutes les vues de
// la colonne. Il ne lit donc plus le lieu ou le thème demandés
// (state.placeId, state.themeSlug) seulement à son premier affichage, mais
// à chaque navigation : une adresse /lieux/:id ou /themes/:slug ouverte
// pendant qu'il est déjà là doit quand même choisir ce lieu ou ce thème.
//
// Le filtre « Thème » (ELS-86) restreint les menus « Lieu » et « Radio »
// et le tirage de « Surprends-moi » (paramètre ?theme= de l'API) ; la
// carte, elle, garde tous ses points. Deux cas limites, tranchés dans
// l'ADR-0021 :
// - un thème choisi alors que le lieu choisi n'a aucune radio de ce thème :
//   le lieu est remis à vide, avec un message annoncé ;
// - un clic sur le point d'un lieu sans radio du thème : le lieu est
//   choisi et le filtre revient à « Tous les thèmes », avec un message
//   annoncé (on a cliqué sur ce lieu pour l'écouter).
//
// Règle du son (RGAA 4.10, et les navigateurs) : changer d'option dans un
// menu ne lance jamais la radio. Au clavier, les flèches parcourent les
// options une à une : un son à chaque flèche serait pénible. Les flèches de
// la carte, de même, ne font que déplacer le focus. Trois gestes lancent
// l'écoute : « Écouter », « Surprends-moi » et le clic (ou Entrée) sur une
// ville de la carte. Dans tous les cas, player.play() est appelé pendant le
// geste lui-même, sans rien attendre : Safari (Mac et iPhone) bloque un son
// lancé après une attente.
//
// Pour la carte, cela demande de lire les radios d'une ville avant le clic
// (map/use-place-boards.js) : dès le survol ou le focus. Si elles ne sont
// pas encore arrivées au moment du clic, la ville est choisie sans son, la
// carte dit « Clique encore pour écouter », et le clic suivant joue. Jamais
// de play() après une attente, même si Chrome le tolérerait (décision du
// coordinateur, ELS-98).
// C'est pourquoi « Surprends-moi » lit d'avance un tirage de l'API
// (GET /api/places/random), renouvelé après chaque clic et à chaque
// changement de thème : une seule demande, quel que soit le nombre de
// lieux (ELS-70, ADR-0019).
//
// Les radios du lieu choisi viennent de la même route que le tableau du
// direct (GET /api/places/:id/stations) : un titre n'y figure que s'il a été
// lu il y a moins de 5 minutes. Jamais de faux titre. Dès le choix d'un
// lieu (ELS-90, ADR-0023), le titre des radios qui donnent leurs titres est
// demandé une fois (useLiveTitles) et s'écrit dans leur option du menu
// « Radio », à leur place : aucun nouvel élément à l'écran.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getPlaces, getRandomStation } from '../api/places-api.js'
import { getThemes } from '../api/themes-api.js'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { PixelDice, PixelFlag } from '../components/PixelArt.jsx'
import { PlacesMap } from '../components/PlacesMap.jsx'
import { useApiData } from '../hooks/use-api-data.js'
import { boardKey, usePlaceBoards } from '../map/use-place-boards.js'
import { useStampedPlaces } from '../map/use-stamped-places.js'
import { placeEntry } from '../player/entry-list.js'
import { useLiveTitles } from '../hooks/use-live-titles.js'
import { isSoundOn, usePlayer } from '../player/player-context.js'

// Charge les lieux qui ont une radio du thème choisi, ou rien sans thème
// (la liste complète vient alors d'AtlasShell). Reçoit le slug ou null ;
// renvoie la liste des lieux, ou null.
function loadThemePlaces(themeSlug) {
  if (themeSlug === null) return Promise.resolve(null)
  return getPlaces(themeSlug)
}

// Une liste vide, toujours la même : tant que les lieux ne sont pas
// chargés, la carte ne recalcule pas ses points à chaque affichage (un
// nouveau [] serait une nouvelle liste pour React).
const NO_PLACES = []

// Lance une radio d'un lieu dans le lecteur commun, avec la liste d'entrée
// du lieu : « Radio suivante » restera dans ce lieu, comme depuis le
// tableau du direct. Partagée par « Écouter » et « Surprends-moi ». À
// appeler pendant le clic. Reçoit le lecteur (usePlayer), le tableau du
// direct du lieu ({ place, stations }), l'identifiant de la radio et le
// slug du thème du filtre (ou null) : il voyage avec la liste d'entrée et
// devient le thème d'un moment gardé (ELS-87). C'est le thème du
// lancement qui compte : changer le filtre ensuite ne change pas la radio
// qui joue. Ne renvoie rien (rien ne se passe si la radio n'est pas dans
// le lieu).
function playFromBoard(player, board, stationId, themeSlug) {
  const entry = placeEntry(board.place, board.stations, themeSlug)
  const playable = entry.stations.find((station) => station.id === stationId)
  if (playable) player.play(playable, entry)
}

// Lit d'avance un tirage de « Surprends-moi » auprès de l'API, dès
// l'affichage de la page : ainsi le clic n'a plus rien à attendre avant de
// lancer le son. Reçoit le slug du thème du filtre, ou null : le tirage
// reste dans ce thème, et il est relu dès que le thème change (ELS-86).
// Renvoie { status, draw, renew } :
// - status : 'loading' (lecture en cours), 'ready' (draw est le tirage
//   { place, stations, stationId }, ou null si aucune radio n'est en
//   direct) ou 'error' (le tirage n'a pas pu être lu) ;
// - renew() : lit un nouveau tirage, à appeler après chaque clic, pour que
//   le suivant tombe ailleurs.
function useSurpriseDraw(themeSlug) {
  // round : le numéro du tirage demandé ; renew l'augmente, ce qui relance
  // la lecture. request réunit le thème et ce numéro : un nouveau thème ou
  // un nouveau numéro relance la lecture (dépendance de useEffect).
  const [round, setRound] = useState(0)
  const request = `${themeSlug ?? ''}#${round}`
  const [result, setResult] = useState({ request: null, status: 'loading', draw: null })

  useEffect(() => {
    // Asynchrone : si un autre tirage est demandé avant la réponse (autre
    // thème, nouveau clic), ou si la page se ferme, celle-ci est ignorée.
    let isCurrent = true
    getRandomStation(themeSlug).then(
      (draw) => isCurrent && setResult({ request, status: 'ready', draw }),
      () => isCurrent && setResult({ request, status: 'error', draw: null }),
    )
    return () => {
      isCurrent = false
    }
  }, [themeSlug, request])

  const renew = useCallback(() => setRound((current) => current + 1), [])
  // La réponse porte sur un tirage précédent : on est en chargement.
  if (result.request !== request) return { status: 'loading', draw: null, renew }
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

// Reçoit l'état de la liste de tous les lieux, lue par AtlasShell avec
// useApiData ({ status, places, error, retry }), déjà triée par l'API (par
// pays, puis par nom). Renvoie la page.
export function PlacesDesktop({ status, places, error, retry }) {
  const loadedPlaces = status === 'success' ? places : NO_PLACES
  const location = useLocation()
  const [themeSlug, setThemeSlug] = useState(null)
  // Le thème d'une adresse /themes/:slug ouverte directement (ELS-87),
  // transmis par desktop-redirects.jsx (state.themeSlug), en attente de la
  // liste des thèmes : il n'est appliqué que s'il y figure.
  const [requestedTheme, setRequestedTheme] = useState(() =>
    typeof location.state?.themeSlug === 'string' ? location.state.themeSlug : null,
  )
  // Le lieu choisi. Au départ, celui d'une adresse /lieux/:id ouverte
  // directement, que desktop-redirects.jsx transmet dans l'état de
  // navigation ; il n'est pris que s'il est dans la liste (voir place).
  const [placeId, setPlaceId] = useState(() =>
    Number.isInteger(location.state?.placeId) ? location.state.placeId : null,
  )
  // La radio choisie dans le menu, ou null : on prend alors la première
  // radio du lieu (voir chosenStation).
  const [stationId, setStationId] = useState(null)
  // Le message annoncé sous la barre (role="status") : « Surprends-moi »
  // qui n'a rien pu lancer, lieu remis à vide, thème remis à « Tous ».
  const [notice, setNotice] = useState(null)
  // Le lieu d'un tirage qui n'est pas dans la liste chargée (liste lue
  // avant une importation, par exemple), ou null. Il est ajouté au menu
  // « Lieu » pour que le menu montre toujours le lieu qui joue.
  const [drawnPlace, setDrawnPlace] = useState(null)
  // La dernière liste filtrée déjà comparée au lieu choisi (voir plus bas).
  const [checkedThemeList, setCheckedThemeList] = useState(null)
  // La dernière navigation déjà lue (location.key change à chaque
  // navigation, même vers la même adresse).
  const [readLocationKey, setReadLocationKey] = useState(location.key)
  // La ville choisie sur la carte dont le son n'a pas pu partir (radios pas
  // encore lues au moment du clic), ou null : la carte dit alors « Clique
  // encore pour écouter ».
  const [hintPlaceId, setHintPlaceId] = useState(null)
  const navigate = useNavigate()
  // Une nouvelle navigation porte un lieu ou un thème demandé (renvoi de
  // /lieux/:id ou /themes/:slug, desktop-redirects.jsx) : on le prend
  // comme au premier affichage. Fait pendant l'affichage, une fois par
  // navigation (le modèle « ajuster l'état quand une donnée change » de
  // React, comme plus bas).
  if (location.key !== readLocationKey) {
    setReadLocationKey(location.key)
    if (Number.isInteger(location.state?.placeId)) {
      setPlaceId(location.state.placeId)
      setStationId(null)
      setNotice(null)
    }
    if (typeof location.state?.themeSlug === 'string') setRequestedTheme(location.state.themeSlug)
  }
  const themes = useApiData(getThemes)
  // Liste des thèmes lue (ou en erreur) : le thème demandé est choisi s'il
  // existe, sinon le filtre reste « Tous les thèmes ». Une seule fois,
  // pendant l'affichage (même modèle que le lieu remis à vide plus bas).
  if (requestedTheme !== null && themes.status !== 'loading') {
    setRequestedTheme(null)
    if (themes.status === 'success' && themes.data.some((theme) => theme.slug === requestedTheme)) {
      setThemeSlug(requestedTheme)
    }
  }
  const themePlaces = useApiData(loadThemePlaces, themeSlug)
  const surpriseDraw = useSurpriseDraw(themeSlug)
  const player = usePlayer()
  // Les radios des villes, lues d'avance par la carte et gardées en mémoire
  // (map/use-place-boards.js) ; le menu « Radio » lit le même cache.
  const { load: loadBoard, prefetch: prefetchBoard, peek: peekBoard } = usePlaceBoards()
  // Les villes déjà tamponnées par le membre connecté (vide sans compte).
  const stamped = useStampedPlaces()

  const themeName = themes.data?.find((theme) => theme.slug === themeSlug)?.name ?? themeSlug
  // Les lieux du thème choisi, une fois lus ; null sans thème, pendant la
  // lecture ou en cas d'erreur : le menu garde alors tous les lieux.
  const themeList = themeSlug !== null && themePlaces.status === 'success' ? themePlaces.data : null

  // Les lieux du menu : ceux du thème (ou tous), plus le lieu tiré s'il
  // n'y est pas.
  const menuPlaces = useMemo(() => {
    const base = themeList ?? loadedPlaces
    return drawnPlace && !base.some((candidate) => candidate.id === drawnPlace.id) ? [...base, drawnPlace] : base
  }, [themeList, loadedPlaces, drawnPlace])
  const place = menuPlaces.find((candidate) => candidate.id === placeId) ?? null
  const board = useApiData(loadBoard, boardKey(place?.id ?? null, themeSlug))
  // La ville attend un second clic, mais ses radios n'ont pas pu être lues :
  // le message d'erreur (LoadError, plus bas) remplace « Clique encore ».
  const shownHintId = hintPlaceId === place?.id && board.status !== 'error' ? hintPlaceId : null
  const boardData = board.status === 'success' ? board.data : null
  const stations = boardData?.stations ?? []
  // Les radios du menu, avec les titres lus depuis le choix du lieu
  // (ELS-90). null tant que le tableau n'est pas lu : la même valeur à
  // chaque affichage, pour ne pas relancer les demandes.
  const shownStations = useLiveTitles(boardData?.stations ?? null) ?? stations
  const chosenStation = stations.find((station) => station.id === stationId) ?? stations[0] ?? null
  const isSurpriseReady = surpriseDraw.status === 'ready'
  const isSurpriseError = surpriseDraw.status === 'error'

  // Le nom d'un lieu connu de la page (toutes listes confondues), pour les
  // messages. Reçoit son identifiant ; renvoie le nom, ou null.
  function placeName(id) {
    return [...loadedPlaces, drawnPlace].find((candidate) => candidate?.id === id)?.name ?? null
  }

  // Thème choisi, liste filtrée arrivée : si le lieu choisi n'a aucune
  // radio de ce thème, il est remis à vide, avec un message annoncé.
  // Fait pendant l'affichage, une seule fois par liste reçue (le modèle
  // « ajuster l'état quand une donnée change » de React) : un effet
  // afficherait d'abord, un instant, un menu sans option pour ce lieu.
  if (themeList !== null && themeList !== checkedThemeList) {
    setCheckedThemeList(themeList)
    const isMissing = placeId !== null && !themeList.some((candidate) => candidate.id === placeId)
    // Seule exception : le lieu d'un tirage absent de la liste chargée,
    // que la page a ajouté elle-même au menu (drawnPlace). Un lieu tiré
    // qui est dans la liste est remis à vide comme les autres, même si sa
    // radio joue encore dans la vue Écoute (ADR-0021).
    if (isMissing && drawnPlace?.id !== placeId) {
      const name = placeName(placeId)
      setPlaceId(null)
      setStationId(null)
      setNotice(name ? `${name} n’a aucune radio du thème ${themeName} : choisissez un autre lieu.` : null)
    }
  }

  // Choisit un lieu (menu « Lieu » ou ville de la carte). Reçoit son
  // identifiant, ou null pour « aucun lieu ». La radio revient à la
  // première du lieu. useCallback : la même fonction à chaque affichage
  // (elle ne touche qu'aux setters de useState, qui ne changent jamais).
  const choosePlace = useCallback((id) => {
    setPlaceId(id)
    setStationId(null)
    setNotice(null)
    setHintPlaceId(null)
  }, [])

  // Choisit un thème dans le menu « Thème ». Reçoit son slug, ou null pour
  // « Tous les thèmes ». La radio revient à la première du lieu ; le lieu
  // est vérifié quand la liste du thème arrive (plus haut).
  function chooseTheme(slug) {
    setThemeSlug(slug)
    setStationId(null)
    setNotice(null)
  }

  // Le thème dans lequel une ville de la carte est écoutée : celui du
  // filtre si la ville a une radio de ce thème (ou tant que la liste du
  // thème n'est pas lue), sinon aucun : la carte garde tous ses points
  // (ELS-86), et cliquer une ville sans radio du thème revient à « Tous les
  // thèmes » (ADR-0021). Reçoit l'identifiant ; renvoie le slug ou null.
  const themeForPlace = useCallback(
    (id) => {
      if (themeSlug === null || themeList === null) return themeSlug
      return themeList.some((candidate) => candidate.id === id) ? themeSlug : null
    },
    [themeSlug, themeList],
  )

  // Survol ou focus d'une ville sur la carte : ses radios sont lues
  // d'avance, pour que le clic puisse lancer le son sans attendre.
  const prefetchFromMap = useCallback(
    (id) => prefetchBoard(boardKey(id, themeForPlace(id))),
    [prefetchBoard, themeForPlace],
  )

  // Clic ou Entrée sur une ville de la carte (ou dans la liste d'un point
  // groupé) : la ville est choisie, une radio de la ville se lance, et la
  // colonne passe à la vue Écoute. Reçoit l'identifiant de la ville.
  // - Radios déjà lues (survol, focus) : la première joue, ici, pendant le
  //   clic, comme « Écouter » (décision du coordinateur).
  // - Pas encore lues : aucun son (jamais de play() après une attente) ; la
  //   carte dit « Clique encore pour écouter », et le clic suivant joue.
  // - Une radio de cette ville joue déjà : rien n'est relancé.
  // Si la ville n'a aucune radio du thème choisi, le filtre revient à
  // « Tous les thèmes », avec un message annoncé (ADR-0021).
  function chooseFromMap(id) {
    const theme = themeForPlace(id)
    const board = peekBoard(boardKey(id, theme))
    const isAlreadyPlaying = player.entry?.kind === 'place' && player.entry.id === id && isSoundOn(player.status)
    choosePlace(id)
    if (themeSlug !== null && theme === null) {
      const name = loadedPlaces.find((candidate) => candidate.id === id)?.name
      setThemeSlug(null)
      setNotice(`${name} n’a aucune radio du thème ${themeName} : le filtre revient à « Tous les thèmes ».`)
    }
    if (isAlreadyPlaying) {
      setStationId(player.station.id)
    } else if (board && board.stations.length > 0) {
      // Le son part ici, pendant le clic, sans rien attendre.
      playFromBoard(player, board, board.stations[0].id, theme)
      setStationId(board.stations[0].id)
    } else if (!board) {
      setHintPlaceId(id)
      prefetchBoard(boardKey(id, theme))
    }
    showListenView()
  }

  // La carte reçoit une fonction stable (useCallback sans dépendance), qui
  // appelle toujours la dernière version de chooseFromMap : ainsi ses 200
  // points (memo) ne sont pas redessinés à chaque titre lu par le lecteur.
  // La référence est mise à jour après chaque affichage (useEffect), jamais
  // pendant. L'appel reste synchrone : play() part bien dans le clic.
  const chooseFromMapRef = useRef(chooseFromMap)
  useEffect(() => {
    chooseFromMapRef.current = chooseFromMap
  })
  const onChooseFromMap = useCallback((id) => chooseFromMapRef.current(id), [])

  // Après un lancement, la colonne passe à la vue Écoute (/lieux) si elle
  // montrait une autre vue : on voit la radio qu'on vient de lancer. Appelé
  // après play(), qui est déjà parti pendant le clic : changer d'adresse ne
  // touche pas au son.
  function showListenView() {
    if (location.pathname !== '/lieux') navigate('/lieux')
  }

  // « Écouter » : lance la radio choisie dans le lecteur commun. Le son
  // démarre ici, pendant le clic, et nulle part ailleurs.
  function listen() {
    if (boardData && chosenStation) {
      playFromBoard(player, boardData, chosenStation.id, themeSlug)
      showListenView()
    }
  }

  // « Surprends-moi » : joue le tirage lu d'avance (un lieu qui a des
  // radios, puis une de ses radios, tirés par l'API dans le thème choisi),
  // met les deux menus à jour et lance l'écoute, car ce clic est le geste de
  // l'auditeur. Tout est synchrone : play() part pendant le clic. Puis un
  // nouveau tirage est lu d'avance pour le clic suivant.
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
      setNotice(
        themeSlug === null
          ? 'Aucune radio n’est en direct pour l’instant.'
          : `Aucune radio du thème ${themeName} n’est en direct pour l’instant.`,
      )
      return
    }
    // Garde-fou : un lieu tiré absent de la liste affichée rejoint le menu,
    // qui n'a ainsi jamais une valeur sans option.
    if (!menuPlaces.some((candidate) => candidate.id === draw.place.id)) setDrawnPlace(draw.place)
    choosePlace(draw.place.id)
    setStationId(draw.stationId)
    playFromBoard(player, draw, draw.stationId, themeSlug)
    showListenView()
    surpriseDraw.renew()
  }

  return (
    <div className="places-desktop">
      {/* Le nom d'Elsewhere, en haut à gauche de la carte, comme sur la
          maquette Atlas. Une marque, pas un titre : le seul <h1> de la page
          est celui de la vue de la colonne passeport, que le lien
          d'évitement met au focus et que le lecteur d'écran annonce. */}
      <p className="places-desktop__brand">Elsewhere</p>
      <PlacesMap
        places={loadedPlaces}
        selectedId={place?.id ?? null}
        stamped={stamped}
        hintPlaceId={shownHintId}
        onChoose={onChooseFromMap}
        onPrefetch={prefetchFromMap}
      />
      <section className="place-picker" aria-labelledby="places-title">
        <h2 id="places-title">Lieux en direct</h2>
        {status === 'loading' && <p role="status">Chargement…</p>}
        {status === 'error' && <LoadError error={error} onRetry={retry} />}
        {status === 'success' && (
          <>
            {loadedPlaces.length === 0 && <p className="note">Aucun lieu n'a de radio en direct pour l'instant.</p>}
            {themeList?.length === 0 && (
              <p className="note">Aucun lieu n’a de radio du thème {themeName} en direct pour l’instant.</p>
            )}
            <div className="place-picker__menus">
              <div className="field">
                <label className="field-label" htmlFor="theme-menu">
                  Thème
                </label>
                <select
                  id="theme-menu"
                  className="field-input"
                  value={themeSlug ?? ''}
                  onChange={(event) => chooseTheme(event.target.value === '' ? null : event.target.value)}
                >
                  <ThemeOptions themes={themes} />
                </select>
              </div>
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
                    value={place?.id ?? ''}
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
                    activé et sa seule option dit l'état. */}
                <select
                  id="station-menu"
                  className="field-input"
                  disabled={place === null}
                  value={chosenStation?.id ?? ''}
                  onChange={(event) => setStationId(Number(event.target.value))}
                >
                  <StationOptions
                    hasPlace={place !== null}
                    hasTheme={themeSlug !== null}
                    board={board}
                    stations={shownStations}
                  />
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
            </div>
            {board.status === 'error' && <LoadError error={board.error} onRetry={board.retry} />}
            {themePlaces.status === 'error' && <LoadError error={themePlaces.error} onRetry={themePlaces.retry} />}
          </>
        )}
        {/* Toujours présent, pour que le lecteur d'écran annonce le message
            dès qu'il s'y écrit. */}
        <p role="status" className="place-picker__message">
          {notice}
        </p>
      </section>
    </div>
  )
}

// Les options du menu « Thème » (ELS-86). Reçoit l'état du chargement des
// thèmes (useApiData sur GET /api/themes). Renvoie « Tous les thèmes »,
// puis un thème par option une fois la liste lue ; si elle n'a pas pu être
// lue, une option désactivée le dit (le filtre reste « Tous les thèmes »).
function ThemeOptions({ themes }) {
  return (
    <>
      <option value="">Tous les thèmes</option>
      {themes.status === 'success' &&
        themes.data.map((theme) => (
          <option key={theme.slug} value={theme.slug}>
            {theme.name}
          </option>
        ))}
      {themes.status === 'error' && (
        <option value="unavailable" disabled>
          Thèmes indisponibles
        </option>
      )}
    </>
  )
}

// Les options du menu « Radio ». Reçoit hasPlace (un lieu est-il choisi ?),
// hasTheme (un thème filtre-t-il les radios ?), l'état du chargement des
// radios (board) et les radios du lieu. Renvoie les options : une par
// radio, ou une seule qui dit l'état.
function StationOptions({ hasPlace, hasTheme, board, stations }) {
  if (!hasPlace) return <option value="">Choisissez d’abord un lieu</option>
  if (board.status === 'loading') return <option value="">Chargement des radios…</option>
  if (board.status === 'error') return <option value="">Radios indisponibles</option>
  if (stations.length === 0) {
    return <option value="">{hasTheme ? 'Aucune radio de ce thème ici' : 'Aucune radio en direct ici'}</option>
  }
  return stations.map((station) => (
    // Le titre en cours n'est écrit que s'il est frais (l'API renvoie null
    // sinon) : sinon, le nom de la radio seul.
    <option key={station.id} value={station.id}>
      {station.title ? `${station.name} — ${station.title}` : station.name}
    </option>
  ))
}
