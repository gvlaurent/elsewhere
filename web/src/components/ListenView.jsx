// Rôle : la vue Écoute de la colonne passeport, sur ordinateur (ELS-97,
// refonte Atlas), à l'adresse /lieux (« / » garde l'écran d'entrée
// jusqu'à ELS-101). Elle porte tout le lecteur, que portait avant le
// bandeau de lecture du bas (ELS-86, ADR-0021) :
//
//   [drapeau] Lagos                ← la ville en grand
//             Nigeria, 22 h 58     ← le pays et l'heure locale
//   Cool FM
//   ♪ Fela Kuti - Zombie           ← titre transmis (jamais de faux titre)
//   (⏸) (⏭)  En direct
//   [Garder ce moment]
//   Tout le passeport
//
// Son nouveau rendu (tampons, « Ailleurs »…) est l'objet d'ELS-100 ; ici,
// seule la forme en colonne change. Aucune règle n'est recopiée : le
// titre (NowPlayingTitle), les textes de l'état (STATUS_TEXT), les
// problèmes du flux (PlayerProblems) et « Garder ce moment »
// (KeepMomentPanel) sont ceux de l'écran Lecteur du téléphone.
//
// « Garder ce moment » vient de KeepMomentProvider (player/), qui
// l'appelle une seule fois et le partage par un contexte React : la vue
// marche ainsi dans n'importe quel conteneur (la colonne de l'ordinateur,
// le futur tiroir du téléphone, ELS-110).
import { Link } from 'react-router'
import { useSharedKeepMoment } from '../player/keep-moment-context.js'
import { STATUS_TEXT, isSoundOn, toggleLabel, usePlayer } from '../player/player-context.js'
import { formatLocalTime } from '../time/local-time.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { Icon } from './Icon.jsx'
import { KeepMomentPanel } from './KeepMomentPanel.jsx'
import { NowPlayingTitle } from './NowPlayingTitle.jsx'
import { PixelFlag } from './PixelArt.jsx'
import { SoundBlocked, StreamFailure } from './PlayerProblems.jsx'

// Ne reçoit rien (le lecteur vient de usePlayer, « Garder ce moment » de
// KeepMomentProvider). Renvoie la vue : le lecteur de la radio en cours, ou une
// invitation à choisir une ville sur la carte s'il n'y en a pas.
export function ListenView() {
  const player = usePlayer()
  const keeping = useSharedKeepMoment()
  const now = useCurrentMinute()

  return (
    <section className="listen-view" aria-label="En écoute">
      {/* Le titre de la vue, lu par le lecteur d'écran mais pas dessiné :
          la ville en grand (h2) le montre déjà. Chaque vue a ainsi un seul
          <h1>, comme les autres écrans. */}
      <h1 className="visually-hidden">En écoute</h1>
      {player.station ? (
        <NowListening player={player} keeping={keeping} now={now} />
      ) : (
        <>
          <p className="listen-view__empty">Choisis une ville sur la carte pour l’écouter.</p>
          {/* Page rechargée après l'inscription : plus de radio en cours,
              mais la confirmation du moment en attente reste visible. */}
          <KeepMomentPanel keeping={keeping} onKeep={null} />
        </>
      )}
      <p className="listen-view__more">
        <Link to="/passeport">Tout le passeport</Link>
      </p>
    </section>
  )
}

// La radio en cours. Reçoit le lecteur (usePlayer), « Garder ce moment »
// (keeping) et l'heure actuelle, à la minute (now). Renvoie le lecteur en
// colonne. Composant à part entière, défini hors de ListenView : sinon
// React le recréerait à chaque affichage, et le bouton pause perdrait le
// focus du clavier.
function NowListening({ player, keeping, now }) {
  const { station, entry, status } = player
  const isOn = isSoundOn(status)
  const time = station.timezone ? formatLocalTime(station.timezone, now) : null
  return (
    <>
      {/* Les problèmes du flux d'abord : on lit l'alerte avant les
          commandes. */}
      {status === 'error' && <StreamFailure player={player} />}
      {status === 'blocked' && <SoundBlocked player={player} />}

      <div className="listen-view__place">
        <span className="listen-view__flag">
          <PixelFlag countryCode={station.countryCode} size={48} />
        </span>
        <div>
          <h2 className="listen-view__city">{station.placeName}</h2>
          <p className="listen-view__country">{time ? `${station.countryName}, ${time}` : station.countryName}</p>
        </div>
      </div>
      <p className="listen-view__station">{station.name}</p>
      <NowPlayingTitle nowPlaying={player.nowPlaying} isPlaying={status === 'playing'} />

      <div className="listen-view__controls">
        {/* Le son ne démarre qu'au clic sur ce bouton (ELS-65). Après une
            panne ou un son bloqué, il relance le flux. */}
        <button
          type="button"
          className="listen-view__toggle"
          aria-label={toggleLabel(station.name, isOn)}
          onClick={isOn ? player.pause : player.resume}
        >
          <Icon name={isOn ? 'pause' : 'play'} size={26} />
        </button>
        {/* Seulement s'il y a une autre radio dans la liste d'entrée (le
            lieu, ou le lieu et le thème choisis). */}
        {player.nextInEntry && (
          <button type="button" className="listen-view__next" aria-label="Radio suivante" onClick={player.next}>
            <Icon name="next" size={22} />
          </button>
        )}
        {/* L'état écrit en toutes lettres et annoncé : le seul
            role="status" de l'état du lecteur dans la page. */}
        <p role="status" className="listen-view__state">
          {STATUS_TEXT[status] ?? ''}
        </p>
      </div>

      <KeepMomentPanel
        keeping={keeping}
        onKeep={() => keeping.keep({ station, entry, title: player.nowPlaying?.title ?? null })}
      />
    </>
  )
}
