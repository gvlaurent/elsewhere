// Rôle : le seul endroit où « Garder ce moment » est appelé pour les vues
// du passeport (ELS-97). Il appelle useKeepMoment une fois et partage son
// état par KeepMomentContext (keep-moment-context.js). La colonne passeport
// de l'ordinateur l'entoure aujourd'hui ; le tiroir du téléphone (ELS-110)
// l'entourera de la même façon, sans rien changer à la vue Écoute.
//
// Pourquoi une seule fois : un moment en attente (retour de l'inscription
// ou de la connexion, ADR-0011) est envoyé par useKeepMoment dès que le
// membre est connecté. Deux appels l'enverraient deux fois.
//
// Depuis ELS-116, il entoure aussi ses enfants de MemberMomentsProvider :
// les moments du membre, lus une fois et relus après chaque tampon, pour
// la carte et les tampons de la semaine de la vue Écoute. Il doit être
// dedans, car il lit l'état de « Garder ce moment ».
import { MemberMomentsProvider } from '../passport/MemberMomentsProvider.jsx'
import { KeepMomentContext } from './keep-moment-context.js'
import { useKeepMoment } from './use-keep-moment.js'

// Reçoit les composants enfants (le conteneur et ses vues) ; les affiche
// dans le contexte de « Garder ce moment » et des moments du membre.
export function KeepMomentProvider({ children }) {
  const keeping = useKeepMoment()
  return (
    <KeepMomentContext.Provider value={keeping}>
      <MemberMomentsProvider>{children}</MemberMomentsProvider>
    </KeepMomentContext.Provider>
  )
}
