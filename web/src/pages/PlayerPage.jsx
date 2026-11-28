// Rôle : l'écran Lecteur (maquettes 06 et 07, ELS-25, ELS-26), à l'adresse
// /lecteur. Il montre la radio en cours du lecteur commun : station, lieu
// et heure locale, titre en cours et son âge (ou « Titre indisponible »),
// lecture et pause, radio suivante, garder ce moment. Flux en panne : la
// cause en mots simples, « Réessayer » et « Radio suivante ». Son bloqué
// par le navigateur : un bouton pour relancer.
//
// Hors périmètre : « Signaler » (C8), « Chercher ce titre » (F12) et le
// guide du lieu (ELS-27).
import { Link } from 'react-router'
import { Icon } from '../components/Icon.jsx'
import { KeepMomentPanel } from '../components/KeepMomentPanel.jsx'
import { NowPlayingTitle } from '../components/NowPlayingTitle.jsx'
import { usePlayer } from '../player/player-context.js'
import { useKeepMoment } from '../player/use-keep-moment.js'
import { formatLocalTime } from '../time/local-time.js'
import { useCurrentMinute } from '../time/use-current-minute.js'

// La cause d'une panne, en mots simples (maquette 07).
const FAILURE_TEXT = {
  timeout: 'Aucun son n’est arrivé au bout de 10 secondes : la radio est peut-être hors ligne pour l’instant.',
  network: 'La connexion à cette radio a été coupée. Vérifiez votre connexion, ou essayez une autre radio.',
  decode: 'Le son de cette radio est arrivé abîmé : votre navigateur n’a pas pu le lire.',
  unsupported: 'Cette radio n’émet pas en ce moment, ou votre navigateur ne sait pas lire son flux.',
}

// L'état du lecteur, écrit en toutes lettres et annoncé (role="status").
const STATUS_TEXT = {
  loading: 'Connexion à la radio…',
  playing: 'En direct',
  paused: 'En pause',
}

// Ne reçoit rien. Renvoie l'écran du lecteur, ou un message et un lien vers
// les lieux quand aucune radio n'est en cours.
export function PlayerPage() {
  const player = usePlayer()
  // Appelé même sans radio : un moment en attente (retour d'inscription)
  // est envoyé et confirmé ici.
  const keeping = useKeepMoment()
  const { station, entry, status } = player

  if (!station) {
    return (
      <>
        <header className="screen-header">
          <h1>Lecteur</h1>
          <p className="lead">
            Aucune radio en cours. <Link to="/lieux">Choisir un lieu</Link>
          </p>
        </header>
        <KeepMomentPanel keeping={keeping} onKeep={null} />
      </>
    )
  }

  const isOn = status === 'playing' || status === 'loading'
  return (
    <>
      {/* Retour à l'écran d'où l'on a lancé la radio : « ← Dakar ». */}
      {entry && (
        <Link className="back-link back-link--anchor" to={entry.path}>
          <Icon name="back" />
          {entry.name}
        </Link>
      )}
      <div className="player-art" aria-hidden="true">
        <Icon name="radio" size={72} />
      </div>
      <header className="screen-header">
        <h1>{station.name}</h1>
        <StationPlace station={station} />
      </header>

      {status === 'error' && <StreamFailure player={player} />}
      {status === 'blocked' && <SoundBlocked player={player} />}

      <NowPlayingTitle nowPlaying={player.nowPlaying} isPlaying={status === 'playing'} />

      <div className="player-controls">
        {/* Le son ne démarre qu'au toucher de ce bouton (ELS-65). */}
        <button
          type="button"
          className="player-toggle"
          aria-label={isOn ? `Mettre en pause ${station.name}` : `Écouter ${station.name}`}
          onClick={isOn ? player.pause : player.resume}
        >
          <Icon name={isOn ? 'pause' : 'play'} size={36} />
        </button>
        {player.nextInEntry && (
          <button type="button" className="player-next" onClick={player.next}>
            <Icon name="next" size={28} />
            Radio suivante
          </button>
        )}
      </div>
      <p role="status" className="player-state">
        {STATUS_TEXT[status] ?? ''}
      </p>

      <KeepMomentPanel
        keeping={keeping}
        onKeep={() => keeping.keep({ station, entry, title: player.nowPlaying?.title ?? null })}
      />
    </>
  )
}

// « Dakar, Sénégal · 21 h 58 heure locale ». Reçoit la station en cours ;
// l'heure avance chaque minute (time/).
function StationPlace({ station }) {
  const now = useCurrentMinute()
  const place = [station.placeName, station.countryName].filter(Boolean).join(', ')
  const time = station.timezone ? formatLocalTime(station.timezone, now) : null
  return <p className="lead">{time ? `${place} · ${time} heure locale` : place}</p>
}

// Flux en panne (maquette 07). Reçoit l'état du lecteur.
function StreamFailure({ player }) {
  return (
    <div role="alert" className="player-problem">
      <p className="player-problem__title">
        <Icon name="alert" size={20} />
        Cette radio ne répond pas
      </p>
      <p>{FAILURE_TEXT[player.failure] ?? FAILURE_TEXT.unsupported}</p>
      <div className="player-problem__actions">
        <button type="button" className="button-secondary" onClick={player.resume}>
          Réessayer
        </button>
        {player.nextInEntry && (
          <button type="button" className="button-primary" onClick={player.next}>
            Radio suivante{player.entry ? ` ${nextHint(player.entry)}` : ''}
          </button>
        )}
      </div>
    </div>
  )
}

// « de Dakar » ou « du thème Highlife » : d'où vient la radio suivante.
function nextHint(entry) {
  return entry.kind === 'theme' ? `du thème ${entry.name}` : `de ${entry.name}`
}

// Son bloqué par le navigateur (lecture automatique interdite). Reçoit
// l'état du lecteur.
function SoundBlocked({ player }) {
  return (
    <div role="alert" className="player-problem">
      <p className="player-problem__title">
        <Icon name="info" size={20} />
        Votre navigateur a bloqué le son
      </p>
      <p>La radio marche : touchez « Relancer le son » pour l’écouter.</p>
      <div className="player-problem__actions">
        <button type="button" className="button-primary" onClick={player.resume}>
          Relancer le son
        </button>
      </div>
    </div>
  )
}
