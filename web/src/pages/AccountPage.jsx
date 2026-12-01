// Rôle : page du compte, d'après la maquette 12 (« Compte et données »),
// réduite à ce que l'API sait déjà faire : l'e-mail, la date du
// consentement (C2) et la déconnexion (C1). Export, modification et
// suppression viendront avec leurs tickets (F7).
// Sur ordinateur, l'écran s'affiche dans la colonne passeport (ELS-97),
// assez étroite pour que les champs ne s'étirent pas.
import { useState } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { FormAlert } from '../components/FormAlert.jsx'
import { Icon } from '../components/Icon.jsx'
import { SessionLoadError } from '../components/SessionLoadError.jsx'
import { formatLongDate } from '../time/long-date.js'

// Ne reçoit rien. Renvoie la page du compte ; mène à la connexion si
// personne n'est connecté (y compris juste après la déconnexion). Si l'API
// n'a pas pu dire qui est connecté (ELS-69), on reste ici : message et
// bouton « Réessayer », sans renvoyer un membre vers la connexion.
export function AccountPage() {
  const { user, isLoading, loadError, logOut } = useAuth()
  const [error, setError] = useState('')
  const [isSending, setIsSending] = useState(false)

  // On attend la réponse de l'API avant de décider : sinon un membre
  // connecté serait renvoyé vers la connexion pendant une fraction de seconde.
  if (isLoading) return <p role="status">Chargement…</p>
  if (loadError) {
    return <SessionLoadError title="Mon compte" />
  }
  // state.from (ELS-106) : sur ordinateur, la vue Connexion ramène ici
  // après le succès. Le téléphone l'ignore.
  if (!user) return <Navigate to="/connexion" replace state={{ from: '/compte' }} />

  async function handleLogOut() {
    if (isSending) return // second clic ignoré, voir RegisterForm.jsx
    setIsSending(true)
    setError('')
    try {
      await logOut()
      // Réussi : user vaut null, la page se redessine et mène à la connexion.
    } catch (logOutError) {
      // La session existe encore côté serveur : on le dit, au lieu de faire
      // croire au membre qu'il est sorti.
      setError(logOutError.message)
      setIsSending(false)
    }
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
