// Rôle : l'écran Lecteur (maquettes 06 et 07, ELS-25, ELS-26), à l'adresse
// /lecteur. Il montre la radio en cours du lecteur commun : station, lieu
// et heure locale, titre en cours et son âge (ou « Titre indisponible »),
// lecture et pause, radio suivante, garder ce moment. Flux en panne : la
// cause en mots simples, « Réessayer » et « Radio suivante ». Son bloqué
// par le navigateur : un bouton pour relancer.
//
// Sur ordinateur, cet écran n'existe plus (ELS-86, ADR-0021) : /lecteur
// ramène à /lieux, et le bandeau de lecture (PlayerBar.jsx) porte tout ce
// qu'il montre, avec les mêmes composants (titre, problèmes, lieu et
// heure, « Garder ce moment »). Il reste l'écran du téléphone.
//
// Hors périmètre : « Signaler » (C8), « Chercher ce titre » (F12) et le
// guide du lieu (ELS-27).
import { Link } from 'react-router'
import { Icon } from '../components/Icon.jsx'
import { KeepMomentPanel } from '../components/KeepMomentPanel.jsx'
import { NowPlayingTitle } from '../components/NowPlayingTitle.jsx'
import { PixelFlag, WorldMap } from '../components/PixelArt.jsx'
import { SoundBlocked, StreamFailure } from '../components/PlayerProblems.jsx'
import { StationPlace } from '../components/StationPlace.jsx'
import { STATUS_TEXT, isSoundOn, toggleLabel, usePlayer } from '../player/player-context.js'
import { useKeepMoment } from '../player/use-keep-moment.js'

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
