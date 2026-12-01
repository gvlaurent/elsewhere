// Rôle : le seul endroit où les moments du membre sont lus pour la version
// ordinateur de la refonte Atlas (ELS-116). Il appelle
// useMemberMomentsReader une fois et partage le résultat par
// MemberMomentsContext : la carte (villes en pointillé,
// map/use-stamped-places.js), les tampons de la semaine sous la vue Écoute
// (ListenView.jsx) et la vue Passeport (PassportView.jsx) lisent la même
// liste, relue une seule fois après chaque tampon.
//
// Il est posé dans AtlasShell, juste sous KeepMomentProvider, dont il lit
// l'état : ainsi player/ (« Garder ce moment ») ne dépend pas de passport/.
// Le tiroir du téléphone (ELS-110) le posera au même niveau.
import { useMemo } from 'react'
import { MemberMomentsContext, useMemberMomentsReader } from './use-member-moments.js'

// Reçoit les composants enfants ; les affiche dans le contexte des moments
// du membre.
export function MemberMomentsProvider({ children }) {
  const { user, moments, status, error, retry, keptMoment, keptPlaceId } = useMemberMomentsReader()
  // useMemo : le même objet tant qu'aucun champ ne change. Sans cela, chaque
  // affichage du fournisseur donnerait une nouvelle valeur, et React
  // redessinerait tous ceux qui la lisent (la carte, la colonne), pour rien.
  const value = useMemo(
    () => ({ user, moments, status, error, retry, keptMoment, keptPlaceId }),
    [user, moments, status, error, retry, keptMoment, keptPlaceId],
  )
  return <MemberMomentsContext.Provider value={value}>{children}</MemberMomentsContext.Provider>
}
