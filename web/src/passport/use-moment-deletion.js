// Rôle : la suppression d'un moment avec « Annuler » pendant 5 secondes,
// dans la vue Mes moments de la colonne (ELS-104, refonte Atlas).
//
// Pourquoi côté interface : l'API n'a pas de route pour restaurer un
// moment supprimé, et le ticket demande de ne pas en ajouter. On retarde
// donc l'appel DELETE /api/moments/:id (route existante, ELS-20) :
//
//   clic sur la corbeille ─► la ligne disparaît (hideMoment), « Annuler »
//        │                    s'affiche ; rien n'est encore envoyé
//        ├─ « Annuler » ────► la ligne revient (showMoment), aucun appel
//        └─ 5 s plus tard ──► DELETE part ; s'il échoue, la ligne revient
//                             avec un message
//
// Une suppression en attente n'est jamais perdue en silence : elle part
// aussitôt (sans attendre la fin des 5 s) si un autre moment est supprimé,
// si la vue se ferme (autre vue, autre adresse, fenêtre rétrécie vers le
// téléphone) ou si l'onglet se ferme. Dans ce dernier cas, elle part avec
// fetch(..., { keepalive: true }), qui demande au navigateur de finir
// l'envoi après la fermeture de la page.
//
// Limite connue : keepalive est une demande, pas une garantie. Si le
// navigateur est tué (plantage, batterie vide) ou si le réseau est coupé à
// ce moment, le DELETE ne part pas ; le moment est alors toujours là à la
// visite suivante. L'erreur est donc toujours du côté sûr : un moment
// gardé en trop, jamais un moment perdu sans qu'on l'ait voulu.
import { useCallback, useEffect, useRef, useState } from 'react'
import { deleteMoment } from '../api/moments-api.js'
import { useSessionExpired } from '../hooks/use-session-expired.js'
import { useMemberMoments } from './use-member-moments.js'

// Le temps laissé pour « Annuler », en millisecondes.
export const UNDO_DELAY_MS = 5000

// Ne reçoit rien. Renvoie { pending, failure, remove, undo } :
// - pending : le moment dont la suppression attend (« Annuler » visible),
//   ou null ;
// - failure : le message d'une suppression qui a échoué, ou null ;
// - remove(moment) : clic sur la corbeille ;
// - undo() : clic sur « Annuler ».
export function useMomentDeletion() {
  const { hideMoment, showMoment } = useMemberMoments()
  const onSessionExpired = useSessionExpired()
  // La suppression en attente, { moment, timer } ou null, dans une
  // référence : la minuterie, le démontage et l'écouteur de pagehide la
  // lisent hors de l'affichage, toujours à jour.
  const pendingRef = useRef(null)
  const [pending, setPending] = useState(null)
  const [failure, setFailure] = useState(null)

  // Envoie la suppression d'un moment. Reçoit le moment et { keepalive }.
  // Ne renvoie rien : la réponse arrive plus tard (asynchrone), peut-être
  // après la fermeture de la vue ; la liste partagée (showMoment) vit plus
  // haut, dans AtlasShell, et reste donc juste.
  const send = useCallback(
    (moment, { keepalive = false } = {}) => {
      deleteMoment(moment.id, { keepalive }).catch((error) => {
        // 404 : le moment n'existe déjà plus (supprimé depuis un autre
        // onglet). Le but est atteint.
        if (error.status === 404) return
        // Sinon, il existe toujours : la ligne revient, on ne le cache pas.
        showMoment(moment.id)
        // 401 : la session a expiré ; la garde MembersOnly affiche le
        // message de connexion, comme à l'ouverture.
        if (error.status === 401) {
          onSessionExpired()
          return
        }
        setFailure(`Le moment de ${moment.stationName} n’a pas pu être supprimé. ${error.message}`)
      })
    },
    [showMoment, onSessionExpired],
  )

  // Envoie tout de suite la suppression en attente, s'il y en a une. Reçoit
  // { keepalive } (pagehide). La minuterie est arrêtée : jamais deux envois.
  const flush = useCallback(
    (options) => {
      const current = pendingRef.current
      if (!current) return
      pendingRef.current = null
      clearTimeout(current.timer)
      setPending(null)
      send(current.moment, options)
    },
    [send],
  )

  // Clic sur la corbeille. Reçoit le moment. Une suppression déjà en
  // attente part d'abord : une seule à la fois, aucune perdue.
  const remove = useCallback(
    (moment) => {
      flush()
      hideMoment(moment.id)
      setFailure(null)
      const timer = setTimeout(() => flush(), UNDO_DELAY_MS)
      pendingRef.current = { moment, timer }
      setPending(moment)
    },
    [flush, hideMoment],
  )

  // Clic sur « Annuler » : la ligne revient à sa place, rien n'est envoyé.
  const undo = useCallback(() => {
    const current = pendingRef.current
    if (!current) return
    pendingRef.current = null
    clearTimeout(current.timer)
    setPending(null)
    showMoment(current.moment.id)
  }, [showMoment])

  // La dernière version de flush, pour les deux effets ci-dessous, qui ne
  // s'abonnent qu'une fois. Mise à jour après chaque affichage.
  const flushRef = useRef(flush)
  useEffect(() => {
    flushRef.current = flush
  })

  useEffect(() => {
    // L'onglet se ferme (ou la page part dans l'historique) : on envoie
    // maintenant, avec keepalive. pagehide plutôt que unload ou
    // beforeunload : c'est l'événement que les navigateurs (Safari compris)
    // déclenchent de façon fiable, et il ne bloque pas le cache de retour.
    function onPageHide() {
      flushRef.current({ keepalive: true })
    }
    window.addEventListener('pagehide', onPageHide)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      // La vue se ferme (autre vue, autre adresse) : on envoie aussitôt.
      flushRef.current()
    }
  }, [])

  return { pending, failure, remove, undo }
}
