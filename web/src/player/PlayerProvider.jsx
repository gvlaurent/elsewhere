// Rôle : le lecteur audio d'Elsewhere (ELS-25, ELS-65, ADR-0011). Il garde
// l'état partagé par toute l'interface (voir player-context.js) et possède
// le seul élément <audio> de l'application. Placé dans Layout, il reste en
// place quand on change d'écran : la radio continue de jouer.
//
// Le son ne passe jamais par l'API : l'élément <audio> lit directement le
// flux HTTPS de la station. L'API ne sert qu'au titre en cours.
//
// Détection de panne : une erreur de l'élément <audio>, ou aucun son au
// bout de STALL_TIMEOUT_MS. Le son bloqué par le navigateur (règle des
// navigateurs mobiles contre la lecture automatique) est un état à part :
// la station marche, il faut seulement un nouveau toucher.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { nextStation } from './entry-list.js'
import { updateMediaSession } from './media-session.js'
import { PlayerContext } from './player-context.js'
import { useNowPlaying } from './use-now-playing.js'

// Délai sans son au-delà duquel le flux est déclaré en panne.
export const STALL_TIMEOUT_MS = 10_000

// Les codes d'erreur de l'élément <audio> (MediaError), traduits en causes.
const MEDIA_ERROR_CAUSES = { 2: 'network', 3: 'decode', 4: 'unsupported' }

// Reçoit les composants enfants (les écrans, le mini-lecteur, les
// onglets) ; les affiche dans le contexte du lecteur, avec l'élément audio.
export function PlayerProvider({ children }) {
  const audioRef = useRef(null)
  const [station, setStation] = useState(null)
  const [entry, setEntry] = useState(null)
  const [status, setStatus] = useState('idle')
  const [failure, setFailure] = useState(null)
  // Vrai tant qu'un flux est branché sur l'élément audio. Les événements de
  // l'élément qui arrivent après un arrêt (il en reste parfois dans la file
  // du navigateur) sont ignorés.
  const streamActiveRef = useRef(false)
  const stallTimerRef = useRef(null)

  const nowPlaying = useNowPlaying(station?.id ?? null, status === 'playing')

  const clearStallTimer = useCallback(() => {
    clearTimeout(stallTimerRef.current)
    stallTimerRef.current = null
  }, [])

  // Débranche le flux : l'élément arrête de télécharger le son. Sans cela,
  // une radio en pause continuerait de consommer les données du téléphone.
  const detachStream = useCallback(() => {
    const audio = audioRef.current
    streamActiveRef.current = false
    clearStallTimer()
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }, [clearStallTimer])

  // Déclare le flux en panne. Reçoit la cause.
  const fail = useCallback(
    (cause) => {
      detachStream()
      setFailure(cause)
      setStatus('error')
    },
    [detachStream],
  )

  // Lance (ou relance) le délai au-delà duquel « pas de son » veut dire
  // « en panne ». Annulé dès que le son arrive (événement playing).
  const armStallTimer = useCallback(() => {
    clearStallTimer()
    stallTimerRef.current = setTimeout(() => fail('timeout'), STALL_TIMEOUT_MS)
  }, [clearStallTimer, fail])

  // Branche le flux d'une station et lance la lecture. Reçoit la station.
  // Doit être appelé pendant le toucher ou le clic : les navigateurs
  // mobiles n'autorisent play() que pendant un geste de l'auditeur.
  const startStream = useCallback(
    (target) => {
      const audio = audioRef.current
      setFailure(null)
      setStatus('loading')
      streamActiveRef.current = true
      // Une radio en direct : on rebranche toujours le flux (même pour
      // reprendre après une pause), pour entendre le direct et non un
      // morceau resté en mémoire.
      audio.src = target.streamUrl
      armStallTimer()
      // Asynchrone : play() renvoie une promesse, rejetée si le navigateur
      // refuse de jouer. Elle est lancée ici, pendant le geste, sans await.
      Promise.resolve(audio.play()).catch((error) => {
        // Le flux a déjà été remplacé ou arrêté : ce refus ne compte plus.
        if (!streamActiveRef.current || audio.getAttribute('src') !== target.streamUrl) return
        // AbortError : play() interrompu par un nouveau flux, rien à dire.
        if (error?.name === 'AbortError') return
        if (error?.name === 'NotAllowedError') {
          // Son bloqué par le navigateur : la station n'est pas en panne.
          detachStream()
          setStatus('blocked')
          return
        }
        fail('unsupported')
      })
    },
    [armStallTimer, detachStream, fail],
  )

  // Joue une station. Reçoit la station et la liste d'entrée de l'écran
  // d'où on la lance (lieu ou thème).
  const play = useCallback(
    (target, targetEntry) => {
      setStation(target)
      setEntry(targetEntry)
      startStream(target)
    },
    [startStream],
  )

  // Met la radio en pause : bouton pause, mini-lecteur ou écran verrouillé.
  // Ne reçoit rien, ne renvoie rien. Le flux est débranché, pas seulement
  // arrêté : une radio en direct n'a pas de « suite » à garder, et le
  // téléphone ne télécharge plus rien ; la reprise rebranche le direct.
  const pause = useCallback(() => {
    detachStream()
    setStatus('paused')
  }, [detachStream])

  // Reprend la station en cours : après une pause, une panne (« Réessayer »)
  // ou un son bloqué (« Relancer le son »).
  const resume = useCallback(() => {
    if (station) startStream(station)
  }, [station, startStream])

  const nextInEntry = station && entry ? nextStation(entry.stations, station.id) : null

  // Passe à la radio suivante de la liste d'entrée, jamais à une autre.
  const next = useCallback(() => {
    if (nextInEntry) play(nextInEntry, entry)
  }, [nextInEntry, entry, play])

  // Événement « playing » de l'élément audio : le son est arrivé. Existe
  // pour passer l'état à « lecture » (ce qui lance le sondage du titre) et
  // annuler le délai de panne. Ne reçoit rien d'utile (l'événement), ne
  // renvoie rien. Ignoré si le flux a été débranché entre-temps.
  function handlePlaying() {
    if (!streamActiveRef.current) return
    clearStallTimer()
    setStatus('playing')
  }

  // Le son s'interrompt faute de données (réseau faible) : on relance le
  // délai ; si le son ne revient pas à temps, la radio est déclarée en panne.
  // On n'écoute pas « stalled » : sur un flux en direct, il arrive alors que
  // le son joue encore très bien, et ferait croire à une panne.
  function handleWaiting() {
    if (streamActiveRef.current) armStallTimer()
  }

  // Événement « error » de l'élément audio : le flux n'a pas pu être lu.
  // Existe pour déclarer la panne avec sa cause, tirée du code de l'erreur
  // (MediaError : 2 réseau, 3 son abîmé, 4 flux illisible ; sinon flux
  // illisible). Ne reçoit rien d'utile, ne renvoie rien. Ignoré si le flux
  // a été débranché : retirer la source peut lever une erreur sans panne.
  function handleError() {
    if (!streamActiveRef.current) return
    fail(MEDIA_ERROR_CAUSES[audioRef.current.error?.code] ?? 'unsupported')
  }

  // Un flux en direct ne finit jamais de lui-même : s'il s'arrête, c'est
  // que le serveur de la radio a coupé la connexion.
  function handleEnded() {
    if (streamActiveRef.current) fail('network')
  }

  // Pause venue d'ailleurs que nos boutons : écran verrouillé, casque,
  // appel entrant. On le reflète dans l'écran. La vérification de
  // audio.paused écarte une pause passagère pendant un changement de flux.
  function handlePause() {
    if (streamActiveRef.current && audioRef.current.paused) {
      detachStream()
      setStatus('paused')
    }
  }

  // Au démontage, aucun délai ne doit rester programmé.
  useEffect(() => clearStallTimer, [clearStallTimer])

  // Media Session (ELS-65) : la radio sur l'écran verrouillé, et ses
  // boutons. Vérifie que le navigateur l'a avant de s'en servir.
  const title = nowPlaying?.title ?? null
  useEffect(() => {
    const session = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined
    const Metadata = typeof MediaMetadata === 'function' ? MediaMetadata : undefined
    updateMediaSession(session, Metadata, {
      station,
      title,
      status,
      actions: { play: resume, pause, next: nextInEntry ? next : null },
    })
  }, [station, title, status, resume, pause, next, nextInEntry])

  const value = useMemo(
    () => ({ station, entry, status, failure, nowPlaying, nextInEntry, play, pause, resume, next }),
    [station, entry, status, failure, nowPlaying, nextInEntry, play, pause, resume, next],
  )

  return (
    <PlayerContext.Provider value={value}>
      {children}
      {/* Le seul élément audio de l'application. Sans « controls », il ne
          s'affiche pas : ce sont nos boutons qui le pilotent. preload="none" :
          rien n'est téléchargé avant un geste de l'auditeur. */}
      <audio
        ref={audioRef}
        preload="none"
        onPlaying={handlePlaying}
        onWaiting={handleWaiting}
        onError={handleError}
        onEnded={handleEnded}
        onPause={handlePause}
      />
    </PlayerContext.Provider>
  )
}
