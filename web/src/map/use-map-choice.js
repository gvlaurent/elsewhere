// Rôle : l'état du choix sur la carte Atlas de l'ordinateur (la ville
// choisie, le thème du filtre, les indices et le message de la carte) et
// tout ce qui le change : clic sur la carte, recherche, puces de thèmes
// (ELS-98, ELS-99), et depuis ELS-104 le clic sur une ligne de Mes moments.
//
// Pourquoi ce fichier : jusqu'à ELS-104, cet état vivait dans
// PlacesDesktop.jsx. Or la vue Mes moments, dans la colonne, doit elle
// aussi choisir une ville et relancer une radio pendant le geste, avec le
// même cache des radios et la même règle du son (use-choose-or-play.js).
// Plutôt que de les recopier, ils sont remontés ici, appelés une seule fois
// par MapChoiceProvider.jsx (posé dans AtlasShell, autour de la carte et de
// la colonne), et lus par les deux avec useMapChoice.
//
//   AtlasShell
//   └─ MapChoiceProvider  ← useMapChoiceState (ce fichier), une seule fois
//      ├─ PlacesDesktop   (la carte, la recherche, les thèmes)
//      └─ PassportColumn  → MomentsView (les lignes de Mes moments)
//
// Ce fichier assemble quatre petits hooks, un par responsabilité :
//   use-theme-filter.js    le filtre par thème (puces, adresse /themes/:slug)
//   use-city-boards.js     le cache des radios des villes, lié au thème
//   use-map-hint.js        l'indice de la carte pour la ville choisie
//   use-requested-place.js la ville demandée par une adresse /lieux/:id
// Il garde ce qui les relie : la ville choisie, le message de la carte et
// les gestes. Plusieurs états sont
// « ajustés pendant l'affichage » (le modèle de React pour réagir à une
// donnée qui change) : React ne le permet que pour l'état du composant qui
// s'affiche. Ces hooks sont donc tous appelés ici, dans le même composant
// (MapChoiceProvider), jamais ailleurs.
import { createContext, useCallback, useContext, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useApiData } from '../hooks/use-api-data.js'
import { useChooseOrPlay } from './use-choose-or-play.js'
import { useCityBoards } from './use-city-boards.js'
import { useMapHint } from './use-map-hint.js'
import { useRequestedPlace } from './use-requested-place.js'
import { NO_PLACES, useThemeFilter } from './use-theme-filter.js'

export const MapChoiceContext = createContext(null)

// Lit le choix partagé. Ne reçoit rien ; renvoie ce que renvoie
// useMapChoiceState. Lève une erreur hors de MapChoiceProvider : la carte
// et Mes moments n'existent que dans la coquille Atlas, qui le pose.
export function useMapChoice() {
  const value = useContext(MapChoiceContext)
  if (!value) throw new Error('useMapChoice doit être utilisé dans MapChoiceProvider (PassportProviders).')
  return value
}

// L'état du choix, calculé une seule fois par MapChoiceProvider. Reçoit
// l'état de la liste de tous les lieux, lue par AtlasShell ({ status,
// places }), déjà triée par l'API. Renvoie un objet :
// - loadedPlaces, placesReady : tous les lieux (vide tant qu'ils ne sont
//   pas lus) et « la liste est lue » ;
// - themes, themePlaces, themeSlug, isThemeLoading, themeList,
//   visiblePlaces : le filtre par thème (use-theme-filter.js) ;
// - place, board : la ville choisie (ou null) et la lecture de ses radios ;
// - notice, shownHint : le message sous la ligne du haut, et l'indice de
//   la carte pour la ville choisie (ou null) ;
// - peekBoard, loadBoard, prefetchBoard : le cache des radios, lié au
//   thème du filtre (pour la recherche et la carte) ;
// - chooseFromMap, chooseStation, chooseTheme : les gestes de la carte, de
//   la recherche et des puces ;
// - replayMoment(placeId, stationId), prefetchCity(placeId) : les gestes
//   d'une ligne de Mes moments (ELS-104). replayMoment sert aussi au bouton
//   du passeport fermé (ELS-101) : lancer une radio précise d'une ville,
//   lue dans le cache sans thème, pendant le clic ;
// - choosePlace(placeId), loadCity(placeId), peekCity(placeId) : pour le
//   passeport fermé (ELS-101) : choisir la ville suggérée sur la carte sans
//   son, lire ses radios par le cache commun (une promesse), et les relire
//   dans le cache sans attendre.
export function useMapChoiceState({ status, places }) {
  const loadedPlaces = status === 'success' ? places : NO_PLACES
  const location = useLocation()
  const navigate = useNavigate()
  const filter = useThemeFilter(loadedPlaces)
  const { themeSlug, setThemeSlug, themeName, themeList } = filter
  const boards = useCityBoards(themeSlug)
  const { setMapHint, shownHintFor } = useMapHint()
  const requested = useRequestedPlace()
  // La ville choisie. Au départ, celle d'une adresse /lieux/:id ouverte
  // directement ; elle n'est prise que si elle est dans la liste (voir place).
  const [placeId, setPlaceId] = useState(requested.initialPlaceId)
  // Le message annoncé sous la ligne du haut (role="status") : ville
  // remise à vide, ou filtre revenu à « Tout ».
  const [notice, setNotice] = useState(null)
  // La dernière liste filtrée déjà comparée à la ville choisie (voir plus bas).
  const [checkedThemeList, setCheckedThemeList] = useState(null)
  // La ville d'un moment relancé pendant la lecture de la liste du thème
  // (voir replayMoment), ou null : la liste dira si le filtre doit revenir
  // à « Tout ».
  const [awaitedPlaceId, setAwaitedPlaceId] = useState(null)

  const place = loadedPlaces.find((candidate) => candidate.id === placeId) ?? null
  // Les radios de la ville choisie, du même cache : seulement pour dire
  // si elles n'ont pas pu être lues (LoadError, sous la recherche).
  const board = useApiData(boards.load, boards.keyOf(place?.id ?? null))
  const shownHint = shownHintFor(place, board)

  // Le nom d'une ville connue, pour les messages. Reçoit son identifiant ;
  // renvoie le nom, ou null.
  function placeName(id) {
    return loadedPlaces.find((candidate) => candidate.id === id)?.name ?? null
  }

  // La ville a-t-elle une radio du thème choisi ? Reçoit son identifiant ;
  // renvoie true ou false. À n'appeler qu'une fois la liste du thème lue
  // (themeList non null).
  function inTheme(id) {
    return themeList.some((candidate) => candidate.id === id)
  }

  // Le filtre revient à « Tout », parce qu'une ville hors du thème choisi a
  // été demandée (par une adresse ou par Mes moments), et on le dit. Reçoit
  // l'identifiant de la ville. Pas de message pour une ville inconnue.
  function backToAll(id) {
    const name = placeName(id)
    setThemeSlug(null)
    setNotice(name ? `${name} n’a aucune radio du thème ${themeName} : le filtre revient à « Tout ».` : null)
  }

  // Une nouvelle navigation porte une ville demandée (renvoi de /lieux/:id,
  // use-requested-place.js) : on la prend comme au premier affichage,
  // pendant l'affichage (le modèle « ajuster l'état quand une donnée
  // change » de React, comme plus bas). Une ville demandée qui n'a aucune
  // radio du thème choisi ramène le filtre à « Tout » : on a demandé cette
  // ville.
  const askedId = requested.askedPlaceId
  if (askedId !== null) {
    setPlaceId(askedId)
    setNotice(null)
    setMapHint(null)
    setAwaitedPlaceId(null)
    if (themeList !== null && !inTheme(askedId) && placeName(askedId)) backToAll(askedId)
  }

  // La liste du thème n'a pas pu être lue : la carte montre toutes les
  // villes, la ville d'un moment n'est donc pas cachée. On cesse d'attendre
  // cette liste, pour que le filtre ne revienne pas à « Tout » plus tard,
  // sans geste, quand « Réessayer » la ramènera.
  if (awaitedPlaceId !== null && filter.themePlaces.status === 'error') setAwaitedPlaceId(null)

  // Thème choisi, liste filtrée arrivée : si la ville choisie n'a aucune
  // radio de ce thème, elle n'est plus choisie, avec un message annoncé.
  // Sauf si c'est la ville d'un moment relancé pendant la lecture de cette
  // liste : on a demandé cette ville, donc c'est le filtre qui revient à
  // « Tout ». Fait pendant l'affichage, une seule fois par liste reçue (le
  // modèle « ajuster l'état quand une donnée change » de React) : un effet
  // afficherait d'abord, un instant, une étiquette sur une ville cachée.
  if (themeList !== null && themeList !== checkedThemeList) {
    setCheckedThemeList(themeList)
    if (awaitedPlaceId !== null) setAwaitedPlaceId(null)
    if (placeId !== null && !inTheme(placeId)) {
      if (placeId === awaitedPlaceId) {
        backToAll(placeId)
      } else {
        const name = placeName(placeId)
        setPlaceId(null)
        setMapHint(null)
        setNotice(name ? `${name} n’a aucune radio du thème ${themeName} : choisis une autre ville.` : null)
      }
    }
  }

  // Choisit une ville. Reçoit son identifiant. useCallback : la même
  // fonction à chaque affichage (elle ne touche qu'aux setters de
  // useState, qui ne changent jamais).
  const choosePlace = useCallback(
    (id) => {
      setPlaceId(id)
      setNotice(null)
      setMapHint(null)
      setAwaitedPlaceId(null)
    },
    [setMapHint],
  )

  // Clic sur une puce de thème. Reçoit son slug, ou null pour « Tout ». La
  // ville choisie est vérifiée quand la liste du thème arrive (plus haut),
  // comme une ville choisie sur la carte : un moment en attente ne
  // l'emporte plus sur ce nouveau choix.
  function chooseTheme(slug) {
    setThemeSlug(slug)
    setNotice(null)
    setAwaitedPlaceId(null)
  }

  // Après un lancement depuis la carte ou la recherche, la colonne passe à
  // la vue Écoute (/lieux) si elle montrait une autre vue : on voit la
  // radio qu'on vient de lancer. Appelé après play(), qui est déjà parti
  // pendant le geste : changer d'adresse ne touche pas au son. La colonne ne
  // change de vue que si une radio de la ville joue : sinon, l'indice reste
  // sur la carte (relecture d'ELS-98).
  // Depuis « / » (le passeport fermé, ELS-101), /lieux remplace « / » dans
  // l'historique : le retour du navigateur ne ramène pas à la couverture.
  function showListenView() {
    if (location.pathname !== '/lieux') navigate('/lieux', { replace: location.pathname === '/' })
  }

  // Choisir une ville ou lancer une radio, depuis la carte, la recherche ou
  // Mes moments (map/use-choose-or-play.js) : des fonctions stables, qui
  // renvoient ce que le choix a donné (CHOICE).
  const { chooseFromMap, chooseStation, replayStation } = useChooseOrPlay({
    themeSlug,
    peek: boards.peekBoard,
    prefetch: boards.prefetchBoard,
    peekAll: boards.peekCity,
    prefetchAll: boards.prefetchCity,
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
  // Si la liste du thème est en cours de lecture, on ne sait pas encore :
  // la ville est notée, et la décision se prend quand la liste arrive (plus
  // haut). En cas d'erreur de cette liste, la carte montre déjà toutes les
  // villes : le filtre reste.
  function replayMoment(id, stationId) {
    const choice = replayStation(id, stationId)
    if (filter.isThemeLoading) setAwaitedPlaceId(id)
    else if (themeList !== null && !inTheme(id)) backToAll(id)
    return choice
  }

  return {
    loadedPlaces,
    placesReady: status === 'success',
    themes: filter.themes,
    themePlaces: filter.themePlaces,
    themeSlug,
    isThemeLoading: filter.isThemeLoading,
    themeList,
    visiblePlaces: filter.visiblePlaces,
    place,
    board,
    notice,
    shownHint,
    peekBoard: boards.peekBoard,
    loadBoard: boards.loadBoard,
    prefetchBoard: boards.prefetchBoard,
    chooseFromMap,
    chooseStation,
    chooseTheme,
    replayMoment,
    prefetchCity: boards.prefetchCity,
    choosePlace,
    loadCity: boards.loadCity,
    peekCity: boards.peekCity,
  }
}
