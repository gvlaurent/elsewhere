// Rôle : le filtre par thème de la carte Atlas de l'ordinateur (les puces
// au-dessus de la carte, ELS-99) : le thème choisi, la liste des thèmes, les
// villes qui ont une radio de ce thème, et le thème demandé par une adresse
// /themes/:slug (ELS-87). Une des petites parties de l'état du choix sur la
// carte, assemblées par useMapChoiceState (map/use-map-choice.js), appelé
// une seule fois par MapChoiceProvider.
import { useState } from 'react'
import { useLocation } from 'react-router'
import { getPlaces } from '../api/places-api.js'
import { getThemes } from '../api/themes-api.js'
import { useApiData } from '../hooks/use-api-data.js'

// Une liste vide, toujours la même : tant que les lieux ne sont pas
// chargés, la carte ne recalcule pas ses points à chaque affichage (un
// nouveau [] serait une nouvelle liste pour React).
export const NO_PLACES = []

// Charge les lieux qui ont une radio du thème choisi, ou rien sans thème
// (la liste complète vient alors d'AtlasShell). Reçoit le slug ou null ;
// renvoie la liste des lieux, ou null.
function loadThemePlaces(themeSlug) {
  if (themeSlug === null) return Promise.resolve(null)
  return getPlaces(themeSlug)
}

// Reçoit tous les lieux (vide tant qu'ils ne sont pas lus). Renvoie :
// - themes, themePlaces : les lectures des thèmes et des lieux du thème
//   (useApiData), pour les puces et les messages d'erreur ;
// - themeSlug, setThemeSlug, themeName : le thème choisi (ou null pour
//   « Tout »), le moyen de le changer, et son nom pour les messages ;
// - themeList : les lieux du thème, une fois lus (null sans thème, pendant
//   la lecture ou en cas d'erreur) ;
// - isThemeLoading : un thème est choisi et sa liste n'est pas arrivée ;
// - visiblePlaces : les villes que le filtre laisse voir ;
// - requestTheme(slug) : un thème demandé par une adresse, choisi dès que
//   la liste des thèmes dit qu'il existe.
export function useThemeFilter(loadedPlaces) {
  const location = useLocation()
  const [themeSlug, setThemeSlug] = useState(null)
  // Le thème d'une adresse /themes/:slug ouverte directement (ELS-87),
  // transmis par desktop-redirects.jsx (state.themeSlug), en attente de la
  // liste des thèmes : il n'est appliqué que s'il y figure.
  const [requestedTheme, setRequestedTheme] = useState(() =>
    typeof location.state?.themeSlug === 'string' ? location.state.themeSlug : null,
  )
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

  // Liste des thèmes lue (ou en erreur) : le thème demandé est choisi s'il
  // existe, sinon le filtre reste « Tout ». Une seule fois, pendant
  // l'affichage (le modèle « ajuster l'état quand une donnée change » de
  // React).
  if (requestedTheme !== null && themes.status !== 'loading') {
    setRequestedTheme(null)
    if (themes.status === 'success' && themes.data.some((theme) => theme.slug === requestedTheme)) {
      setThemeSlug(requestedTheme)
    }
  }

  return {
    themes,
    themePlaces,
    themeSlug,
    setThemeSlug,
    themeName,
    themeList,
    isThemeLoading,
    visiblePlaces,
    requestTheme: setRequestedTheme,
  }
}
