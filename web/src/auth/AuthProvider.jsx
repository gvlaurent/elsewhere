// Rôle : fournit l'état « qui est connecté » à toute l'interface (voir
// auth-context.js). Au chargement de l'application, il demande à l'API qui
// est connecté (GET /api/auth/me) : le cookie de session est HttpOnly, le
// JavaScript ne peut pas le lire, seule l'API sait s'il est valide.
//
// Trois réponses possibles (ELS-69) : un membre ; personne (401, visiteur) ;
// ou aucune réponse utilisable (réseau coupé, serveur en erreur, API
// gratuite de Render qui se réveille). Dans ce dernier cas, on ne sait pas
// qui est connecté : loadError le dit aux écrans qui dépendent du compte,
// et retryLoad() relance la question.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as authApi from '../api/auth-api.js'
import { AuthContext } from './auth-context.js'

// Reçoit les composants enfants (toute l'application) ; les affiche à
// l'intérieur du contexte de connexion.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  // Augmente à chaque « Réessayer » : l'effet ci-dessous en dépend, et
  // repose donc la question à l'API.
  const [loadAttempt, setLoadAttempt] = useState(0)
  // Passe à true dès qu'une inscription, une connexion ou une déconnexion a
  // réussi : la réponse de /me demandée au chargement est alors périmée.
  const sessionChangedRef = useRef(false)

  useEffect(() => {
    // Asynchrone : la réponse peut arriver après que le composant a disparu
    // (en développement, StrictMode le monte deux fois). « cancelled » évite
    // alors de mettre à jour un état qui n'est plus affiché.
    let cancelled = false
    authApi
      .getCurrentUser()
      // getCurrentUser renvoie null pour un 401 (visiteur) et lève une
      // ApiError pour toute autre erreur : statut 0 (réseau, serveur
      // injoignable), 5xx, ou une autre réponse inattendue (400, 429…). On
      // ne la traite plus comme un visiteur : un membre connecté serait
      // renvoyé vers la connexion sans explication. L'erreur est gardée
      // entière : SessionLoadError choisit son message selon son statut.
      .then(
        (currentUser) => ({ currentUser, error: null }),
        (error) => ({ currentUser: null, error }),
      )
      .then(({ currentUser, error }) => {
        if (cancelled) return
        // Course possible : si /me répond lentement (401 ou panne) après une
        // connexion réussie, on ne doit pas effacer le membre qui vient
        // d'entrer, ni afficher une panne qui ne le concerne plus.
        if (!sessionChangedRef.current) {
          setUser(currentUser)
          setLoadError(error)
        }
        setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [loadAttempt])

  // Relance la lecture de la session après une panne (bouton « Réessayer »).
  // Ne reçoit rien, ne renvoie rien : l'état repasse en chargement, puis
  // l'effet ci-dessus repose la question à l'API.
  const retryLoad = useCallback(() => {
    setLoadError(null)
    setIsLoading(true)
    setLoadAttempt((attempt) => attempt + 1)
  }, [])

  // Retient le nouveau membre (ou null) après une action réussie. Sa
  // réponse vient de l'API à l'instant : elle l'emporte sur celle de /me.
  const applySession = useCallback((newUser) => {
    sessionChangedRef.current = true
    setUser(newUser)
    setLoadError(null)
    setIsLoading(false)
  }, [])

  // Chaque action appelle l'API, puis met l'état à jour seulement si elle a
  // réussi. En cas d'erreur, l'ApiError remonte à l'écran, qui l'affiche.
  const register = useCallback(async (fields) => applySession(await authApi.register(fields)), [applySession])
  const logIn = useCallback(async (fields) => applySession(await authApi.logIn(fields)), [applySession])
  const logOut = useCallback(async () => {
    await authApi.logOut()
    applySession(null)
  }, [applySession])

  // useMemo garde le même objet tant que rien ne change : les composants qui
  // lisent le contexte ne se redessinent pas pour rien.
  const value = useMemo(
    () => ({ user, isLoading, loadError, retryLoad, register, logIn, logOut }),
    [user, isLoading, loadError, retryLoad, register, logIn, logOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
