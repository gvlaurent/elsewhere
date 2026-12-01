// Rôle : lire d'avance les radios d'une ville de la carte (ELS-98), pour
// que le son parte pendant le clic.
//
// Pourquoi : la liste des lieux (GET /api/places) ne donne pas leurs radios.
// Pour jouer une ville, il faut son tableau du direct
// (GET /api/places/:id/stations). Or Safari (Mac et iPhone) refuse un son
// lancé après une attente : player.play() doit partir dans le clic même,
// jamais après un await (ADR-0011). La carte demande donc le tableau dès que
// la souris survole une ville, ou que le clavier s'y arrête : au clic ou à
// Entrée, il est presque toujours déjà là. S'il ne l'est pas encore, la
// ville est choisie sans son, et c'est le clic suivant qui joue
// (PlacesDesktop.jsx).
//
// Les tableaux lus sont gardés en mémoire (une demande par ville et par
// thème), 5 minutes au plus : la liste des radios d'une ville peut changer.
// Le même cache sert la recherche au-dessus de la carte (ELS-99) : ses
// radios suggérées viennent des villes déjà lues, et une ville choisie
// n'est pas redemandée.
import { useCallback, useMemo, useRef } from 'react'
import { getPlaceBoard } from '../api/places-api.js'

// Durée de vie d'un tableau gardé en mémoire.
const BOARD_TTL_MS = 5 * 60_000

// La clé d'un tableau : la ville et le thème du filtre, réunis en un texte
// (useApiData compare ses clés comme du texte). Reçoit l'identifiant de la
// ville (ou null) et le slug du thème (ou null) ; renvoie le texte, ou null
// sans ville.
export function boardKey(placeId, themeSlug) {
  return placeId === null ? null : JSON.stringify([placeId, themeSlug])
}

// Ne reçoit rien. Renvoie { load, prefetch, peek }, le même objet à chaque
// affichage, avec trois fonctions stables, qui reçoivent une clé de
// boardKey :
// - load(key) : une promesse du tableau { place, stations } (null pour une
//   clé null), lu une seule fois tant qu'il est frais ; à donner à
//   useApiData ;
// - prefetch(key) : lance la lecture sans rien attendre (survol, focus) ;
// - peek(key) : le tableau s'il est déjà là et frais, sinon null. C'est
//   lui que le clic consulte, sans attendre.
export function usePlaceBoards() {
  // useRef : le cache vit aussi longtemps que la carte, sans redessiner
  // l'écran quand il change (personne n'affiche son contenu directement).
  const cacheRef = useRef(new Map())

  // L'entrée encore fraîche d'une clé, ou undefined.
  const freshEntry = useCallback((key) => {
    const entry = cacheRef.current.get(key)
    if (entry && Date.now() - entry.startedAt > BOARD_TTL_MS) {
      cacheRef.current.delete(key)
      return undefined
    }
    return entry
  }, [])

  const load = useCallback(
    (key) => {
      if (key === null) return Promise.resolve(null)
      const known = freshEntry(key)
      if (known) return known.promise
      const [placeId, themeSlug] = JSON.parse(key)
      const entry = { startedAt: Date.now(), board: null, promise: null }
      // Asynchrone : la réponse arrive plus tard. On la range dans l'entrée,
      // que peek() lit pendant un clic. Une erreur n'est pas gardée :
      // l'entrée est retirée, et la lecture suivante (« Réessayer », un
      // nouveau survol) redemande.
      entry.promise = getPlaceBoard(String(placeId), themeSlug).then(
        (board) => {
          entry.board = board
          return board
        },
        (error) => {
          if (cacheRef.current.get(key) === entry) cacheRef.current.delete(key)
          throw error
        },
      )
      cacheRef.current.set(key, entry)
      return entry.promise
    },
    [freshEntry],
  )

  // catch : une lecture d'avance qui échoue ne dit rien ici ; l'erreur sera
  // montrée si la ville est choisie (LoadError, sous la recherche).
  const prefetch = useCallback((key) => void load(key).catch(() => {}), [load])

  const peek = useCallback((key) => (key === null ? null : (freshEntry(key)?.board ?? null)), [freshEntry])

  // useMemo : le même objet tant que les fonctions ne changent pas (donc
  // toujours). Sans lui, un nouvel objet à chaque affichage changerait tout
  // ce qui en dépend (use-city-boards.js), jusqu'à relancer la recherche de
  // la ville suggérée (ELS-101).
  return useMemo(() => ({ load, prefetch, peek }), [load, prefetch, peek])
}
