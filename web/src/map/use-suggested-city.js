// Rôle : lancer, une fois, le choix de la ville suggérée par le passeport
// fermé de l'ordinateur (ELS-101), et le garder en mémoire. La règle elle-
// même est dans suggest-city.js (module pur, testé seul) ; ce crochet la
// branche sur React : la liste des lieux, le cache commun des radios des
// villes (use-place-boards.js) et la sélection de la ville sur la carte.
import { useEffect, useState } from 'react'
import { useLatestCallback } from '../hooks/use-latest-callback.js'
import { suggestCity } from './suggest-city.js'

// Reçoit un objet :
// - places, placesReady : la liste de tous les lieux et « elle est lue »
//   (useMapChoice) ;
// - loadCity(placeId) : la lecture des radios d'une ville par le cache
//   commun (une promesse) ; une fonction stable (use-city-boards.js), la
//   même à chaque affichage ;
// - onFound({ placeId, stationId }) : appelée une fois, quand la ville est
//   trouvée (pour la sélectionner sur la carte).
// Renvoie { status, choice } : status vaut 'searching' (la recherche est
// en cours, ou la liste des lieux pas encore lue), 'found' (choice est
// { placeId, stationId }) ou 'none' (rien à suggérer ; choice est null).
export function useSuggestedCity({ places, placesReady, loadCity, onFound }) {
  const [result, setResult] = useState({ status: 'searching', choice: null })
  // onFound est une nouvelle fonction à chaque affichage (elle lit la ville
  // choisie à ce moment-là). useLatestCallback en donne une version stable,
  // qui appelle toujours la dernière : l'effet ne repart pas pour elle. Il ne
  // doit repartir que si la liste des lieux change : sinon un nouveau tirage
  // pourrait nommer une autre ville que celle déjà sélectionnée sur la carte.
  const found = useLatestCallback(onFound)

  useEffect(() => {
    if (!placesReady) return undefined
    // Asynchrone : la recherche lit jusqu'à six tableaux du direct. Si la
    // couverture se ferme avant la fin (premier clic sur la carte), le
    // résultat arrive trop tard et il est ignoré : aucune ville n'est
    // sélectionnée après coup.
    let isCancelled = false
    suggestCity({ places, now: new Date(), loadBoard: loadCity }).then((choice) => {
      if (isCancelled) return
      setResult({ status: choice ? 'found' : 'none', choice })
      if (choice) found(choice)
    })
    return () => {
      isCancelled = true
    }
  }, [placesReady, places, loadCity, found])

  return result
}
