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
// colonne. Le lieu ou le thème demandés par une adresse (state.placeId,
// state.themeSlug, transmis par desktop-redirects.jsx) sont lus à chaque
// navigation, pas seulement au premier affichage.
//
// Depuis ELS-104, l'état du choix (ville, thème, indices, cache des radios
// et règle du son) n'est plus ici : il vit dans map/use-map-choice.js,
// appelé une seule fois par MapChoiceProvider (posé dans AtlasShell), pour
// que la vue Mes moments de la colonne choisisse une ville et relance une
// radio avec le même cache et la même règle. Ce composant ne fait plus que
// l'afficher.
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
import { useContext } from 'react'
import { AuthContext } from '../auth/auth-context.js'
import { LoadError } from '../components/LoadError.jsx'
import { PlaceSearch } from '../components/PlaceSearch.jsx'
import { PlacesMap } from '../components/PlacesMap.jsx'
import { ThemeChips } from '../components/ThemeChips.jsx'
import { LOADING_MESSAGE, useLoadingMessage } from '../hooks/use-loading-message.js'
import { useMapChoice } from '../map/use-map-choice.js'
import { useStampedPlaces } from '../map/use-stamped-places.js'

// Reçoit l'état de la lecture de tous les lieux, faite par AtlasShell avec
// useApiData ({ status, error, retry } : pour le message de la carte et
// l'erreur ; la liste elle-même passe par MapChoiceProvider). Renvoie la
// ligne du haut et la carte. Le choix lui-même (ville, thème, indices,
// cache des radios, son) vient de MapChoiceProvider, posé dans AtlasShell
// (useMapChoice, ELS-104).
export function PlacesDesktop({ status, error, retry }) {
  const {
    loadedPlaces,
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
  } = useMapChoice()
  // Un membre est-il connecté ? (la légende ne parle des villes tamponnées
  // qu'à lui). useContext directement : hors de <AuthProvider> (une carte
  // affichée seule, dans un test), personne n'est connecté.
  const isMember = Boolean(useContext(AuthContext)?.user)
  // Les villes déjà tamponnées par le membre connecté (vide sans compte).
  const stamped = useStampedPlaces(loadedPlaces)
  // Pendant la lecture de tous les lieux : « Chargement… », puis le réveil
  // du serveur après 3 s (ELS-119), écrit au milieu de la carte, dans sa
  // région role="status" ; null le reste du temps.
  const placesLoadingMessage = useLoadingMessage(status === 'loading')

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
        message={placesLoadingMessage ?? mapMessage(status, isThemeLoading, loadedPlaces, themeList)}
      />
    </div>
  )
}

// Le texte écrit au milieu de la carte quand elle n'a aucune ville à
// montrer, une fois la liste de tous les lieux arrivée (pendant sa lecture,
// c'est le texte de useLoadingMessage, ELS-119). Reçoit l'état de cette
// liste, si la liste du thème est en cours de lecture, la liste chargée et
// celle du thème (ou null). Renvoie le texte, ou null.
function mapMessage(status, isThemeLoading, loadedPlaces, themeList) {
  if (isThemeLoading) return LOADING_MESSAGE
  // Règle du thème vide (ELS-24) : on le dit, sur la carte.
  if (themeList?.length === 0) return 'Aucune radio de ce thème en ce moment.'
  if (status === 'success' && loadedPlaces.length === 0) return 'Aucune ville n’a de radio en direct pour l’instant.'
  return null
}
