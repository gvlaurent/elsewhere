// Rôle : « Garder ce moment » partagé par les vues du passeport (ELS-97),
// sur le modèle de player-context.js. KeepMomentProvider.jsx le remplit
// une seule fois (il appelle useKeepMoment) ; la vue Écoute le lit avec
// useSharedKeepMoment(), quel que soit son conteneur : la colonne de
// l'ordinateur ou le tiroir du téléphone (ELS-110), dont le bouton tampon
// du mini-lecteur replié s'en sert aussi.
import { createContext, useContext } from 'react'

export const KeepMomentContext = createContext(null)

// Lit l'état de « Garder ce moment ». Ne reçoit rien ; renvoie ce que
// renvoie useKeepMoment (status, moment, keep(), retry()…). Lève une erreur
// hors de <KeepMomentProvider> : un second appel à useKeepMoment ferait
// partir deux fois un moment en attente.
export function useSharedKeepMoment() {
  const value = useContext(KeepMomentContext)
  if (!value) throw new Error('useSharedKeepMoment doit être utilisé à l’intérieur de <KeepMomentProvider>')
  return value
}
