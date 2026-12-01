// Rôle : l'adresse /connexion (ELS-21, story F4).
// - Sur ordinateur (ELS-106, refonte Atlas) : la vue Connexion de la
//   colonne passeport, onglet « Se connecter » (SignInView.jsx). La carte
//   reste à gauche et la radio continue.
// - Sur téléphone : l'écran de connexion d'après la maquette 09, inchangé
//   jusqu'au tiroir (ELS-113). Après la connexion, il mène au compte, ou au
//   lecteur si un moment attend d'être gardé (ELS-26).
// Le formulaire lui-même (envoi, messages d'erreur) est LoginForm.jsx,
// commun aux deux.
import { Link, Navigate } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { BackLink } from '../components/BackLink.jsx'
import { Icon } from '../components/Icon.jsx'
import { LoginForm } from '../components/LoginForm.jsx'
import { PendingMomentNote } from '../components/PendingMomentNote.jsx'
import { SignInView } from '../components/SignInView.jsx'
import { useDesktop } from '../hooks/use-desktop.js'
import { readPendingMoment } from '../player/pending-moment.js'

// Ne reçoit rien. Renvoie la vue Connexion sur ordinateur, l'écran de
// connexion sur téléphone.
export function LoginPage() {
  const isDesktop = useDesktop()
  return isDesktop ? <SignInView tab="login" /> : <PhoneLoginPage />
}

// Ne reçoit rien. Renvoie l'écran de connexion du téléphone. Si le membre
// est déjà connecté (y compris juste après sa connexion), mène au lecteur
// quand un moment attend d'être gardé (ELS-26), sinon au compte.
function PhoneLoginPage() {
  const { user, isLoading } = useAuth()

  // On attend que l'API ait dit qui est connecté : sinon un membre connecté
  // verrait le formulaire s'afficher un instant avant d'être redirigé.
  if (isLoading) return <p role="status">Chargement…</p>
  if (user) return <Navigate to={readPendingMoment() ? '/lecteur' : '/compte'} replace />

  return (
    <>
      <header className="screen-header">
        <BackLink />
        <h1>Se connecter</h1>
        <p className="lead">Pour retrouver vos moments et votre passeport.</p>
      </header>
      <PendingMomentNote when="dès votre connexion" />

      <LoginForm>
        <p className="form-link">
          Pas encore de compte ? <Link to="/inscription">Créer un compte</Link>
        </p>
      </LoginForm>

      <p className="note">
        <Icon name="info" size={16} />
        Pas besoin de compte pour écouter : il ne sert qu'à garder des moments.
      </p>
    </>
  )
}
