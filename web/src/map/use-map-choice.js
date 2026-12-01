// Rôle : l'état du choix sur la carte Atlas de l'ordinateur (la ville
// choisie, le thème du filtre, les indices et le message de la carte) et
// tout ce qui le change : clic sur la carte, recherche, puces de thèmes
// (ELS-98, ELS-99), et depuis ELS-104 le clic sur une ligne de Mes moments.
//
// Pourquoi ce fichier : jusqu'à ELS-104, cet état vivait dans
// PlacesDesktop.jsx. Or la vue Mes moments, dans la colonne, doit elle
// aussi choisir une ville et relancer une radio pendant le geste, avec le
// même cache des radios (use-place-boards.js) et la même règle du son
// (use-choose-or-play.js). Plutôt que de les recopier, ils sont remontés
// ici, appelés une seule fois par MapChoiceProvider.jsx (posé dans
// AtlasShell, autour de la carte et de la colonne), et lus par les deux
// avec useMapChoice.
//
//   AtlasShell
//   └─ MapChoiceProvider  ← useMapChoiceState (ce fichier), une seule fois
//      ├─ PlacesDesktop   (la carte, la recherche, les thèmes)
//      └─ PassportColumn  → MomentsView (les lignes de Mes moments)
//
// Le code est celui de PlacesDesktop.jsx, déplacé sans changer sa logique.
// Plusieurs états sont « ajustés pendant l'affichage » (le modèle de React
// pour réagir à une donnée qui change) : React ne le permet que pour l'état
// du composant qui s'affiche. C'est pourquoi tout l'état du choix a été
// déplacé ensemble, et pas seulement le cache.
import { createContext, useCallback, useContext, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getPlaces } from '../api/places-api.js'
import { getThemes } from '../api/themes-api.js'
import { useApiData } from '../hooks/use-api-data.js'
import { SECOND_CLICK_HINT } from './map-text.js'
import { useChooseOrPlay } from './use-choose-or-play.js'
import { boardKey, usePlaceBoards } from './use-place-boards.js'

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

export const MapChoiceContext = createContext(null)

// Lit le choix partagé. Ne reçoit rien ; renvoie ce que renvoie
// useMapChoiceState. Lève une erreur hors de MapChoiceProvider : la carte
// et Mes moments n'existent que dans la coquille Atlas, qui le pose.
export function useMapChoice() {
  const value = useContext(MapChoiceContext)
  if (!value) throw new Error('useMapChoice doit être utilisé dans MapChoiceProvider (AtlasShell).')
  return value
}

// L'état du choix, calculé une seule fois par MapChoiceProvider. Reçoit
// l'état de la liste de tous les lieux, lue par AtlasShell ({ status,
// places }), déjà triée par l'API. Renvoie un objet :
// - loadedPlaces, placesReady : tous les lieux (vide tant qu'ils ne sont
//   pas lus) et « la liste est lue » ;
// - themes, themePlaces : les lectures des thèmes et des lieux du thème
//   (useApiData), pour les puces et les messages d'erreur ;
// - themeSlug, isThemeLoading, visiblePlaces : le filtre et les villes
//   qu'il laisse voir ;
// - place, board : la ville choisie (ou null) et la lecture de ses radios ;
// - notice, shownHint : le message sous la ligne du haut, et l'indice de
//   la carte pour la ville choisie (ou null) ;
// - peekBoard, loadBoard, prefetchBoard : le cache des radios, lié au
//   thème du filtre (pour la recherche et la carte) ;
// - chooseFromMap, chooseStation, chooseTheme : les gestes de la carte, de
//   la recherche et des puces ;
// - replayMoment(placeId, stationId), prefetchCity(placeId) : les gestes
//   d'une ligne de Mes moments (ELS-104).
export function useMapChoiceState({ status, places }) {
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
  // Les lieux du thème choisi, une fois lus ; null sans thème ou en cas
  // d'erreur : la carte garde alors tous les lieux (et LoadError le dit).
  const themeList = themeSlug !== null && themePlaces.status === 'success' ? themePlaces.data : null
  // Thème choisi, liste pas encore arrivée : aucune ville n'est proposée,
  // sinon une ville hors du thème pourrait être choisie, puis retirée.
  const isThemeLoading = themeSlug !== null && themePlaces.status === 'loading'
  // Les villes visibles : celles du thème, ou toutes. La carte les regroupe
  // à nouveau (clusterPlaces) et la recherche ne propose qu'elles.
  const visiblePlaces = isThemeLoading ? NO_PLACES : (themeList ?? loadedPlaces)

  // Le nom d'une ville connue, pour les messages. Reçoit son identifiant ;
  // renvoie le nom, ou null.
  function placeName(id) {
    return loadedPlaces.find((candidate) => candidate.id === id)?.name ?? null
  }

  // Le message d'une ville demandée hors du thème choisi : le filtre revient
  // à « Tout ». Reçoit l'identifiant de la ville ; renvoie le texte, ou
  // null pour une ville inconnue.
  function backToAllNotice(id) {
    const name = placeName(id)
    return name ? `${name} n’a aucune radio du thème ${themeName} : le filtre revient à « Tout ».` : null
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
        setNotice(backToAllNotice(askedId))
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
  // Les radios des villes, lues d'avance par la carte, la recherche et Mes
  // moments, et gardées en mémoire (map/use-place-boards.js) : un seul
  // cache, dont la clé est la ville et le thème du filtre. keyOf est le
  // seul endroit qui calcule cette clé : la carte et la recherche reçoivent
  // des fonctions qui ne prennent que l'identifiant de la ville.
  const boards = usePlaceBoards()
  const keyOf = useCallback((id) => boardKey(id, themeSlug), [themeSlug])
  const peekBoard = useCallback((id) => boards.peek(keyOf(id)), [boards, keyOf])
  const loadBoard = useCallback((id) => boards.load(keyOf(id)), [boards, keyOf])
  const prefetchBoard = useCallback((id) => boards.prefetch(keyOf(id)), [boards, keyOf])
  // Le même cache sans thème : toutes les radios d'une ville, pour la radio
  // d'un moment (ELS-104), qui n'est pas forcément du thème du filtre.
  const peekCity = useCallback((id) => boards.peek(boardKey(id, null)), [boards])
  const prefetchCity = useCallback((id) => boards.prefetch(boardKey(id, null)), [boards])

  const place = loadedPlaces.find((candidate) => candidate.id === placeId) ?? null
  // Les radios de la ville choisie, du même cache : seulement pour dire
  // si elles n'ont pas pu être lues (LoadError, sous la recherche).
  const board = useApiData(boards.load, keyOf(place?.id ?? null))
  // L'indice ne vaut que pour la ville choisie. Si la ville attend un second
  // geste mais que ses radios n'ont pas pu être lues, le message d'erreur
  // remplace « Choisis-la encore ».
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

  // Après un lancement depuis la carte ou la recherche, la colonne passe à
  // la vue Écoute (/lieux) si elle montrait une autre vue : on voit la
  // radio qu'on vient de lancer. Appelé après play(), qui est déjà parti
  // pendant le geste : changer d'adresse ne touche pas au son. La colonne ne
  // change de vue que si une radio de la ville joue : sinon, l'indice reste
  // sur la carte (relecture d'ELS-98).
  function showListenView() {
    if (location.pathname !== '/lieux') navigate('/lieux')
  }

  // Choisir une ville ou lancer une radio, depuis la carte, la recherche ou
  // Mes moments (map/use-choose-or-play.js) : des fonctions stables, qui
  // renvoient ce que le choix a donné (CHOICE).
  const { chooseFromMap, chooseStation, replayStation } = useChooseOrPlay({
    themeSlug,
    peek: peekBoard,
    prefetch: prefetchBoard,
    peekAll: peekCity,
    prefetchAll: prefetchCity,
    onChoose: choosePlace,
    onHint: (id, text) => setMapHint({ placeId: id, text }),
    onPlayed: showListenView,
  })

  // Clic sur une ligne de Mes moments (ELS-104). Reçoit l'identifiant de la
  // ville du moment et celui de sa radio ; renvoie CHOICE. La radio est
  // relancée d'abord, pendant le geste (replayStation, sans rien attendre).
  // Ensuite seulement, si un thème est choisi et que la ville n'en fait
  // pas partie, le filtre revient à « Tout », comme pour une ville demandée
  // par une adresse : sinon la ville choisie serait cachée sur la carte.
  function replayMoment(id, stationId) {
    const choice = replayStation(id, stationId)
    if (themeSlug !== null && !(themeList ?? NO_PLACES).some((candidate) => candidate.id === id)) {
      setThemeSlug(null)
      setNotice(backToAllNotice(id))
    }
    return choice
  }

  return {
    loadedPlaces,
    placesReady: status === 'success',
    themes,
    themePlaces,
    themeSlug,
    isThemeLoading,
    themeList,
    visiblePlaces,
    place,
    board,
    notice,
    shownHint,
    peekBoard,
    loadBoard,
    prefetchBoard,
    chooseFromMap,
    chooseStation,
    chooseTheme,
    replayMoment,
    prefetchCity,
  }
}
