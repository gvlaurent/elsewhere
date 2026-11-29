// Rôle : l'écran d'un espace lié au compte (Mon compte, passeport, moments)
// quand l'API n'a pas pu dire qui est connecté au chargement (ELS-69) :
// réseau coupé, serveur en erreur, ou API gratuite de Render qui se
// réveille. On ne sait pas si la personne est membre : on le dit, et on
// propose de réessayer, au lieu de la renvoyer vers la connexion.
import { useAuth } from '../auth/auth-context.js'
import { LoadError } from './LoadError.jsx'

// Deux messages, sans jargon. Panne du réseau (statut 0) ou du serveur
// (5xx) : « Serveur injoignable », il suffit d'attendre. Toute autre
// réponse inattendue (400, 429…) : on ne prétend pas que le serveur est
// éteint, on dit seulement que la session n'a pas pu être lue.
const UNREACHABLE = { message: 'Serveur injoignable. Réessayez dans un instant.' }
const UNREADABLE = { message: 'Impossible de lire votre session. Réessayez dans un instant.' }

// Choisit le message selon l'erreur reçue de /me. Reçoit loadError (une
// ApiError, ou une autre erreur inattendue) ; renvoie UNREACHABLE ou
// UNREADABLE, l'objet { message } qu'attend LoadError.
function messageFor(loadError) {
  const status = loadError?.status
  return status === 0 || status >= 500 ? UNREACHABLE : UNREADABLE
}

// Reçoit le titre de l'écran. Renvoie son <h1>, le message adapté à
// l'erreur, annoncé aux lecteurs d'écran (role="alert", par LoadError), et
// le bouton « Réessayer », qui relance la lecture de la session (retryLoad).
export function SessionLoadError({ title }) {
  const { loadError, retryLoad } = useAuth()
  return (
    <>
      <header className="screen-header">
        <h1>{title}</h1>
      </header>
      <LoadError error={messageFor(loadError)} onRetry={retryLoad} />
    </>
  )
}
