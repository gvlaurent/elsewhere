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
import { PixelFlag, WorldMap } from '../components/PixelArt.jsx'
import { STATUS_TEXT, isSoundOn, toggleLabel, usePlayer } from '../player/player-context.js'
import { useKeepMoment } from '../player/use-keep-moment.js'
import { formatLocalTime } from '../time/local-time.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { formatPlace } from './place-text.js'

// La cause d'une panne, en mots simples (maquette 07).
const FAILURE_TEXT = {
  timeout: 'Aucun son n’est arrivé au bout de 10 secondes : la radio est peut-être hors ligne pour l’instant.',
  network: 'La connexion à cette radio a été coupée. Vérifiez votre connexion, ou essayez une autre radio.',
  decode: 'Le son de cette radio est arrivé abîmé : votre navigateur n’a pas pu le lire.',
  unsupported: 'Cette radio n’émet pas en ce moment, ou votre navigateur ne sait pas lire son flux.',
}

// Ne reçoit rien. Renvoie l'écran du lecteur, ou un message et un lien vers
// les lieux quand aucune radio n'est en cours. Sur ordinateur (ELS-79), la
// carte du monde et la carte de la station passent à gauche, le titre, les
// commandes et « Garder ce moment » à droite (player-layout, index.css),
// dans l'ordre du téléphone ; sur téléphone, les enveloppes ne changent rien.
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

  const isOn = isSoundOn(status)
  return (
    <>
      {/* Retour à l'écran d'où l'on a lancé la radio : « ← Dakar ». */}
      {entry && (
        <Link className="back-link back-link--anchor" to={entry.path}>
          <Icon name="back" />
          {entry.name}
        </Link>
      )}
      {/* Habillage du prototype (ecran_2, ELS-78) : la carte du monde en
          pixels, puis la carte blanche de la station. Sa vignette est le
          drapeau en pixels de son pays (l'antenne si le pays n'a pas de
          drapeau dessiné), jamais une image inventée du lieu. */}
      <div className="player-layout">
        <div className="player-layout__visual">
          <WorldMap className="world-map--player" />
          <div className="station-card">
            <div className="station-card__art">
              <PixelFlag countryCode={station.countryCode} size={72} />
            </div>
            <header className="screen-header station-card__text">
              <h1>{station.name}</h1>
              <StationPlace station={station} />
              <SoundWave />
            </header>
          </div>
        </div>
        <div className="player-layout__panel">
          {status === 'error' && <StreamFailure player={player} />}
          {status === 'blocked' && <SoundBlocked player={player} />}

          <NowPlayingTitle nowPlaying={player.nowPlaying} isPlaying={status === 'playing'} />

          <div className="player-controls">
            {/* Le son ne démarre qu'au toucher de ce bouton (ELS-65). Pendant
                l'écoute, il prend la lueur pulsée du prototype (is-playing). */}
            <button
              type="button"
              className={status === 'playing' ? 'player-toggle is-playing' : 'player-toggle'}
              aria-label={toggleLabel(station.name, isOn)}
              onClick={isOn ? player.pause : player.resume}
            >
              <Icon name={isOn ? 'pause' : 'play'} size={36} />
            </button>
            {player.nextInEntry && (
              <button type="button" className="player-next" onClick={player.next}>
                <span className="player-next__circle">
                  <Icon name="next" size={24} />
                </span>
                Radio suivante
              </button>
            )}
          </div>
          {/* L'état écrit en toutes lettres et annoncé (table commune). */}
          <p role="status" className="player-state">
            {STATUS_TEXT[status] ?? ''}
          </p>

          <KeepMomentPanel
            keeping={keeping}
            onKeep={() => keeping.keep({ station, entry, title: player.nowPlaying?.title ?? null })}
          />
        </div>
      </div>
    </>
  )
}

// « Dakar, Sénégal · 21 h 58 heure locale ». Reçoit la station en cours ;
// l'heure avance chaque minute (time/).
function StationPlace({ station }) {
  const now = useCurrentMinute()
  const place = formatPlace(station)
  const time = station.timezone ? formatLocalTime(station.timezone, now) : null
  return <p className="lead">{time ? `${place} · ${time} heure locale` : place}</p>
}

// La petite forme d'onde de la carte de la station (prototype, ecran_2).
// Décorative et immobile, comme dans le prototype : une forme qui bouge
// ferait croire à un vrai niveau sonore. L'état de la lecture est écrit en
// toutes lettres sous les boutons. Ne reçoit rien ; renvoie les barres, de
// hauteurs fixes (WAVE_HEIGHTS).
function SoundWave() {
  return (
    <span className="sound-wave" aria-hidden="true">
      {WAVE_HEIGHTS.map((height, index) => (
        <span key={index} className={`sound-wave__bar sound-wave__bar--${height}`} />
      ))}
    </span>
  )
}

// Hauteurs des barres de SoundWave, de 1 à 4 (classes de index.css).
const WAVE_HEIGHTS = [1, 2, 3, 2, 4, 3, 1, 2, 4, 3, 2, 1, 3, 4, 2, 1, 2, 3, 1, 2]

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
