// Rôle : page du compte, d'après la maquette 12 (« Compte et données »),
// réduite à ce que l'API sait déjà faire : l'e-mail, la date du
// consentement (C2) et la déconnexion (C1). Export, modification et
// suppression viendront avec leurs tickets (F7).
// Sur ordinateur, la colonne passeport (ELS-97) affiche à la place la vue
// Compte de la refonte Atlas (AccountView.jsx, ELS-105), la page
// d'identité du passeport. Ce fichier garde ce qui est commun aux deux :
// qui peut voir le compte, et la déconnexion. Sur téléphone, l'écran ne
// change pas tant que le tiroir (ELS-113) n'est pas fait.
import { useState } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { AccountView } from '../components/AccountView.jsx'
import { FormAlert } from '../components/FormAlert.jsx'
import { Icon } from '../components/Icon.jsx'
import { SessionLoadError } from '../components/SessionLoadError.jsx'
import { useDesktop } from '../hooks/use-desktop.js'
import { formatLongDate } from '../time/long-date.js'

// Ne reçoit rien. Renvoie la page du compte (la vue Compte sur
// ordinateur) ; mène à la connexion si personne n'est connecté. Juste
// après la déconnexion, le téléphone mène aussi à la connexion, et
// l'ordinateur à la vue Écoute (/lieux, ELS-105). Si l'API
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
  const isDesktop = useDesktop()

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
    // Sur ordinateur, juste après la déconnexion : la vue Écoute. Le
    // bouton cliqué disparaît : la colonne donne alors le focus à la zone
    // de la vue (PassportColumn.jsx, règle commune à tout changement de
    // vue, ELS-107). Sinon (téléphone, ou arrivée sans compte) : la
    // connexion. state.from (ELS-106) : sur ordinateur, la vue
    // Connexion ramène ici après le succès ; le téléphone l'ignore.
    if (hasLoggedOut && isDesktop) return <Navigate to="/lieux" replace />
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

  if (isDesktop) {
    return <AccountView user={user} error={error} isSending={isSending} onLogOut={handleLogOut} />
  }

  return (
    <>
      <header className="screen-header">
        <h1>Mon compte</h1>
        <p className="lead">{user.email}</p>
      </header>

      <section className="section" aria-labelledby="account-data">
        <h2 id="account-data">Mes données</h2>
        <p className="note">
          <Icon name="info" size={16} />
          Consentement donné le {formatLongDate(new Date(user.consentAt))}.
        </p>
      </section>

      <section className="section" aria-labelledby="account-session">
        <h2 id="account-session">Session</h2>
        <FormAlert message={error} />
        <button type="button" className="action-row" onClick={handleLogOut} aria-disabled={isSending}>
          <Icon name="logout" size={22} />
          Se déconnecter
        </button>
      </section>
    </>
  )
}
