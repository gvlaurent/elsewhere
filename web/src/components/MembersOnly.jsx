// Rôle : la garde des écrans privés (passeport, moments, F6). Sans compte,
// ces écrans ne montrent rien de privé et n'appellent même pas l'API : le
// message de connexion (SignInRequired). Elle porte aussi le cas de la
// session expirée : tout ce qu'elle entoure signale un 401 par
// useSessionExpired, et elle affiche le même message. Si l'API n'a pas pu
// dire qui est connecté (ELS-69), elle le dit et propose de réessayer.
import { useCallback, useState } from 'react'
import { useAuth } from '../auth/auth-context.js'
import { SessionExpiredContext } from '../hooks/use-session-expired.js'
import { SessionLoadError } from './SessionLoadError.jsx'
import { SignInRequired } from './SignInRequired.jsx'

// Reçoit le titre de l'écran et son contenu (children), affiché seulement
// pour un membre connecté dont la session n'a pas expiré. Renvoie toujours
// un <h1> : celui de l'attente ou du message, sinon celui du contenu.
export function MembersOnly({ title, children }) {
  const { user, isLoading, loadError } = useAuth()
  const [isExpired, setIsExpired] = useState(false)
  // Fonction stable : les effets qui la reçoivent ne repartent pas à
  // chaque affichage.
  const onSessionExpired = useCallback(() => setIsExpired(true), [])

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
  if (loadError) return <SessionLoadError title={title} />
  if (!user || isExpired) return <SignInRequired title={title} />
  return <SessionExpiredContext.Provider value={onSessionExpired}>{children}</SessionExpiredContext.Provider>
}
