// Rôle : crochet React du titre en cours (ELS-25). Pendant la lecture
// seulement, il demande le titre à l'API dès le début, puis toutes les
// 30 secondes ; il s'arrête à la pause, au changement de radio et quand le
// lecteur disparaît (ADR-0011). Le son, lui, ne passe jamais par l'API.
//
// Jamais de faux titre : un appel en échec donne « titre non transmis par la radio »,
// jamais l'ancien titre ; une autre radio ne montre jamais le titre de la
// précédente.
import { useEffect, useState } from 'react'
import { getNowPlaying } from '../api/stations-api.js'

export const NOW_PLAYING_INTERVAL_MS = 30_000

// Appel en échec : pas de titre, et failed dit que c'est l'appel qui a
// échoué (réseau, serveur), pas la radio qui n'a pas de titre lisible.
const CALL_FAILED = { title: null, readAt: null, failed: true }

// Reçoit l'identifiant de la station en cours (ou null) et active : true
// pendant la lecture. Renvoie { title, readAt } (title null = « titre non
// transmis par la radio » ; failed: true en plus si l'appel a échoué), ou null
// tant qu'aucune réponse n'est arrivée pour cette station, ou quand la
// radio ne joue pas.
export function useNowPlaying(stationId, active) {
  // La réponse est rangée avec la station qu'elle concerne : on ne la
  // montre que pour cette station-là.
  const [answer, setAnswer] = useState(null)

  useEffect(() => {
    if (!active || stationId == null) return undefined

    // Asynchrone : une réponse peut arriver après la pause ou le changement
    // de radio. « cancelled » l'écarte alors, pour ne jamais afficher un
    // titre qui ne correspond plus à ce qu'on entend.
    let cancelled = false
    async function read() {
      let nowPlaying
      try {
        nowPlaying = await getNowPlaying(stationId)
      } catch {
        nowPlaying = CALL_FAILED
      }
      if (!cancelled) setAnswer({ stationId, nowPlaying })
    }

    read()
    const timer = setInterval(read, NOW_PLAYING_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
      // On oublie le titre : à la reprise, il sera redemandé plutôt que de
      // montrer un titre peut-être vieux de plusieurs minutes.
      setAnswer(null)
    }
  }, [stationId, active])

  if (!active || answer?.stationId !== stationId) return null
  return answer.nowPlaying
}
