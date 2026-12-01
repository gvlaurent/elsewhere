// Rôle : les moments du membre connecté (GET /api/moments, route
// existante), relus dès qu'un moment vient d'être gardé. Écrit pour la
// carte (ELS-98) dans map/use-stamped-places.js, puis sorti ici (ELS-116)
// pour servir aussi aux tampons de la semaine sous la vue Écoute : la
// carte et la grille suivent ainsi le même mécanisme, écrit une fois.
//
// Une seule lecture pour les deux : MemberMomentsProvider.jsx appelle
// useMemberMomentsReader une fois (il est posé dans KeepMomentProvider,
// autour de la carte et de la colonne), et la carte comme la grille lisent
// le résultat avec useMemberMoments. Sans cela, chaque tampon déclencherait
// deux lectures identiques de GET /api/moments.
//
// Le mécanisme : « Garder ce moment » est un état partagé par
// KeepMomentProvider (posé dans AtlasShell, autour de la carte et de la
// colonne). Quand il passe à « gardé » pour un nouveau moment, les moments
// sont relus, sans recharger la page. Pendant la relecture, la dernière
// liste lue reste donnée : rien ne clignote. Pour l'affichage immédiat,
// sans attendre la relecture, le crochet donne aussi le moment tout juste
// gardé (keptMoment) ; la carte, elle, se sert de keptPlaceId.
import { createContext, useContext, useState } from 'react'
import { getMoments } from '../api/moments-api.js'
import { AuthContext } from '../auth/auth-context.js'
import { useApiData } from '../hooks/use-api-data.js'
import { KeepMomentContext } from '../player/keep-moment-context.js'

// Lit les moments du membre, ou rien sans membre. Reçoit la clé de lecture
// (null sans membre) ; renvoie la liste des moments, ou null. Définie hors
// du crochet : useApiData demande une fonction stable.
function loadMoments(key) {
  return key === null ? Promise.resolve(null) : getMoments()
}

export const MemberMomentsContext = createContext(null)

// Hors de MemberMomentsProvider (une carte affichée seule, dans un test) :
// personne, aucun moment, rien à relire.
const NO_MOMENTS = {
  user: null,
  moments: null,
  status: 'success',
  error: null,
  retry: () => {},
  keptMoment: null,
  keptPlaceId: null,
}

// Lit les moments partagés. Ne reçoit rien ; renvoie ce que renvoie
// useMemberMomentsReader (voir plus bas), ou NO_MOMENTS hors du
// fournisseur, sans lever d'erreur : l'absence veut dire « aucun moment ».
export function useMemberMoments() {
  return useContext(MemberMomentsContext) ?? NO_MOMENTS
}

// La lecture elle-même, appelée une seule fois par MemberMomentsProvider.
// Ne reçoit rien. Renvoie { user, moments, status, error, retry,
// keptMoment, keptPlaceId } :
// - user : le membre connecté, ou null ;
// - moments : la dernière liste lue pour ce membre (du plus récent au plus
//   ancien, comme l'API), ou null tant qu'aucune n'est lue ou sans membre ;
// - status, error, retry : l'état de la dernière lecture (useApiData) ;
//   status vaut 'loading' pendant une relecture, alors que moments garde
//   la liste précédente ;
// - keptMoment : le moment tout juste gardé (tel que noté au toucher), ou
//   null ; keptPlaceId : l'identifiant de son lieu, ou null.
// Hors des fournisseurs de session et de « Garder ce moment », il ne lève
// pas d'erreur : personne n'est connecté, aucun moment.
export function useMemberMomentsReader() {
  // useContext directement, et pas useAuth() ni useSharedKeepMoment() : ces
  // deux-là lèvent une erreur hors de leur fournisseur, alors qu'ici
  // l'absence veut simplement dire « aucun moment ».
  const user = useContext(AuthContext)?.user ?? null
  const keeping = useContext(KeepMomentContext)
  // Le dernier moment gardé déjà compté, et le numéro de la lecture.
  const [countedMoment, setCountedMoment] = useState(null)
  const [round, setRound] = useState(0)
  // Un nouveau moment vient d'être gardé : on relit les moments. Fait
  // pendant l'affichage, une fois par moment (le modèle « ajuster l'état
  // quand une donnée change » de React, comme dans PlacesDesktop.jsx).
  if (keeping?.status === 'kept' && keeping.moment !== countedMoment) {
    setCountedMoment(keeping.moment)
    setRound((current) => current + 1)
  }

  const result = useApiData(loadMoments, user ? `${user.id}#${round}` : null)
  // La dernière liste lue, avec le membre à qui elle appartient : gardée
  // pendant une relecture, mais jamais montrée à un autre membre
  // (déconnexion puis connexion d'un autre compte sur la même page).
  const [last, setLast] = useState({ userId: null, moments: null })
  if (user && result.status === 'success' && result.data && result.data !== last.moments) {
    setLast({ userId: user.id, moments: result.data })
  }

  const isKept = Boolean(user) && keeping?.status === 'kept'
  return {
    user,
    moments: user && last.userId === user.id ? last.moments : null,
    status: result.status,
    error: result.error,
    retry: result.retry,
    keptMoment: isKept ? keeping.moment : null,
    keptPlaceId: isKept ? (keeping.keptPlaceId ?? null) : null,
  }
}
