// Rôle : l'adresse /inscription (ELS-21, story F4), avec son consentement
// (ELS-18, story C2).
// - Sur ordinateur (ELS-106, refonte Atlas) : la vue Connexion de la
//   colonne passeport, onglet « Créer mon passeport » (SignInView.jsx). La
//   carte reste à gauche et la radio continue.
// - Sur téléphone : l'écran d'inscription d'après la maquette 08, inchangé
//   jusqu'au tiroir (ELS-113). Après l'inscription, il mène au compte, ou
//   au lecteur si un moment attend d'être gardé (ELS-26), qui l'envoie
//   sans ressaisie.
// Le formulaire et la règle du consentement sont dans RegisterForm.jsx,
// commun aux deux.
import { Link, Navigate } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { BackLink } from '../components/BackLink.jsx'
import { PendingMomentNote } from '../components/PendingMomentNote.jsx'
import { RegisterForm } from '../components/RegisterForm.jsx'
import { SignInView } from '../components/SignInView.jsx'
import { useDesktop } from '../hooks/use-desktop.js'
import { readPendingMoment } from '../player/pending-moment.js'

// Ne reçoit rien. Renvoie la vue Connexion (onglet « Créer mon passeport »)
// sur ordinateur, l'écran d'inscription sur téléphone.
export function RegisterPage() {
  const isDesktop = useDesktop()
  return isDesktop ? <SignInView tab="register" /> : <PhoneRegisterPage />
}

// Ne reçoit rien. Renvoie l'écran d'inscription du téléphone, ou mène au
// compte si le membre est déjà connecté (y compris juste après son
// inscription) ; au lecteur si un moment attend d'être gardé.
function PhoneRegisterPage() {
  const { user, isLoading } = useAuth()

  // On attend que l'API ait dit qui est connecté (voir LoginPage.jsx).
  if (isLoading) return <p role="status">Chargement…</p>
  if (user) return <Navigate to={readPendingMoment() ? '/lecteur' : '/compte'} replace />

  return (
    <>
      <header className="screen-header">
        <BackLink />
        <h1>Créer un compte</h1>
        <p className="lead">Créez un compte pour retrouver vos moments.</p>
      </header>
      <PendingMomentNote when="dès votre compte créé" />

      <RegisterForm>
        <p className="form-link">
          <Link to="/connexion">J'ai déjà un compte</Link>
        </p>
      </RegisterForm>
    </>
  )
}
