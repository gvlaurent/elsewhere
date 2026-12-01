// Rôle : crochet React de « Garder ce moment » (ELS-26, F5, maquettes 06 et
// 08). Il prépare le moment (station, thème d'entrée, titre vu), l'envoie
// à l'API si un membre est connecté, ou le garde en attente le temps que
// le visiteur crée son compte ou se connecte. Dès qu'un membre est
// connecté, le moment en attente est envoyé sans ressaisie, puis effacé
// (ADR-0011).
import { useCallback, useEffect, useRef, useState } from 'react'
import { keepMoment } from '../api/moments-api.js'
import { useAuth } from '../auth/auth-context.js'
import { localDateTimeAt } from '../time/local-time.js'
import { clearPendingMoment, readPendingMoment, savePendingMoment } from './pending-moment.js'

// Ne reçoit rien. Renvoie { status, moment, message, retryable, stored,
// keptPlaceId, keep, retry } :
// - status : 'idle', 'sending', 'kept' (gardé), 'needs-account' (compte
//   demandé) ou 'error' ;
// - moment : le moment concerné ({ stationId, stationName, placeId,
//   placeName, countryCode, localTime, themeSlug, seenTitle }) ; placeId,
//   countryCode et localTime (l'heure sur place au toucher) ne sont jamais
//   envoyés à l'API (moments-api.js ne prend que stationId, themeSlug,
//   seenTitle) : ils servent à la carte et aux tampons (ELS-100, ELS-103,
//   ELS-116) ;
// - keptPlaceId : l'identifiant du lieu du moment qui vient d'être gardé
//   (status 'kept'), ou null. Sert à la carte, qui passe cette ville en
//   pointillé (ELS-98, ELS-100) ;
// - message, retryable : le message d'erreur, et si « Réessayer » a un sens ;
// - stored : false si le navigateur a refusé de retenir le moment en attente ;
// - keep({ station, entry, title }) : à appeler au toucher du bouton ;
// - retry() : renvoie le même moment après une erreur.
export function useKeepMoment() {
  const { user, isLoading } = useAuth()
  const [state, setState] = useState({ status: 'idle' })
  // Un seul envoi à la fois. Une référence, et non un état : elle change
  // sans redessiner, et elle survit au double montage de StrictMode (sinon
  // le moment en attente partirait deux fois).
  const sendingRef = useRef(false)

  // Envoie un moment. Reçoit le moment. L'état ne change qu'à l'arrivée de
  // la réponse (dans les fonctions passées à then) : « Enregistrement… »
  // est affiché par l'appelant quand l'auditeur touche un bouton, pas par
  // l'envoi automatique du moment en attente à l'ouverture de l'écran.
  const send = useCallback((moment) => {
    if (sendingRef.current) return
    sendingRef.current = true
    // Asynchrone : la réponse arrive plus tard ; then range le résultat,
    // finally libère l'envoi suivant, que la réponse soit bonne ou non.
    keepMoment(moment)
      .then(
        () => {
          clearPendingMoment()
          setState({ status: 'kept', moment })
        },
        (error) => setState(failedState(moment, error)),
      )
      .finally(() => {
        sendingRef.current = false
      })
  }, [])

  // Après l'inscription ou la connexion, l'écran du lecteur s'ouvre : on
  // envoie alors le moment en attente, sans que le membre ressaisisse rien.
  useEffect(() => {
    if (isLoading || !user) return
    const pending = readPendingMoment()
    if (pending) send(pending)
  }, [user, isLoading, send])

  // Reçoit la station en cours, la liste d'entrée et le titre affiché à
  // l'écran au moment du toucher (null si « titre non transmis par la radio »).
  const keep = useCallback(
    ({ station, entry, title }) => {
      const moment = {
        stationId: station.id,
        stationName: station.name,
        // Le lieu (ELS-100) : null quand on l'ignore (page d'un thème).
        placeId: station.placeId ?? null,
        placeName: station.placeName ?? null,
        // Pour le tampon du visiteur (ELS-103) : le pays et l'heure sur
        // place au toucher. Jamais envoyés à l'API (keepMoment ne les lit
        // pas).
        countryCode: station.countryCode ?? null,
        localTime: localDateTimeAt(station.timezone, new Date()),
        // Le thème d'entrée, posé par la liste d'entrée (entry-list.js) : la
        // page d'un thème, ou le thème choisi dans le filtre de la page
        // Lieux au lancement de la radio (ELS-87, ADR-0021). Sinon, aucun.
        themeSlug: entry?.themeSlug ?? null,
        // Jamais de faux titre : on envoie le titre affiché, et le serveur
        // ne le garde que s'il est égal au titre frais qu'il lit lui-même.
        seenTitle: title ?? null,
      }
      if (!user) {
        const stored = savePendingMoment(moment)
        setState({ status: 'needs-account', moment, stored })
        return
      }
      setState({ status: 'sending', moment })
      send(moment)
    },
    [user, send],
  )

  const retry = useCallback(() => {
    if (!state.moment) return
    setState({ status: 'sending', moment: state.moment })
    send(state.moment)
  }, [state.moment, send])

  const keptPlaceId = state.status === 'kept' ? (state.moment.placeId ?? null) : null
  return { ...state, keptPlaceId, keep, retry }
}

// Décide quoi faire d'un envoi refusé. Reçoit le moment et l'erreur (une
// ApiError) ; garde ou oublie le moment en attente, et renvoie le nouvel
// état du crochet.
function failedState(moment, error) {
  if (error.status === 401) {
    // Session expirée entre-temps : on revient au parcours sans compte.
    const stored = savePendingMoment(moment)
    return { status: 'needs-account', moment, stored }
  }
  // Réseau coupé ou serveur en panne : le moment reste en attente et
  // « Réessayer » le renvoie. Un refus de l'API (station masquée, 404) ne
  // changera pas en réessayant : on l'oublie.
  const retryable = error.status === 0 || error.status >= 500
  if (!retryable) clearPendingMoment()
  return { status: 'error', moment, message: error.message, retryable }
}
