// Rôle : le message des écrans privés (passeport, moments, F6) quand
// personne n'est connecté, ou quand la session a expiré (l'API a répondu
// 401) : rien de privé, et des liens vers la connexion et l'inscription.
// On écoute sans compte ; le compte ne sert qu'à garder (PRD, principes
// produit).
import { Link } from 'react-router'
import { Icon } from './Icon.jsx'

// Reçoit le titre de l'écran. Renvoie son <h1>, le message et les liens.
export function SignInRequired({ title }) {
  return (
    <>
      <header className="screen-header">
        <h1>{title}</h1>
      </header>
      <div className="empty-card">
        <Icon name="lock" size={28} />
        <p className="empty-title">Votre passeport est privé.</p>
        <p className="empty-text">
          Connectez-vous pour retrouver vos moments. Écouter reste possible sans compte.
        </p>
      </div>
      <Link className="button-primary button-link" to="/connexion">
        Se connecter
      </Link>
      <p className="form-link">
        <Link to="/inscription">Créer un compte</Link>
      </p>
    </>
  )
}
