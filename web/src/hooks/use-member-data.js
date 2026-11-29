// Rôle : useApiData pour les écrans privés (F6). Mêmes états
// (chargement, erreur avec nouvel essai, succès), mais un 401 de l'API
// (session expirée) n'est pas montré comme une erreur : il est transmis à
// la garde MembersOnly, qui affiche le message de connexion.
import { useEffect } from 'react'
import { useApiData } from './use-api-data.js'
import { useSessionExpired } from './use-session-expired.js'

// Reçoit les mêmes arguments que useApiData (load, key). Renvoie
// { status, data, error, retry } ; après un 401, status reste 'loading'
// le temps que la garde remplace l'écran.
export function useMemberData(load, key) {
  const result = useApiData(load, key)
  const onSessionExpired = useSessionExpired()
  const isExpired = result.status === 'error' && result.error.status === 401

  // Prévenir la garde change son état : cela se fait après l'affichage,
  // dans un effet, jamais pendant le calcul de l'écran.
  useEffect(() => {
    if (isExpired) onSessionExpired()
  }, [isExpired, onSessionExpired])

  // Contournement : entre la réponse 401 et l'effet ci-dessus, l'écran est
  // dessiné une fois. On le montre « en chargement » plutôt qu'avec
  // l'erreur « Connexion requise », qu'un lecteur d'écran annoncerait.
  if (isExpired) return { ...result, status: 'loading', error: null }
  return result
}
