// Rôle : crochet React partagé par les écrans qui lisent des données de
// l'API au chargement (thèmes, et ensuite lieux, direct…). Il règle une
// seule fois les trois états d'un écran : chargement, erreur, données.
import { useEffect, useState } from 'react'

// Charge des données au premier affichage, et de nouveau quand « key »
// change (par exemple le slug du thème dans l'adresse).
// Reçoit load, une fonction d'appel à l'API définie hors du composant
// (getThemeStations…), et key, la valeur à lui passer.
// Renvoie { status, data, error, retry } : status vaut 'loading', 'error'
// ou 'ready' ; error est l'ApiError reçue ; retry() relance l'appel.
export function useApiData(load, key) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    // Asynchrone : si l'adresse change avant la réponse (clic sur le thème
    // voisin), la réponse de l'ancien appel arrive trop tard. « active »
    // passe alors à false et cette réponse est ignorée : l'écran ne montre
    // jamais les données d'un autre thème.
    let active = true
    load(key).then(
      (data) => active && setResult({ load, key, attempt, data }),
      (error) => active && setResult({ load, key, attempt, error }),
    )
    return () => {
      active = false
    }
  }, [load, key, attempt])

  // Le résultat gardé ne vaut que pour l'appel en cours : sinon, c'est
  // qu'on attend encore la réponse. Calculé ici plutôt que rangé dans un
  // état, pour ne jamais afficher un instant les données d'avant.
  const isCurrent = result && result.load === load && result.key === key && result.attempt === attempt
  if (!isCurrent) return { status: 'loading', retry }
  if (result.error) return { status: 'error', error: result.error, retry }
  return { status: 'ready', data: result.data, retry }

  // Relance l'appel (bouton « Réessayer »). Ne reçoit rien.
  function retry() {
    setAttempt((value) => value + 1)
  }
}
