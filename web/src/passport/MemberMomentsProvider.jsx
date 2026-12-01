// Rôle : le seul endroit où les moments du membre sont lus pour la version
// ordinateur de la refonte Atlas (ELS-116). Il appelle
// useMemberMomentsReader une fois et partage le résultat par
// MemberMomentsContext : la carte (villes en pointillé,
// map/use-stamped-places.js) et les tampons de la semaine sous la vue
// Écoute (ListenView.jsx) lisent la même liste, relue une seule fois après
// chaque tampon. Il est posé dans KeepMomentProvider, dont il lit l'état.
import { MemberMomentsContext, useMemberMomentsReader } from './use-member-moments.js'

// Reçoit les composants enfants ; les affiche dans le contexte des moments
// du membre.
export function MemberMomentsProvider({ children }) {
  const value = useMemberMomentsReader()
  return <MemberMomentsContext.Provider value={value}>{children}</MemberMomentsContext.Provider>
}
