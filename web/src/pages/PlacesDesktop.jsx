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
//   comme un clic sur elle (chooseFromMap) ; choisir une radio la lance.
//   Taper un pays propose ses villes ; Entrée sans suggestion active
//   choisit la première ;
// - les puces de thèmes (ThemeChips.jsx) : la carte et la recherche ne
//   gardent que les villes qui ont une radio du thème (GET
//   /api/places?theme=), et le regroupement des points est recalculé ;
//   tant que cette liste n'est pas arrivée, aucune ville n'est proposée. Le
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
// carte, et le choix d'une ville ou d'une radio dans la recherche. Tous
// passent par map/use-choose-or-play.js, qui appelle player.play() pendant
// le geste lui-même, sans rien attendre : Safari (Mac et iPhone) bloque un
// son lancé après une attente. Les flèches de la carte et de la recherche
// ne font que déplacer le focus ou la suggestion active.
//
// Cela demande de lire les radios d'une ville avant le geste
// (map/use-place-boards.js) : dès le survol ou le focus sur la carte, ou
// pendant la frappe et aux flèches dans la recherche. Si elles ne sont pas
// encore arrivées, la ville est choisie sans son, la carte dit « Choisis-la
// encore pour écouter », et le geste suivant joue. Jamais de play() après
// une attente, même si Chrome le tolérerait (décision du coordinateur,
// ELS-98).
//
// Les radios d'une ville viennent de la même route que le tableau du
// direct (GET /api/places/:id/stations). Jamais de faux titre : les titres
// ne s'affichent que dans la vue Écoute, quand la radio les donne.
import { useCallback, useContext, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getPlaces } from '../api/places-api.js'
import { getThemes } from '../api/themes-api.js'
import { AuthContext } from '../auth/auth-context.js'
import { LoadError } from '../components/LoadError.jsx'
import { PlaceSearch } from '../components/PlaceSearch.jsx'
import { PlacesMap } from '../components/PlacesMap.jsx'
import { ThemeChips } from '../components/ThemeChips.jsx'
import { useApiData } from '../hooks/use-api-data.js'
import { SECOND_CLICK_HINT } from '../map/map-text.js'
import { useChooseOrPlay } from '../map/use-choose-or-play.js'
import { boardKey, usePlaceBoards } from '../map/use-place-boards.js'
import { useStampedPlaces } from '../map/use-stamped-places.js'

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
  // Les radios des villes, lues d'avance par la carte et la recherche, et
  // gardées en mémoire (map/use-place-boards.js) : un seul cache, dont la
  // clé est la ville et le thème du filtre. keyOf est le seul endroit qui
  // calcule cette clé : la carte et la recherche reçoivent des fonctions
  // qui ne prennent que l'identifiant de la ville.
  const boards = usePlaceBoards()
  const keyOf = useCallback((id) => boardKey(id, themeSlug), [themeSlug])
  const peekBoard = useCallback((id) => boards.peek(keyOf(id)), [boards, keyOf])
  const loadBoard = useCallback((id) => boards.load(keyOf(id)), [boards, keyOf])
  const prefetchBoard = useCallback((id) => boards.prefetch(keyOf(id)), [boards, keyOf])
  // Un membre est-il connecté ? (la légende ne parle des villes tamponnées
  // qu'à lui). useContext directement : hors de <AuthProvider> (une carte
  // affichée seule, dans un test), personne n'est connecté.
  const isMember = Boolean(useContext(AuthContext)?.user)
  // Les villes déjà tamponnées par le membre connecté (vide sans compte).
  const stamped = useStampedPlaces(loadedPlaces)

  const place = loadedPlaces.find((candidate) => candidate.id === placeId) ?? null
  // Les radios de la ville choisie, du même cache : seulement pour dire
  // si elles n'ont pas pu être lues (LoadError, plus bas).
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

  // Après un lancement, la colonne passe à la vue Écoute (/lieux) si elle
  // montrait une autre vue : on voit la radio qu'on vient de lancer. Appelé
  // après play(), qui est déjà parti pendant le geste : changer d'adresse
  // ne touche pas au son. La colonne ne change de vue que si une radio de
  // la ville joue : sinon, l'indice reste sur la carte (relecture d'ELS-98).
  function showListenView() {
    if (location.pathname !== '/lieux') navigate('/lieux')
  }

  // Choisir une ville ou lancer une radio, depuis la carte ou la recherche
  // (map/use-choose-or-play.js) : deux fonctions stables, qui renvoient ce
  // que le choix a donné (la recherche garde la ville si elle attend un
  // second geste).
  const { chooseFromMap, chooseStation } = useChooseOrPlay({
    themeSlug,
    peek: peekBoard,
    prefetch: prefetchBoard,
    onChoose: choosePlace,
    onHint: (id, text) => setMapHint({ placeId: id, text }),
    onPlayed: showListenView,
  })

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
          peekBoard={peekBoard}
          loadBoard={loadBoard}
          onChoosePlace={chooseFromMap}
          onChooseStation={chooseStation}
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
        onChoose={chooseFromMap}
        onPrefetch={prefetchBoard}
        message={mapMessage(status, isThemeLoading, loadedPlaces, themeList)}
      />
    </div>
  )
}

// Le texte écrit au milieu de la carte quand elle n'a aucune ville à
// montrer. Reçoit l'état de la liste des lieux, si la liste du thème est en
// cours de lecture, la liste chargée et celle du thème (ou null). Renvoie
// le texte, ou null.
function mapMessage(status, isThemeLoading, loadedPlaces, themeList) {
  if (status === 'loading' || isThemeLoading) return 'Chargement…'
  // Règle du thème vide (ELS-24) : on le dit, sur la carte.
  if (themeList?.length === 0) return 'Aucune radio de ce thème en ce moment.'
  if (status === 'success' && loadedPlaces.length === 0) return 'Aucune ville n’a de radio en direct pour l’instant.'
  return null
}
