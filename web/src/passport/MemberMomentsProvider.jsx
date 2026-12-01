// Rôle : le seul endroit où les moments du membre sont lus pour la version
// ordinateur de la refonte Atlas (ELS-116). Il appelle
// useMemberMomentsReader une fois et partage le résultat par
// MemberMomentsContext : la carte (villes en pointillé,
// map/use-stamped-places.js), les tampons de la semaine sous la vue Écoute
// (ListenView.jsx), la vue Passeport (PassportView.jsx) et, depuis
// ELS-104, la vue Mes moments (MomentsView.jsx) lisent la même liste,
// relue une seule fois après chaque tampon. Une suppression dans Mes
// moments la met à jour pour tous (hideMoment, showMoment).
//
// Il est posé par PassportProviders.jsx (ELS-110), juste sous
// KeepMomentProvider, dont il lit l'état : ainsi player/ (« Garder ce
// moment ») ne dépend pas de passport/. Le même pour l'ordinateur et le
// téléphone.
import { useMemo } from 'react'
import { MemberMomentsContext, useMemberMomentsReader } from './use-member-moments.js'

// Reçoit les composants enfants ; les affiche dans le contexte des moments
// du membre.
export function MemberMomentsProvider({ children }) {
  const { user, moments, status, error, retry, keptMoment, keptPlaceId, hideMoment, showMoment } =
    useMemberMomentsReader()
  // useMemo : le même objet tant qu'aucun champ ne change. Sans cela, chaque
  // affichage du fournisseur donnerait une nouvelle valeur, et React
  // redessinerait tous ceux qui la lisent (la carte, la colonne), pour rien.
  const value = useMemo(
    () => ({ user, moments, status, error, retry, keptMoment, keptPlaceId, hideMoment, showMoment }),
    [user, moments, status, error, retry, keptMoment, keptPlaceId, hideMoment, showMoment],
  )
  return <MemberMomentsContext.Provider value={value}>{children}</MemberMomentsContext.Provider>
}
