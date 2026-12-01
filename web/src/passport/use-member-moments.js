// Rôle : les moments du membre connecté (GET /api/moments, route
// existante), relus dès qu'un moment vient d'être gardé. Écrit pour la
// carte (ELS-98) dans map/use-stamped-places.js, puis sorti ici (ELS-116)
// pour servir aussi aux tampons de la semaine sous la vue Écoute : la
// carte et la grille suivent ainsi le même mécanisme, écrit une fois.
//
// Une seule lecture pour tous : MemberMomentsProvider.jsx appelle
// useMemberMomentsReader une fois (il est posé dans AtlasShell, sous
// KeepMomentProvider, autour de la carte et de la colonne), et la carte, la
// grille de la vue Écoute et la vue Passeport lisent le résultat
// (useMemberMoments, useMemberMomentsData). Sans cela, chaque tampon, et
// chaque ouverture de /passeport, déclencherait deux lectures identiques
// de GET /api/moments.
//
// Le mécanisme : « Garder ce moment » est un état partagé par
// KeepMomentProvider (posé dans AtlasShell, autour de la carte et de la
// colonne), lu ici. Quand il passe à « gardé » pour un nouveau moment, les moments
// sont relus, sans recharger la page. Pendant la relecture, la dernière
// liste lue reste donnée : rien ne clignote. Pour l'affichage immédiat,
// sans attendre la relecture, le crochet donne aussi le moment tout juste
// gardé (keptMoment) ; la carte, elle, se sert de keptPlaceId.
//
// Depuis ELS-104, la vue Mes moments retire un moment de cette liste dès
// le clic sur la corbeille (hideMoment), et l'y remet si l'on annule ou si
// la suppression échoue (showMoment) : la carte, les tampons de la vue
// Écoute et la vue Passeport suivent aussitôt, sans relire l'API. Le
// moment est masqué par son identifiant : une relecture pendant les 5 s
// d'« Annuler » (le serveur l'a encore) ne le fait pas réapparaître.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getMoments } from '../api/moments-api.js'
import { AuthContext } from '../auth/auth-context.js'
import { useApiData } from '../hooks/use-api-data.js'
import { useSessionExpired } from '../hooks/use-session-expired.js'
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
  hideMoment: () => {},
  showMoment: () => {},
}

// Aucun moment masqué, toujours le même ensemble.
const NOTHING_HIDDEN = new Set()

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
//   null ; keptPlaceId : l'identifiant de son lieu, ou null ;
// - hideMoment(id), showMoment(id) : retirent un moment de la liste donnée,
//   ou l'y remettent à sa place (ELS-104). Rien n'est envoyé à l'API.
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

  // Les identifiants des moments masqués (ELS-104). Un Set neuf à chaque
  // changement : React voit ainsi que la valeur a changé.
  const [hiddenIds, setHiddenIds] = useState(NOTHING_HIDDEN)
  const hideMoment = useCallback((id) => setHiddenIds((ids) => new Set(ids).add(id)), [])
  const showMoment = useCallback(
    (id) =>
      setHiddenIds((ids) => {
        const next = new Set(ids)
        next.delete(id)
        return next
      }),
    [],
  )
  const ownList = user && last.userId === user.id ? last.moments : null
  // useMemo : la même liste tant que rien ne change, pour que la carte ne
  // recalcule pas ses villes tamponnées à chaque affichage. L'ordre de
  // l'API est gardé : un moment remis revient à sa place.
  const moments = useMemo(
    () => (ownList && hiddenIds.size > 0 ? ownList.filter((moment) => !hiddenIds.has(moment.id)) : ownList),
    [ownList, hiddenIds],
  )

  const isKept = Boolean(user) && keeping?.status === 'kept'
  return {
    user,
    moments,
    status: result.status,
    error: result.error,
    retry: result.retry,
    keptMoment: isKept ? keeping.moment : null,
    keptPlaceId: isKept ? (keeping.keptPlaceId ?? null) : null,
    hideMoment,
    showMoment,
  }
}

// Les moments partagés pour un écran privé (la vue Passeport, sous la
// garde MembersOnly), avec la même forme que useMemberData : { status,
// data, error, retry }. Ne reçoit rien.
// - status : 'success' dès qu'une liste est lue (même pendant une
//   relecture : la dernière liste reste montrée), 'error' si la lecture a
//   échoué sans liste, sinon 'loading' ;
// - un 401 (session expirée) n'est pas montré comme une erreur : il est
//   transmis à la garde MembersOnly, comme le fait useMemberData.
// À l'ouverture de l'écran, si une liste est déjà là, elle est relue une
// fois : un moment supprimé ou gardé ailleurs (détail d'un pays, autre
// onglet) ne reste pas compté. Si la première lecture est en cours, on
// l'attend : elle est déjà fraîche.
export function useMemberMomentsData() {
  const { moments, status, error, retry } = useMemberMoments()
  const onSessionExpired = useSessionExpired()
  // L'état à l'ouverture, lu une seule fois.
  const [statusAtOpen] = useState(status)
  const hasList = moments !== null
  const isExpired = !hasList && status === 'error' && error?.status === 401

  // Relire une fois à l'ouverture, après l'affichage (d'où l'effet) :
  // relancer une lecture change un état du fournisseur.
  useEffect(() => {
    if (statusAtOpen === 'success') retry()
  }, [statusAtOpen, retry])

  // Prévenir la garde change son état : dans un effet, jamais pendant le
  // calcul de l'écran (même règle que useMemberData).
  useEffect(() => {
    if (isExpired) onSessionExpired()
  }, [isExpired, onSessionExpired])

  if (hasList) return { status: 'success', data: moments, error: null, retry }
  if (status === 'error' && !isExpired) return { status: 'error', data: null, error, retry }
  return { status: 'loading', data: null, error: null, retry }
}
