// Rôle : l'adresse /compte : qui peut voir le compte, et la déconnexion
// (C1). L'affichage est la vue Compte de la refonte Atlas (AccountView.jsx,
// ELS-105), la page d'identité du passeport : dans la colonne sur
// ordinateur, dans le tiroir en plein écran sur téléphone (ELS-110).
// Export, modification et suppression viendront avec leurs tickets (F7).
import { useState } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { AccountView } from '../components/AccountView.jsx'
import { SessionLoadError } from '../components/SessionLoadError.jsx'

// Ne reçoit rien. Renvoie la vue Compte ; mène à la connexion si personne
// n'est connecté. Juste après la déconnexion, elle mène à la vue Écoute
// (/lieux, ELS-105 ; sur téléphone, le tiroir se replie). Si l'API
// n'a pas pu dire qui est connecté (ELS-69), on reste ici : message et
// bouton « Réessayer », sans renvoyer un membre vers la connexion.
export function AccountPage() {
  const { user, isLoading, loadError, logOut } = useAuth()
  const [error, setError] = useState('')
  const [isSending, setIsSending] = useState(false)
  // Vrai seulement après une déconnexion réussie depuis cette page : c'est
  // lui, et non isSending, qui distingue « on vient de se déconnecter ici »
  // de « on est arrivé sans compte sur /compte ».
  const [hasLoggedOut, setHasLoggedOut] = useState(false)

  // On attend la réponse de l'API avant de décider : sinon un membre
  // connecté serait renvoyé vers la connexion pendant une fraction de seconde.
  if (isLoading) return <p role="status">Chargement…</p>
  if (loadError) {
    return <SessionLoadError title="Mon compte" />
  }
  if (!user) {
    // Contournement : logOut() efface le membre avant que handleLogOut ne
    // reprenne la main et note hasLoggedOut. Si React dessine entre les
    // deux, on n'affiche rien plutôt que de partir vers la connexion.
    if (isSending && !hasLoggedOut) return null
    // Juste après la déconnexion : la vue Écoute. Le bouton cliqué
    // disparaît : la colonne donne alors le focus à la zone de la vue
    // (règle commune à tout changement de vue, ELS-107) ; le tiroir
    // replié, à sa poignée (ELS-110). Sinon (arrivée sans compte) : la
    // connexion. state.from (ELS-106) : la vue Connexion ramène ici après
    // le succès.
    if (hasLoggedOut) return <Navigate to="/lieux" replace />
    return <Navigate to="/connexion" replace state={{ from: '/compte' }} />
  }

  async function handleLogOut() {
    if (isSending) return // second clic ignoré, voir RegisterForm.jsx
    setIsSending(true)
    setError('')
    try {
      await logOut()
      // Réussi : user vaut null, la page se redessine et part ailleurs
      // (voir plus haut). Le lecteur n'est pas touché : la radio continue.
      setHasLoggedOut(true)
      setIsSending(false)
    } catch (logOutError) {
      // La session existe encore côté serveur : on le dit, au lieu de faire
      // croire au membre qu'il est sorti.
      setError(logOutError.message)
      setIsSending(false)
    }
  }

  return <AccountView user={user} error={error} isSending={isSending} onLogOut={handleLogOut} />
}
