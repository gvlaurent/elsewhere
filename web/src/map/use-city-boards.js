// Rôle : les radios des villes, lues d'avance par la carte, la recherche et
// Mes moments, et gardées en mémoire (map/use-place-boards.js) : un seul
// cache, dont la clé est la ville et le thème du filtre. Une des petites
// parties de l'état du choix sur la carte, assemblées par useMapChoiceState
// (map/use-map-choice.js).
//
// keyOf est le seul endroit qui calcule la clé : la carte et la recherche
// reçoivent des fonctions qui ne prennent que l'identifiant de la ville.
import { useCallback } from 'react'
import { boardKey, usePlaceBoards } from './use-place-boards.js'

// Reçoit le thème du filtre (slug ou null). Renvoie des fonctions stables
// (les mêmes tant que le thème ne change pas) :
// - keyOf(id), load(key) : la clé d'une ville, et la lecture d'une clé
//   (pour useApiData) ;
// - peekBoard, loadBoard, prefetchBoard (id) : le cache lié au thème du
//   filtre, pour la carte et la recherche ;
// - peekCity, prefetchCity, loadCity (id) : le même cache sans thème,
//   toutes les radios d'une ville, pour la radio d'un moment (ELS-104), qui
//   n'est pas forcément du thème du filtre, et pour la ville suggérée par
//   le passeport fermé (ELS-101, loadCity : une promesse du tableau).
export function useCityBoards(themeSlug) {
  const boards = usePlaceBoards()
  const keyOf = useCallback((id) => boardKey(id, themeSlug), [themeSlug])
  const peekBoard = useCallback((id) => boards.peek(keyOf(id)), [boards, keyOf])
  const loadBoard = useCallback((id) => boards.load(keyOf(id)), [boards, keyOf])
  const prefetchBoard = useCallback((id) => boards.prefetch(keyOf(id)), [boards, keyOf])
  const peekCity = useCallback((id) => boards.peek(boardKey(id, null)), [boards])
  const prefetchCity = useCallback((id) => boards.prefetch(boardKey(id, null)), [boards])
  const loadCity = useCallback((id) => boards.load(boardKey(id, null)), [boards])
  return { keyOf, load: boards.load, peekBoard, loadBoard, prefetchBoard, peekCity, prefetchCity, loadCity }
}
