// Rôle : le signal « la session a expiré » des écrans privés (F6). La
// garde MembersOnly le fournit ; tout ce qu'elle entoure (un écran, une
// ligne de moment) peut le lever quand l'API répond 401, et la garde
// affiche alors le message de connexion à la place de l'écran. Ainsi le
// cas 401 n'est écrit qu'une fois, quel que soit l'appel qui le reçoit.
import { createContext, useContext } from 'react'

// Le contexte porte une fonction sans argument. Hors de MembersOnly, elle
// ne fait rien : un composant qui l'appelle n'a rien de privé à cacher.
export const SessionExpiredContext = createContext(() => {})

// Ne reçoit rien. Renvoie la fonction à appeler quand l'API répond 401.
export function useSessionExpired() {
  return useContext(SessionExpiredContext)
}
