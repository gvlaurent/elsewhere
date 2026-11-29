// Rôle : l'écran d'un espace lié au compte (Mon compte, passeport, moments)
// quand l'API n'a pas pu dire qui est connecté au chargement (ELS-69) :
// réseau coupé, serveur en erreur, ou API gratuite de Render qui se
// réveille. On ne sait pas si la personne est membre : on le dit, et on
// propose de réessayer, au lieu de la renvoyer vers la connexion.
import { useAuth } from '../auth/auth-context.js'
import { LoadError } from './LoadError.jsx'

// Un seul message, le même pour une panne de réseau et une erreur du
// serveur : la personne n'a qu'une chose à faire, attendre et réessayer.
const UNREACHABLE = { message: 'Serveur injoignable. Réessayez dans un instant.' }

// Reçoit le titre de l'écran. Renvoie son <h1>, le message annoncé aux
// lecteurs d'écran (role="alert", par LoadError) et le bouton « Réessayer »,
// qui relance la lecture de la session (retryLoad).
export function SessionLoadError({ title }) {
  const { retryLoad } = useAuth()
  return (
    <>
      <header className="screen-header">
        <h1>{title}</h1>
      </header>
      <LoadError error={UNREACHABLE} onRetry={retryLoad} />
    </>
  )
}
