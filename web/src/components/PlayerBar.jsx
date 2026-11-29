// Rôle : le bandeau de lecture de la version ordinateur (ELS-86,
// ADR-0021), fixé en bas de l'écran, sur toute la largeur. Sur ordinateur,
// la page Lieux est l'écran unique : il n'y a plus d'écran Lecteur, et ce
// bandeau porte tout ce que celui-ci montre sur téléphone :
//
//   [drapeau] Cool FM            ♪ Fela Kuti - Zombie     (⏸) (⏭) En direct   [Garder ce moment]
//             Lagos, Nigeria ·   Titre relevé il y a
//             21 h 58 heure…     2 minutes
//
// Les messages qui ne tiennent pas dans sa hauteur (panne du flux, son
// bloqué, invitation à créer un compte, erreur d'enregistrement) s'ouvrent
// au-dessus de lui, par le CSS (index.css, bloc « Bandeau de lecture ») :
// ils restent dans le bandeau pour l'ordre de lecture et de la touche Tab.
//
// Aucune règle n'est recopiée : le titre (NowPlayingTitle, jamais de faux
// titre), les textes de l'état (STATUS_TEXT), les problèmes
// (PlayerProblems), le lieu et l'heure (StationPlace) et « Garder ce
// moment » (useKeepMoment, KeepMomentPanel) sont ceux de l'écran Lecteur.
//
// Il garde la classe mini-player : les règles de mise en page qui laissent
// sa place au bandeau (bas du contenu, bas du menu, hauteur de la carte)
// le reconnaissent ainsi, comme le mini-lecteur qu'il remplace sur
// ordinateur (ADR-0016).
import { STATUS_TEXT, isSoundOn, toggleLabel, usePlayer } from '../player/player-context.js'
import { useKeepMoment } from '../player/use-keep-moment.js'
import { Icon } from './Icon.jsx'
import { KeepMomentPanel } from './KeepMomentPanel.jsx'
import { NowPlayingTitle } from './NowPlayingTitle.jsx'
import { PixelFlag } from './PixelArt.jsx'
import { SoundBlocked, StreamFailure } from './PlayerProblems.jsx'
import { StationPlace } from './StationPlace.jsx'

// Ne reçoit rien. Renvoie le bandeau, ou rien s'il n'y a ni radio ni
// moment à confirmer.
export function PlayerBar() {
  const player = usePlayer()
  // Toujours appelé, même sans radio : comme l'écran Lecteur, le bandeau
  // envoie et confirme un moment en attente au retour de l'inscription ou
  // de la connexion (ADR-0011). C'est le seul endroit qui l'appelle sur
  // ordinateur : l'écran Lecteur n'y est jamais affiché (sinon le moment en
  // attente pourrait partir deux fois).
  const keeping = useKeepMoment()
  const { station, entry, status } = player

  if (!station) {
    // Page rechargée après l'inscription : plus de radio en cours, mais le
    // moment en attente est envoyé ; sa confirmation reste visible.
    if (keeping.status === 'idle') return null
    return (
      <section className="mini-player player-bar player-bar--moment" aria-label="Bandeau de lecture">
        <div className="player-bar__keep">
          <KeepMomentPanel keeping={keeping} onKeep={null} canDismiss />
        </div>
      </section>
    )
  }

  const isOn = isSoundOn(status)
  return (
    <section className="mini-player player-bar" aria-label="Bandeau de lecture">
      {/* Les problèmes du flux, au-dessus du bandeau, en premier dans
          l'ordre de lecture : on lit l'alerte avant les commandes. */}
      {status === 'error' && <StreamFailure player={player} />}
      {status === 'blocked' && <SoundBlocked player={player} />}

      <span className="player-bar__flag">
        <PixelFlag countryCode={station.countryCode} size={48} />
      </span>
      <div className="player-bar__station">
        <p className="player-bar__name">{station.name}</p>
        <StationPlace station={station} className="player-bar__place" />
      </div>

      <div className="player-bar__title">
        <NowPlayingTitle nowPlaying={player.nowPlaying} isPlaying={status === 'playing'} />
      </div>

      <div className="player-bar__controls">
        {/* Le son ne démarre qu'au clic sur ce bouton (ELS-65). Après une
            panne ou un son bloqué, il relance le flux. */}
        <button
          type="button"
          className="play-button"
          aria-label={toggleLabel(station.name, isOn)}
          onClick={isOn ? player.pause : player.resume}
        >
          <Icon name={isOn ? 'pause' : 'play'} size={22} />
        </button>
        {/* Seulement s'il y a une autre radio dans la liste d'entrée (le
            lieu, ou le lieu et le thème choisis), comme sur l'écran
            Lecteur. Son nom est écrit dans aria-label. */}
        {player.nextInEntry && (
          <button type="button" className="mini-player__next" aria-label="Radio suivante" onClick={player.next}>
            <Icon name="next" size={22} />
          </button>
        )}
        {/* L'état écrit en toutes lettres et annoncé : le seul role="status"
            de l'état du lecteur dans la page. */}
        <p role="status" className="player-bar__state">
          {STATUS_TEXT[status] ?? ''}
        </p>
      </div>

      <div className="player-bar__keep">
        {/* canDismiss : l'invitation et l'erreur s'ouvrent en bulle
            au-dessus du bandeau, et couvrent une partie de la page. */}
        <KeepMomentPanel
          keeping={keeping}
          canDismiss
          onKeep={() => keeping.keep({ station, entry, title: player.nowPlaying?.title ?? null })}
        />
      </div>
    </section>
  )
}
