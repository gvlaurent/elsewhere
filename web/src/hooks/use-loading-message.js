// Rôle : le texte d'attente d'un écran qui charge la liste des lieux
// (ELS-119). L'API gratuite de Render s'endort après un moment sans
// visite, et son réveil prend jusqu'à une minute : sans explication, on
// croirait le site en panne. Après 3 secondes d'attente, « Chargement… »
// devient donc « Le serveur se réveille… ». Utilisé par la liste des lieux
// du téléphone (LoadingStatus.jsx) et la carte de l'ordinateur
// (PlacesDesktop.jsx) : le texte et le délai sont écrits une seule fois,
// ici. Une vraie erreur n'est pas son affaire : elle garde le message de
// LoadError (« serveur injoignable », ELS-69).
import { useEffect, useState } from 'react'

// Le délai avant le message de réveil : 3 secondes (ticket ELS-119). Une
// API éveillée répond bien avant.
export const WAKE_UP_DELAY_MS = 3000
export const LOADING_MESSAGE = 'Chargement…'
export const WAKE_UP_MESSAGE = 'Le serveur se réveille, ça peut prendre jusqu’à une minute…'

// Pourquoi : dire honnêtement ce qui se passe pendant une longue attente.
// Reçoit isLoading (vrai tant que les données ne sont pas arrivées) et, en
// option, le délai (WAKE_UP_DELAY_MS par défaut). Renvoie LOADING_MESSAGE
// au début de l'attente, WAKE_UP_MESSAGE une fois le délai passé, et null
// quand rien ne charge. Chaque nouveau chargement (un nouvel essai)
// repart de « Chargement… ».
export function useLoadingMessage(isLoading, delayMs = WAKE_UP_DELAY_MS) {
  const [isSlow, setIsSlow] = useState(false)

  useEffect(() => {
    if (!isLoading) return undefined
    // Asynchrone : le minuteur est annulé si les données arrivent avant
    // (ou si l'écran disparaît), et le message de réveil n'apparaît pas.
    const timer = setTimeout(() => setIsSlow(true), delayMs)
    return () => {
      clearTimeout(timer)
      setIsSlow(false)
    }
  }, [isLoading, delayMs])

  if (!isLoading) return null
  return isSlow ? WAKE_UP_MESSAGE : LOADING_MESSAGE
}
