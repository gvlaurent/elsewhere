// Rôle : le lecteur audio d'Elsewhere (ELS-25, ELS-65, ADR-0011). Il garde
// l'état partagé par toute l'interface (voir player-context.js) et possède
// le seul élément <audio> de l'application. Placé dans Layout, il reste en
// place quand on change d'écran : la radio continue de jouer.
//
// Le son ne passe jamais par l'API : l'élément <audio> lit directement le
// flux HTTPS de la station. L'API ne sert qu'au titre en cours.
//
// La pause garde la source (ELS-76) : sans source, Chrome sur Android
// considère qu'il n'y a plus de média et retire les commandes de l'écran
// verrouillé. La reprise recharge la source, pour entendre le direct.
// Seuls la panne, le changement de radio et l'arrêt complet la retirent ou
// la remplacent.
//
// Données mobiles pendant une pause : voir pauseStream() plus bas.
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
  // L'état du flux sur l'élément audio : 'off' (débranché), 'active'
  // (branché, on attend ou on entend le son) ou 'paused' (branché, en
  // pause). Les événements de l'élément ne comptent qu'en 'active' : ceux
  // qui arrivent après un arrêt (il en reste parfois dans la file du
  // navigateur) ou pendant une pause ne déclarent jamais de panne.
  const streamRef = useRef('off')
  const stallTimerRef = useRef(null)

  const nowPlaying = useNowPlaying(station?.id ?? null, status === 'playing')

  const clearStallTimer = useCallback(() => {
    clearTimeout(stallTimerRef.current)
    stallTimerRef.current = null
  }, [])

  // Débranche le flux : l'élément arrête de télécharger le son. Sert à la
  // panne, au son bloqué et à l'arrêt complet, jamais à la pause (ELS-76).
  // Ne reçoit rien, ne renvoie rien.
  const detachStream = useCallback(() => {
    const audio = audioRef.current
    streamRef.current = 'off'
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
      streamRef.current = 'active'
      // Une radio en direct : on recharge toujours le flux (même pour
      // reprendre après une pause, où la source est restée branchée), pour
      // entendre le direct et non la suite gardée en mémoire. load() jette
      // ce que l'élément avait reçu et rouvre la connexion au flux.
      audio.src = target.streamUrl
      audio.load()
      armStallTimer()
      // Asynchrone : play() renvoie une promesse, rejetée si le navigateur
      // refuse de jouer. Elle est lancée ici, pendant le geste, sans await.
      Promise.resolve(audio.play()).catch((error) => {
        // Le flux a déjà été remplacé ou arrêté : ce refus ne compte plus.
        if (streamRef.current !== 'active' || audio.getAttribute('src') !== target.streamUrl) return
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

  // Passe le flux en pause, sans retirer la source (ELS-76) : Chrome sur
  // Android garde ainsi la radio et ses boutons sur l'écran verrouillé.
  // Le délai de panne est annulé. Ne reçoit rien, ne renvoie rien.
  //
  // Données mobiles : la source restant branchée, le navigateur peut garder
  // la connexion au flux ouverte un moment. Il arrête de lire le son, mais
  // remplit encore sa mémoire tampon (quelques secondes à quelques minutes
  // de son, selon le navigateur), puis le réseau ralentit l'envoi ; beaucoup
  // de serveurs de radio (Icecast) coupent alors l'auditeur qui ne lit plus.
  // Le coût attendu est donc borné : de l'ordre de quelques mégaoctets par
  // pause (un flux à 128 kbit/s pèse environ 1 Mo par minute), à vérifier
  // sur un vrai téléphone. La coupure côté serveur arrive en 'error' ou
  // 'ended', ignorés pendant la pause ; la reprise rouvre la connexion.
  const pauseStream = useCallback(() => {
    streamRef.current = 'paused'
    clearStallTimer()
    audioRef.current.pause()
    setStatus('paused')
  }, [clearStallTimer])

  // Met la radio en pause : bouton pause, mini-lecteur ou écran verrouillé
  // (Media Session). Ne reçoit rien, ne renvoie rien. La reprise recharge
  // le direct (voir startStream).
  const pause = useCallback(() => {
    if (streamRef.current === 'active') pauseStream()
  }, [pauseStream])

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
    if (streamRef.current !== 'active') return
    clearStallTimer()
    setStatus('playing')
  }

  // Le son s'interrompt faute de données (réseau faible) : on relance le
  // délai ; si le son ne revient pas à temps, la radio est déclarée en panne.
  // On n'écoute pas « stalled » : sur un flux en direct, il arrive alors que
  // le son joue encore très bien, et ferait croire à une panne.
  function handleWaiting() {
    if (streamRef.current === 'active') armStallTimer()
  }

  // Événement « error » de l'élément audio : le flux n'a pas pu être lu.
  // Existe pour déclarer la panne avec sa cause, tirée du code de l'erreur
  // (MediaError : 2 réseau, 3 son abîmé, 4 flux illisible ; sinon flux
  // illisible). Ne reçoit rien d'utile, ne renvoie rien. Ignoré si le flux
  // a été débranché (retirer la source peut lever une erreur sans panne) ou
  // mis en pause (le serveur de la radio peut couper un auditeur qui ne lit
  // plus : la reprise rouvrira la connexion).
  function handleError() {
    if (streamRef.current !== 'active') return
    fail(MEDIA_ERROR_CAUSES[audioRef.current.error?.code] ?? 'unsupported')
  }

  // Un flux en direct ne finit jamais de lui-même : s'il s'arrête, c'est
  // que le serveur de la radio a coupé la connexion. Ignoré en pause, pour
  // la même raison que handleError.
  function handleEnded() {
    if (streamRef.current === 'active') fail('network')
  }

  // Pause venue d'ailleurs que nos boutons : écran verrouillé, casque,
  // appel entrant. On le reflète dans l'écran, en gardant la source comme
  // pour nos boutons (ELS-76). La vérification de audio.paused écarte une
  // pause passagère pendant un changement de flux. Une pause déjà prise
  // par nos boutons arrive ici en 'paused' : rien à refaire.
  function handlePause() {
    if (streamRef.current === 'active' && audioRef.current.paused) pauseStream()
  }

  // Arrêt complet : le lecteur disparaît (démontage). Aucun délai ne doit
  // rester programmé, et la source est retirée, pour qu'un élément sorti
  // de la page ne garde pas la connexion au flux, même s'il était en pause.
  useEffect(() => {
    // L'élément est gardé ici : au démontage, audioRef.current vaut déjà null.
    const audio = audioRef.current
    return () => {
      streamRef.current = 'off'
      clearStallTimer()
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
  }, [clearStallTimer])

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
