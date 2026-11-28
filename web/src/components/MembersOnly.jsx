// Rôle : la garde des écrans privés (passeport, moments, F6). Sans compte,
// ces écrans ne montrent rien de privé et n'appellent même pas l'API : un
// message et des liens vers la connexion et l'inscription. On écoute sans
// compte ; le compte ne sert qu'à garder (PRD, principes produit).
import { Link } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { Icon } from './Icon.jsx'

// Reçoit le titre de l'écran et son contenu (children), affiché seulement
// pour un membre connecté. Renvoie toujours un <h1> : celui de l'attente
// ou du message, sinon celui que porte le contenu.
export function MembersOnly({ title, children }) {
  const { user, isLoading } = useAuth()

  // On attend la réponse de /api/auth/me avant de décider : sinon un membre
  // connecté verrait le message « connectez-vous » un court instant.
  if (isLoading) {
    return (
      <>
        <header className="screen-header">
          <h1>{title}</h1>
        </header>
        <p role="status">Chargement…</p>
      </>
    )
  }
  if (!user) return <SignInRequired title={title} />
  return children
}

// Le message des écrans privés sans session : personne n'est connecté, ou
// la session a expiré (l'API a répondu 401). Reçoit le titre de l'écran.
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
