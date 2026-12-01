// Rôle : la vue Écoute du passeport (refonte Atlas), en haut de la colonne
// sur ordinateur, à l'adresse /lieux (« / » garde l'écran d'entrée
// jusqu'à ELS-101). ELS-97 l'a posée dans la colonne ; ELS-100 lui donne
// le rendu de la maquette (docs/design/atlas/ecran-principal.html) :
//
//   ┌──────────────────────────────────────┐
//   │ [drapeau] Séoul          [En direct] │ ← la ville en grand, l'état
//   │ Corée du Sud, 17 h 24                │ ← le pays et l'heure locale
//   │ Fred Film Radio                      │
//   │ Titre non transmis par la radio      │ ← jamais de faux titre
//   │ (⏸) [Radio suivante] [Ailleurs]      │
//   │ [- - - Tamponner ce moment - - - -]  │
//   └──────────────────────────────────────┘   ← la page claire s'arrête là
//   Cette semaine, 3 villes  Tout le passeport ← sur le fond encre (ELS-116)
//   [DAKAR] (LAGOS) [LIMA]                     ← les tampons de la semaine
//
// Aucune règle n'est recopiée : le titre (NowPlayingTitle), les textes de
// l'état (STATUS_TEXT), les problèmes du flux (PlayerProblems), le bouton
// lecture/pause (PlayToggle), l'heure locale (withLocalTime) et l'action
// « Garder ce moment » (KeepMomentPanel, ici sous le nom « Tamponner ce
// moment ») sont partagés avec le reste de l'interface.
//
// « Ailleurs » (décision de Gabriel, 1er décembre 2026) remplace
// « Surprends-moi » : une radio tirée au hasard dans le monde entier, sans
// thème (GET /api/places/random). Le tirage est lu d'avance
// (useRandomDraw) : au clic, la radio est déjà connue, et player.play()
// part pendant le clic lui-même (règle Safari, ELS-65).
//
// Sous la carte claire, les tampons de la semaine (ELS-116) : les mêmes
// que dans la vue Passeport, écrits une fois dans WeekStamps.jsx. Un
// moment qu'on vient de tamponner y apparaît aussitôt (withJustKept), et
// la relecture des moments (useMemberMoments, le mécanisme de la carte)
// confirme ensuite avec les données du serveur.
//
// « Garder ce moment » vient de KeepMomentProvider (player/), qui
// l'appelle une seule fois et le partage par un contexte React : la vue
// marche ainsi dans n'importe quel conteneur (la colonne de l'ordinateur,
// le futur tiroir du téléphone, ELS-110).
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { useMemberMoments } from '../passport/use-member-moments.js'
import { usePendingMoment, useStampPlaces } from '../passport/use-week-stamps.js'
import { weekStamps, withJustKept } from '../passport/week-stamps.js'
import { placeEntry } from '../player/entry-list.js'
import { useSharedKeepMoment } from '../player/keep-moment-context.js'
import { STAMP_WORDING } from '../player/keep-moment-wording.js'
import { STATUS_TEXT, usePlayer } from '../player/player-context.js'
import { DRAW_WAIT_TEXT, useRandomDraw } from '../player/use-random-draw.js'
import { withLocalTime } from '../time/local-time.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { KeepMomentPanel } from './KeepMomentPanel.jsx'
import { LoadError } from './LoadError.jsx'
import { NowPlayingTitle } from './NowPlayingTitle.jsx'
import { PlayToggle } from './PlayToggle.jsx'
import { PixelFlag } from './PixelArt.jsx'
import { SoundBlocked, StreamFailure } from './PlayerProblems.jsx'
import { MemberWeekStamps, VisitorWeekStamps } from './WeekStamps.jsx'

// Ne reçoit rien (le lecteur vient de usePlayer, « Garder ce moment » de
// KeepMomentProvider). Renvoie la vue : la carte claire du lecteur de la
// radio en cours, ou une invitation à choisir une ville sur la carte s'il
// n'y en a pas, puis les tampons de la semaine, sur le fond encre.
export function ListenView() {
  const player = usePlayer()
  const keeping = useSharedKeepMoment()

  return (
    <section className="listen-view" aria-label="En écoute">
      {/* Le titre de la vue, lu par le lecteur d'écran mais pas dessiné :
          la ville en grand (h2) le montre déjà. Chaque vue a ainsi un seul
          <h1>, comme les autres écrans. tabIndex -1 : à la fermeture du
          passeport fermé (ELS-101), AtlasShell y met le focus, sans en faire
          une étape de la touche Tab. */}
      <h1 className="visually-hidden" tabIndex={-1}>
        En écoute
      </h1>
      <div className="listen-view__card">
        {player.station ? (
          <NowListening player={player} keeping={keeping} />
        ) : (
          <>
            <p className="listen-view__empty">Choisis une ville sur la carte pour l’écouter.</p>
            {/* Page rechargée après l'inscription : plus de radio en cours,
                mais la confirmation du moment en attente reste visible. */}
            <KeepMomentPanel keeping={keeping} onKeep={null} wording={STAMP_WORDING} />
          </>
        )}
      </div>
      <ListenWeekStamps />
    </section>
  )
}

// Les tampons de la semaine sous la carte claire (ELS-116). Ne reçoit
// rien. Renvoie :
// - pour un membre : le titre, « Tout le passeport » (vers la vue
//   Passeport) et la grille, avec le moment tout juste tamponné en tête ;
//   pendant la première lecture, « Chargement… » ; si elle échoue, le
//   message et « Réessayer », sans tampon inventé ;
// - pour un visiteur : le moment en attente s'il existe, puis
//   l'invitation « Crée ton passeport pour les garder » ;
// - rien tant que la session n'est pas connue (ou si l'API n'a pas pu la
//   dire : la vue Compte montre ce message).
function ListenWeekStamps() {
  // Le membre vient de la session (useAuth) : la source de vérité sur
  // « qui est connecté », même si la vue est montée ailleurs.
  const { user, isLoading, loadError } = useAuth()
  const { moments, status, error, retry, keptMoment } = useMemberMoments()
  const stampPlaces = useStampPlaces()
  const pending = usePendingMoment()
  // « Maintenant », lu une fois à l'ouverture de la vue, comme dans la vue
  // Passeport : la semaine ne glisse pas pendant qu'on la regarde. Un
  // moment gardé ensuite compte quand même (weekStamps accepte un moment
  // daté après « maintenant »).
  const [now] = useState(() => Date.now())

  if (isLoading || loadError) return null
  if (!user) {
    return (
      <div className="listen-view__stamps">
        <VisitorWeekStamps pending={pending} withEmptyWeek={false} {...stampPlaces} />
      </div>
    )
  }

  let content = <p role="status">Chargement…</p>
  // La dernière liste lue d'abord : pendant une relecture (après un
  // tampon), ou si cette relecture échoue, la grille reste affichée.
  if (moments) {
    content = (
      <MemberWeekStamps
        stamps={withJustKept(weekStamps(moments, now), keptMoment)}
        allLink={<Link to="/passeport">Tout le passeport</Link>}
        {...stampPlaces}
      />
    )
  } else if (status === 'error') content = <LoadError error={error} onRetry={retry} />
  return <div className="listen-view__stamps">{content}</div>
}

// La radio en cours. Reçoit le lecteur (usePlayer) et « Garder ce moment »
// (keeping). Renvoie le contenu de la carte claire. Composant à part
// entière, défini hors de ListenView : sinon React le recréerait à chaque
// affichage, et le bouton pause perdrait le focus du clavier.
function NowListening({ player, keeping }) {
  const { station, entry, status } = player
  // L'heure locale avance chaque minute.
  const now = useCurrentMinute()
  return (
    <>
      {/* Les problèmes du flux d'abord : on lit l'alerte avant les
          commandes. */}
      {status === 'error' && <StreamFailure player={player} />}
      {status === 'blocked' && <SoundBlocked player={player} />}

      <div className="listen-view__place">
        <div className="listen-view__where">
          {/* Le drapeau en pixels reste (ELS-85), sur la ligne de la ville.
              Décoratif : le pays est écrit juste dessous. « Pays, heure »
              s'aligne à gauche sous ce bloc, comme sur la maquette. */}
          <div className="listen-view__city-row">
            <span className="listen-view__flag">
              <PixelFlag countryCode={station.countryCode} size={36} />
            </span>
            <h2 className="listen-view__city">{station.placeName}</h2>
          </div>
          <p className="listen-view__country">{withLocalTime(station.countryName, station.timezone, now)}</p>
        </div>
        {/* L'état écrit en toutes lettres et annoncé : le seul
            role="status" de l'état du lecteur dans la page. En magenta
            seulement quand la radio joue (« En direct »). */}
        <p role="status" className={status === 'playing' ? 'listen-view__state listen-view__state--live' : 'listen-view__state'}>
          {STATUS_TEXT[status] ?? ''}
        </p>
      </div>

      <div className="listen-view__now">
        <p className="listen-view__station">{station.name}</p>
        <NowPlayingTitle nowPlaying={player.nowPlaying} isPlaying={status === 'playing'} />
      </div>

      <div className="listen-view__controls">
        {/* Le son ne démarre qu'au clic sur ce bouton (ELS-65). Après une
            panne ou un son bloqué, il relance le flux. */}
        <PlayToggle className="listen-view__toggle" iconSize={22} />
        {/* Seulement s'il y a une autre radio dans la liste d'entrée (le
            lieu choisi sur la carte). */}
        {player.nextInEntry && (
          <button type="button" className="listen-view__pill" onClick={player.next}>
            Radio suivante
          </button>
        )}
        <ElsewhereButton player={player} />
      </div>

      <KeepMomentPanel
        keeping={keeping}
        stationId={station.id}
        wording={STAMP_WORDING}
        onKeep={() => keeping.keep({ station, entry, title: player.nowPlaying?.title ?? null })}
      />
    </>
  )
}

// Le bouton « Ailleurs » (ELS-100) : une radio au hasard dans le monde
// entier, qui joue tout de suite. Reçoit le lecteur. Renvoie le bouton,
// sa raison d'attendre s'il n'est pas prêt, et la zone de message.
//
// Pourquoi le tirage est lu d'avance (useRandomDraw) : il demande un appel
// réseau, et Safari refuse un son lancé après une attente. Au clic, tout
// est donc synchrone : on joue le tirage déjà reçu (play() pendant le
// clic), puis on demande le tirage suivant. C'est la technique de
// « Surprends-moi » (ELS-70, ADR-0019), qu'« Ailleurs » remplace.
function ElsewhereButton({ player }) {
  // null : « Ailleurs » tire dans le monde entier, sans thème.
  const draw = useRandomDraw(null)
  // Le message annoncé quand le clic n'a rien pu lancer, ou null.
  const [notice, setNotice] = useState(null)
  const isReady = draw.status === 'ready'

  // Le clic. Ne reçoit rien, ne renvoie rien.
  function goElsewhere() {
    setNotice(null)
    // Le tirage n'a pas pu être lu : le même bouton, devenu « Réessayer le
    // tirage », le relit, sans son.
    if (draw.status === 'error') {
      draw.renew()
      return
    }
    // aria-disabled n'empêche pas le clic : on l'ignore ici.
    if (!isReady) return
    if (!draw.draw) {
      setNotice('Aucune radio n’est en direct ailleurs pour l’instant.')
      return
    }
    // La liste d'entrée du lieu tiré : « Radio suivante » restera dans ce
    // lieu. Sans thème : rien n'a été filtré.
    const entry = placeEntry(draw.draw.place, draw.draw.stations, null)
    const station = entry.stations.find((candidate) => candidate.id === draw.draw.stationId)
    // Synchrone, pendant le clic : le son part ici (règle Safari).
    if (station) player.play(station, entry)
    draw.renew()
  }

  return (
    <>
      {/* aria-disabled plutôt que disabled : le bouton reste atteignable
          au clavier, et sa raison d'attendre est lue avec lui. */}
      <button
        type="button"
        className="listen-view__pill"
        aria-disabled={draw.status === 'loading' ? 'true' : undefined}
        aria-describedby={isReady ? undefined : 'elsewhere-wait'}
        onClick={goElsewhere}
      >
        {/* Comme « Surprends-moi » : après un échec, le bouton dit ce
            qu'il fera, relire le tirage. */}
        {draw.status === 'error' ? 'Réessayer le tirage' : 'Ailleurs'}
      </button>
      {!isReady && (
        <span id="elsewhere-wait" className="listen-view__wait">
          {DRAW_WAIT_TEXT[draw.status]}
        </span>
      )}
      {/* Toujours présent, pour que le lecteur d'écran annonce le message
          dès qu'il s'y écrit. */}
      <p role="status" className="listen-view__notice">
        {notice}
      </p>
    </>
  )
}
