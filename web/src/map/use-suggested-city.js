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
//   commun (une promesse) ;
// - onFound({ placeId, stationId }) : appelée une fois, quand la ville est
//   trouvée (pour la sélectionner sur la carte).
// Renvoie { status, choice } : status vaut 'searching' (la recherche est
// en cours, ou la liste des lieux pas encore lue), 'found' (choice est
// { placeId, stationId }) ou 'none' (rien à suggérer ; choice est null).
export function useSuggestedCity({ places, placesReady, loadCity, onFound }) {
  const [result, setResult] = useState({ status: 'searching', choice: null })
  // Des fonctions stables : l'effet ne repart pas à chaque affichage, et
  // appelle quand même leur dernière version (la ville choisie entre-temps).
  // Contournement : loadCity change à chaque affichage (le cache renvoie un
  // nouvel objet à chaque fois) ; s'il était une dépendance de l'effet, la
  // recherche repartirait avec un nouveau tirage, et le bouton nommerait
  // une autre ville que celle sélectionnée sur la carte.
  const found = useLatestCallback(onFound)
  const load = useLatestCallback(loadCity)

  useEffect(() => {
    if (!placesReady) return undefined
    // Asynchrone : la recherche lit jusqu'à six tableaux du direct. Si la
    // couverture se ferme avant la fin (premier clic sur la carte), le
    // résultat arrive trop tard et il est ignoré : aucune ville n'est
    // sélectionnée après coup.
    let isCancelled = false
    suggestCity({ places, now: new Date(), loadBoard: load }).then((choice) => {
      if (isCancelled) return
      setResult({ status: choice ? 'found' : 'none', choice })
      if (choice) found(choice)
    })
    return () => {
      isCancelled = true
    }
  }, [placesReady, places, load, found])

  return result
}
