// Rôle : la carte des lieux de la version ordinateur (ELS-80, ADR-0017),
// à gauche de la coquille Atlas (AtlasShell.jsx, ELS-97). Depuis ELS-98
// (ADR-0027), c'est la carte Atlas en pointillé (PlacesMap.jsx), qui prend
// toute la hauteur libre : cliquer une ville (ou Entrée sur elle) la choisit,
// lance une de ses radios et montre la vue Écoute de la colonne. Depuis
// ELS-99, une ligne au-dessus d'elle remplace les trois menus « Thème »,
// « Lieu », « Radio » (ELS-86) et « Surprends-moi » (qu'« Ailleurs », dans
// la vue Écoute, remplace depuis ELS-100) :
//
//   Elsewhere  [🔍 Aller à une ville ou une radio]  (■ Tout) (Jazz) (Fado)…
//   ┌──────────────────── la carte ────────────────────┐
//
// - la recherche (PlaceSearch.jsx) : choisir une ville fait exactement
//   comme un clic sur elle (chooseFromMap) ; choisir une radio la lance ;
// - les puces de thèmes (ThemeChips.jsx) : la carte et la recherche ne
//   gardent que les villes qui ont une radio du thème (GET
//   /api/places?theme=), et le regroupement des points est recalculé. Le
//   thème reste actif quand on change de ville, et part avec la radio
//   lancée : c'est le thème d'un moment gardé (ELS-87).
//
// Ce composant est monté une seule fois, dans la coquille (ELS-97), et pas
// par la route /lieux : il reste affiché sous toutes les vues de la
// colonne. Il lit donc le lieu ou le thème demandés par une adresse
// (state.placeId, state.themeSlug, transmis par desktop-redirects.jsx) à
// chaque navigation, pas seulement à son premier affichage.
//
// Règle du son (RGAA 4.10, et les navigateurs) : rien ne joue sans un geste.
// Trois gestes lancent l'écoute : le clic (ou Entrée) sur une ville de la
// carte, et le choix d'une ville ou d'une radio dans la recherche. Dans
// tous les cas, player.play() est appelé pendant le geste lui-même, sans
// rien attendre : Safari (Mac et iPhone) bloque un son lancé après une
// attente. Les flèches de la carte et de la recherche ne font que déplacer
// le focus ou la suggestion active.
//
// Cela demande de lire les radios d'une ville avant le geste
// (map/use-place-boards.js) : dès le survol ou le focus sur la carte, ou
// pendant la frappe dans la recherche. Si elles ne sont pas encore
// arrivées, la ville est choisie sans son, la carte dit « Clique encore
// pour écouter », et le geste suivant joue. Jamais de play() après une
// attente, même si Chrome le tolérerait (décision du coordinateur, ELS-98).
//
// Les radios d'une ville viennent de la même route que le tableau du
// direct (GET /api/places/:id/stations). Jamais de faux titre : les titres
// ne s'affichent que dans la vue Écoute, quand la radio les donne.
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getPlaces } from '../api/places-api.js'
import { getThemes } from '../api/themes-api.js'
import { AuthContext } from '../auth/auth-context.js'
import { LoadError } from '../components/LoadError.jsx'
import { PlaceSearch } from '../components/PlaceSearch.jsx'
import { PlacesMap } from '../components/PlacesMap.jsx'
import { ThemeChips } from '../components/ThemeChips.jsx'
import { useApiData } from '../hooks/use-api-data.js'
import { NO_RADIO_HINT, SECOND_CLICK_HINT } from '../map/map-text.js'
import { boardKey, usePlaceBoards } from '../map/use-place-boards.js'
import { useStampedPlaces } from '../map/use-stamped-places.js'
import { placeEntry } from '../player/entry-list.js'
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
// tableau du direct. Partagée par la carte et la recherche. À appeler
// pendant le geste (clic ou Entrée). Reçoit le lecteur (usePlayer), le
// tableau du direct du lieu ({ place, stations }), l'identifiant de la
// radio et le slug du thème du filtre (ou null) : il voyage avec la liste
// d'entrée et devient le thème d'un moment gardé (ELS-87). C'est le thème
// du lancement qui compte : changer le filtre ensuite ne change pas la
// radio qui joue. Ne renvoie rien (rien ne se passe si la radio n'est pas
// dans le lieu).
function playFromBoard(player, board, stationId, themeSlug) {
  const entry = placeEntry(board.place, board.stations, themeSlug)
  const playable = entry.stations.find((station) => station.id === stationId)
  if (playable) player.play(playable, entry)
}

// Reçoit l'état de la liste de tous les lieux, lue par AtlasShell avec
// useApiData ({ status, places, error, retry }), déjà triée par l'API (par
// pays, puis par nom). Renvoie la ligne du haut et la carte.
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
  // La ville choisie. Au départ, celle d'une adresse /lieux/:id ouverte
  // directement, que desktop-redirects.jsx transmet dans l'état de
  // navigation ; elle n'est prise que si elle est dans la liste (voir place).
  const [placeId, setPlaceId] = useState(() =>
    Number.isInteger(location.state?.placeId) ? location.state.placeId : null,
  )
  // Le message annoncé sous la ligne du haut (role="status") : ville
  // remise à vide, ou filtre revenu à « Tout ».
  const [notice, setNotice] = useState(null)
  // La dernière liste filtrée déjà comparée à la ville choisie (voir plus bas).
  const [checkedThemeList, setCheckedThemeList] = useState(null)
  // La dernière navigation déjà lue (location.key change à chaque
  // navigation, même vers la même adresse).
  const [readLocationKey, setReadLocationKey] = useState(location.key)
  // L'indice de la carte pour la ville choisie dont le son n'a pas pu
  // partir, ou null : { placeId, text }, où text est SECOND_CLICK_HINT
  // (radios pas encore lues au moment du geste) ou NO_RADIO_HINT (aucune
  // radio en direct dans cette ville).
  const [mapHint, setMapHint] = useState(null)
  const navigate = useNavigate()
  const themes = useApiData(getThemes)
  const themePlaces = useApiData(loadThemePlaces, themeSlug)
  const themeName = themes.data?.find((theme) => theme.slug === themeSlug)?.name ?? themeSlug
  // Les lieux du thème choisi, une fois lus ; null sans thème, pendant la
  // lecture ou en cas d'erreur : la carte garde alors tous les lieux.
  const themeList = themeSlug !== null && themePlaces.status === 'success' ? themePlaces.data : null
  // Les villes visibles : celles du thème, ou toutes. La carte les regroupe
  // à nouveau (clusterPlaces) et la recherche ne propose qu'elles.
  const visiblePlaces = themeList ?? loadedPlaces

  // Le nom d'une ville connue, pour les messages. Reçoit son identifiant ;
  // renvoie le nom, ou null.
  function placeName(id) {
    return loadedPlaces.find((candidate) => candidate.id === id)?.name ?? null
  }

  // Une nouvelle navigation porte une ville ou un thème demandé (renvoi de
  // /lieux/:id ou /themes/:slug, desktop-redirects.jsx) : on le prend
  // comme au premier affichage. Fait pendant l'affichage, une fois par
  // navigation (le modèle « ajuster l'état quand une donnée change » de
  // React, comme plus bas). Une ville demandée qui n'a aucune radio du
  // thème choisi ramène le filtre à « Tout » : on a demandé cette ville.
  if (location.key !== readLocationKey) {
    setReadLocationKey(location.key)
    const askedId = location.state?.placeId
    if (Number.isInteger(askedId)) {
      setPlaceId(askedId)
      setNotice(null)
      setMapHint(null)
      if (themeList !== null && !themeList.some((candidate) => candidate.id === askedId) && placeName(askedId)) {
        setThemeSlug(null)
        setNotice(`${placeName(askedId)} n’a aucune radio du thème ${themeName} : le filtre revient à « Tout ».`)
      }
    }
    if (typeof location.state?.themeSlug === 'string') setRequestedTheme(location.state.themeSlug)
  }
  // Liste des thèmes lue (ou en erreur) : le thème demandé est choisi s'il
  // existe, sinon le filtre reste « Tout ». Une seule fois, pendant
  // l'affichage (même modèle que la ville remise à vide plus bas).
  if (requestedTheme !== null && themes.status !== 'loading') {
    setRequestedTheme(null)
    if (themes.status === 'success' && themes.data.some((theme) => theme.slug === requestedTheme)) {
      setThemeSlug(requestedTheme)
    }
  }
  const player = usePlayer()
  // Les radios des villes, lues d'avance par la carte et la recherche, et
  // gardées en mémoire (map/use-place-boards.js) : un seul cache.
  const { load: loadBoard, prefetch: prefetchBoard, peek: peekBoard } = usePlaceBoards()
  // Un membre est-il connecté ? (la légende ne parle des villes tamponnées
  // qu'à lui). useContext directement : hors de <AuthProvider> (une carte
  // affichée seule, dans un test), personne n'est connecté.
  const isMember = Boolean(useContext(AuthContext)?.user)
  // Les villes déjà tamponnées par le membre connecté (vide sans compte).
  const stamped = useStampedPlaces(loadedPlaces)

  const place = loadedPlaces.find((candidate) => candidate.id === placeId) ?? null
  // Les radios de la ville choisie, du même cache : seulement pour dire
  // si elles n'ont pas pu être lues (LoadError, plus bas).
  const board = useApiData(loadBoard, boardKey(place?.id ?? null, themeSlug))
  // L'indice ne vaut que pour la ville choisie. Si la ville attend un second
  // clic mais que ses radios n'ont pas pu être lues, le message d'erreur
  // remplace « Clique encore ».
  const isHintShown =
    mapHint !== null && mapHint.placeId === place?.id && !(mapHint.text === SECOND_CLICK_HINT && board.status === 'error')
  const shownHint = isHintShown ? mapHint : null

  // Thème choisi, liste filtrée arrivée : si la ville choisie n'a aucune
  // radio de ce thème, elle n'est plus choisie, avec un message annoncé.
  // Fait pendant l'affichage, une seule fois par liste reçue (le modèle
  // « ajuster l'état quand une donnée change » de React) : un effet
  // afficherait d'abord, un instant, une étiquette sur une ville cachée.
  if (themeList !== null && themeList !== checkedThemeList) {
    setCheckedThemeList(themeList)
    if (placeId !== null && !themeList.some((candidate) => candidate.id === placeId)) {
      const name = placeName(placeId)
      setPlaceId(null)
      setMapHint(null)
      setNotice(name ? `${name} n’a aucune radio du thème ${themeName} : choisis une autre ville.` : null)
    }
  }

  // Choisit une ville. Reçoit son identifiant. useCallback : la même
  // fonction à chaque affichage (elle ne touche qu'aux setters de
  // useState, qui ne changent jamais).
  const choosePlace = useCallback((id) => {
    setPlaceId(id)
    setNotice(null)
    setMapHint(null)
  }, [])

  // Clic sur une puce de thème. Reçoit son slug, ou null pour « Tout ». La
  // ville choisie est vérifiée quand la liste du thème arrive (plus haut).
  function chooseTheme(slug) {
    setThemeSlug(slug)
    setNotice(null)
  }

  // Survol ou focus d'une ville sur la carte : ses radios sont lues
  // d'avance, pour que le clic puisse lancer le son sans attendre.
  const prefetchFromMap = useCallback((id) => prefetchBoard(boardKey(id, themeSlug)), [prefetchBoard, themeSlug])

  // Après un lancement, la colonne passe à la vue Écoute (/lieux) si elle
  // montrait une autre vue : on voit la radio qu'on vient de lancer. Appelé
  // après play(), qui est déjà parti pendant le geste : changer d'adresse
  // ne touche pas au son.
  function showListenView() {
    if (location.pathname !== '/lieux') navigate('/lieux')
  }

  // Clic ou Entrée sur une ville de la carte (ou dans la liste d'un point
  // groupé), ou choix d'une ville dans la recherche : la ville est choisie
  // et, si possible, une de ses radios se lance, dans le thème du filtre.
  // Reçoit l'identifiant de la ville.
  // - Radios déjà lues (survol, focus, frappe) : la première joue, ici,
  //   pendant le geste, et la colonne passe à la vue Écoute.
  // - Pas encore lues : aucun son (jamais de play() après une attente) ; la
  //   carte dit « Clique encore pour écouter », et le geste suivant joue.
  // - Lues, mais aucune radio en direct : la carte le dit.
  // - Une radio de cette ville joue déjà : rien n'est relancé ; la colonne
  //   montre la vue Écoute.
  // La colonne ne change de vue que si une radio de la ville joue : sinon,
  // elle continue de montrer ce qui joue (ou rien), et l'indice reste sur
  // la carte (relecture d'ELS-98).
  function chooseFromMap(id) {
    const key = boardKey(id, themeSlug)
    const cityBoard = peekBoard(key)
    const isAlreadyPlaying = player.entry?.kind === 'place' && player.entry.id === id && isSoundOn(player.status)
    choosePlace(id)
    if (isAlreadyPlaying) {
      showListenView()
    } else if (cityBoard && cityBoard.stations.length > 0) {
      // Le son part ici, pendant le geste, sans rien attendre.
      playFromBoard(player, cityBoard, cityBoard.stations[0].id, themeSlug)
      showListenView()
    } else if (cityBoard) {
      setMapHint({ placeId: id, text: NO_RADIO_HINT })
    } else {
      setMapHint({ placeId: id, text: SECOND_CLICK_HINT })
      prefetchBoard(key)
    }
  }

  // Choix d'une radio dans la recherche (ELS-99) : sa ville est choisie sur
  // la carte, et la radio joue, ici, pendant le geste. Ses radios sont déjà
  // dans le cache (c'est de là que vient la suggestion) : aucun appel
  // réseau avant play(). Reçoit l'identifiant de la ville et celui de la
  // radio. Si le cache a expiré entre-temps (5 minutes), on retombe sur le
  // chemin d'une ville (chooseFromMap) : jamais de son après une attente.
  function chooseStation(id, stationId) {
    const cityBoard = peekBoard(boardKey(id, themeSlug))
    if (!cityBoard?.stations.some((station) => station.id === stationId)) {
      chooseFromMap(id)
      return
    }
    const isAlreadyPlaying = player.station?.id === stationId && isSoundOn(player.status)
    choosePlace(id)
    if (!isAlreadyPlaying) playFromBoard(player, cityBoard, stationId, themeSlug)
    showListenView()
  }

  // La carte et la recherche reçoivent des fonctions stables (useCallback
  // sans dépendance), qui appellent toujours la dernière version de
  // chooseFromMap et chooseStation : ainsi les 200 points de la carte
  // (memo) ne sont pas redessinés à chaque titre lu par le lecteur. La
  // référence est mise à jour après chaque affichage (useEffect), jamais
  // pendant. L'appel reste synchrone : play() part bien dans le geste.
  const choicesRef = useRef({ chooseFromMap, chooseStation })
  useEffect(() => {
    choicesRef.current = { chooseFromMap, chooseStation }
  })
  const onChooseFromMap = useCallback((id) => choicesRef.current.chooseFromMap(id), [])
  const onChooseStation = useCallback((id, stationId) => choicesRef.current.chooseStation(id, stationId), [])

  return (
    <div className="places-desktop">
      <div className="places-desktop__bar">
        {/* Le nom d'Elsewhere, en haut à gauche de la carte, comme sur la
            maquette Atlas. Une marque, pas un titre : le seul <h1> de la
            page est celui de la vue de la colonne passeport, que le lien
            d'évitement met au focus et que le lecteur d'écran annonce. */}
        <p className="places-desktop__brand">Elsewhere</p>
        <PlaceSearch
          places={visiblePlaces}
          themeSlug={themeSlug}
          peekBoard={peekBoard}
          loadBoard={loadBoard}
          onChoosePlace={onChooseFromMap}
          onChooseStation={onChooseStation}
        />
        <ThemeChips themes={themes} selected={themeSlug} onChoose={chooseTheme} />
      </div>
      {/* Toujours présent, pour que le lecteur d'écran annonce le message
          dès qu'il s'y écrit. */}
      <p role="status" className="places-desktop__notice">
        {notice}
      </p>
      {status === 'error' && <LoadError error={error} onRetry={retry} />}
      {themePlaces.status === 'error' && <LoadError error={themePlaces.error} onRetry={themePlaces.retry} />}
      {board.status === 'error' && <LoadError error={board.error} onRetry={board.retry} />}
      <PlacesMap
        places={visiblePlaces}
        selectedId={place?.id ?? null}
        stamped={stamped}
        hint={shownHint}
        isMember={isMember}
        onChoose={onChooseFromMap}
        onPrefetch={prefetchFromMap}
        message={mapMessage(status, loadedPlaces, themeList)}
      />
    </div>
  )
}

// Le texte écrit au milieu de la carte quand elle n'a aucune ville à
// montrer. Reçoit l'état de la liste des lieux, la liste chargée et celle
// du thème (ou null). Renvoie le texte, ou null.
function mapMessage(status, loadedPlaces, themeList) {
  if (status === 'loading') return 'Chargement…'
  // Règle du thème vide (ELS-24) : on le dit, sur la carte.
  if (themeList?.length === 0) return 'Aucune radio de ce thème en ce moment.'
  if (status === 'success' && loadedPlaces.length === 0) return 'Aucune ville n’a de radio en direct pour l’instant.'
  return null
}
