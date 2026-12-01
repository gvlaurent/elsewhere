// Rôle : le tiroir du passeport, sur téléphone (ELS-110, ADR-0030). C'est
// le pendant de la colonne de l'ordinateur (PassportColumn.jsx) : les
// mêmes vues, dans un autre conteneur. Il est collé en bas de l'écran, par
// dessus la page du téléphone (PhoneShell.jsx), à l'une de trois hauteurs :
//
//   replié        mi-hauteur              plein écran
//   ┌─────────┐   ┌──────────────────┐    ┌──────────────────┐ ← 64 px du haut
//   │ ═══     │   │ ═══              │    │ ═══              │ ← la poignée
//   │ (⏸) Séoul│   │ Passeport    (J) │    │ ←  Mes moments (J)│
//   │ Radio (✓)│   │ la vue Écoute    │    │ la vue de        │
//   └─────────┘   │ et les tampons   │    │ l'adresse        │
//                 └──────────────────┘    │ (⏸) Séoul, radio │ ← mini-lecteur
//                                         └──────────────────┘
//
// La hauteur vient de l'adresse (drawer-heights.js) : /lieux, /lieux/:id
// et /themes… le laissent replié, ou à mi-hauteur quand la navigation le
// demande (state.drawer) ; /passeport, /moments, /compte, /connexion et
// /inscription l'ouvrent en plein écran sur leur vue. Changer de hauteur,
// c'est donc naviguer : le bouton retour du téléphone ramène à la hauteur
// d'avant, au lieu de quitter le site.
//
// Trois façons de changer de hauteur, toujours doublées (accessibilité) :
// glisser la poignée (use-drawer-drag.js) ; toucher la poignée, qui est un
// vrai bouton avec aria-expanded ; ou un bouton dédié (le mini-lecteur
// ouvre l'Écoute, la flèche retour revient en arrière, le titre
// « Passeport » ouvre tout le passeport).
//
// Ce que le tiroir partage avec la colonne : la vue de l'adresse, l'annonce
// de la vue au lecteur d'écran et le focus (passport/use-passport-view.js),
// le bouton rond (PassportAccountButton.jsx) et le mini-lecteur
// (PassportMiniPlayer.jsx). Les fournisseurs (« Garder ce moment »…) sont
// posés autour par PhoneShell.jsx.
//
// Le son : le tiroir ne possède aucun son. Changer de hauteur ne fait que
// naviguer, jamais monter ou démonter le lecteur (PlayerProvider, dans
// Layout.jsx, au-dessus de tout) : la radio continue.
import { useEffect, useRef } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { useMediaQuery } from '../hooks/use-media-query.js'
import { heightAfter } from '../passport/drawer-heights.js'
import { viewName } from '../passport/passport-views.js'
import { useDrawerDrag } from '../passport/use-drawer-drag.js'
import { useFocusAfterViewChange, usePassportView, useViewAnnouncement } from '../passport/use-passport-view.js'
import { useSharedKeepMoment } from '../player/keep-moment-context.js'
import { STAMP_WORDING } from '../player/keep-moment-wording.js'
import { usePlayer } from '../player/player-context.js'
import { Icon } from './Icon.jsx'
import { ListenView } from './ListenView.jsx'
import { PassportAccountButton } from './PassportAccountButton.jsx'
import { PassportMiniPlayer } from './PassportMiniPlayer.jsx'

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

// Le nom de la poignée à chaque hauteur : ce que fera le bouton.
const HANDLE_LABEL = {
  collapsed: 'Ouvrir l’écoute',
  half: 'Replier le passeport',
  full: 'Réduire le passeport',
}

// Reçoit la hauteur (calculée par PhoneShell.jsx, qui en a aussi besoin
// pour la page de derrière) et mainRef : la zone de contenu, que le lien
// d'évitement de Layout.jsx met au focus. En plein écran, la vue du tiroir
// est cette zone. Renvoie le tiroir.
export function PassportDrawer({ height, mainRef }) {
  const { view, user, isSignedIn, from } = usePassportView()
  const location = useLocation()
  const navigate = useNavigate()
  const isFull = height === 'full'
  // Moins d'animations si le téléphone le demande : la hauteur change
  // alors d'un coup (classe drawer--still, index.css).
  const isStill = useMediaQuery(REDUCED_MOTION_QUERY)
  const sectionRef = useRef(null)
  // La zone de la vue (mi-hauteur ou plein écran), et la poignée.
  const viewRef = useRef(null)
  const handleRef = useRef(null)
  const announced = useViewAnnouncement(view)
  useFocusAfterViewChange({ shownView: view, mainRef: viewRef, sectionRef })
  useFocusAfterHeightChange({ height, viewRef, handleRef })

  // Ouvre la vue Écoute à mi-hauteur : une nouvelle entrée d'historique,
  // pour que le bouton retour du téléphone replie le tiroir. Depuis le
  // plein écran, l'Écoute est à /lieux ; sinon on reste sur la page de
  // derrière (la liste, un lieu, un thème). opened : cette entrée a été
  // ajoutée par le tiroir, voir collapse.
  function openHalf() {
    const path = isFull ? '/lieux' : location.pathname + location.search
    navigate(path, { state: { drawer: 'half', opened: true } })
  }

  // Replie le tiroir depuis la mi-hauteur. Si c'est le tiroir qui a ajouté
  // cette entrée, on revient simplement en arrière (comme le bouton retour
  // du téléphone) ; sinon (/lecteur ouvert directement), on remplace
  // l'entrée par la même page, repliée.
  function collapse() {
    if (location.state?.opened) navigate(-1)
    else navigate(location.pathname + location.search, { replace: true, state: null })
  }

  // Quitte le plein écran pour la hauteur d'avant : l'entrée précédente de
  // l'historique, comme le bouton retour du téléphone. Ouvert directement
  // (lien partagé, favori), il n'y a pas d'entrée précédente dans le site :
  // on remplace alors l'adresse par /lieux, tiroir replié.
  function goBack() {
    if (hasPreviousEntry()) navigate(-1)
    else navigate('/lieux', { replace: true })
  }

  // Applique un glissement ou un toucher de la poignée. Reçoit la
  // direction ('up' ou 'down').
  function move(direction) {
    const target = heightAfter(height, direction)
    if (target === height) return
    if (height === 'full') goBack()
    else if (target === 'half') openHalf()
    else if (target === 'collapsed') collapse()
    // De la mi-hauteur vers le plein écran : tout le passeport.
    else navigate('/passeport')
  }

  const drag = useDrawerDrag(move)

  // Le toucher de la poignée : monte d'une hauteur quand le tiroir est
  // replié, descend sinon. Le clic qui suit un glissement est ignoré : le
  // glissement a déjà agi.
  function onHandleClick() {
    if (drag.consumeDrag()) return
    move(height === 'collapsed' ? 'up' : 'down')
  }

  const classes = ['drawer', `drawer--${height}`]
  if (isStill) classes.push('drawer--still')
  if (drag.offset !== 0) classes.push('drawer--dragging')

  return (
    <section
      ref={sectionRef}
      className={classes.join(' ')}
      aria-label="Passeport"
      // Pendant un glissement, le tiroir suit le doigt : index.css ajoute
      // ce décalage à sa hauteur (vers le haut, la hauteur grandit).
      style={drag.offset !== 0 ? { '--drawer-drag': `${-drag.offset}px` } : undefined}
    >
      {/* La zone annoncée (ELS-107) : dit le nom de la nouvelle vue au
          lecteur d'écran. Masquée à l'écran. */}
      <p className="visually-hidden" aria-live="polite" data-testid="view-announcer">
        {announced}
      </p>
      {/* La poignée : un vrai bouton (le geste n'est jamais le seul
          moyen), qui porte aussi le glissement. */}
      <button
        ref={handleRef}
        type="button"
        className="drawer__handle"
        aria-label={HANDLE_LABEL[height]}
        aria-expanded={height !== 'collapsed'}
        onClick={onHandleClick}
        {...drag.handlers}
      >
        <span className="drawer__grip" aria-hidden="true" />
      </button>

      {height === 'collapsed' ? (
        <CollapsedPlayer onOpen={openHalf} />
      ) : (
        <header className="drawer__header">
          {isFull ? (
            <>
              <button type="button" className="drawer__back" aria-label="Retour" onClick={goBack}>
                <Icon name="back" size={22} />
              </button>
              <p className="drawer__title">{viewName(view)}</p>
            </>
          ) : (
            // À mi-hauteur, le titre ouvre tout le passeport : le bouton du
            // glissement vers le haut.
            // Le nom contient le texte visible (« Passeport ») : une
            // commande vocale le retrouve (RGAA 6.1).
            <Link to="/passeport" className="drawer__title drawer__title--link" aria-label="Ouvrir tout le passeport">
              Passeport
            </Link>
          )}
          <PassportAccountButton user={user} isSignedIn={isSignedIn} isCurrent={view === 'account'} from={from} />
        </header>
      )}

      {/* À mi-hauteur, la vue Écoute, montée ici et non par l'adresse :
          derrière, la page du téléphone reste celle de l'adresse. */}
      {height === 'half' && (
        <div
          ref={viewRef}
          tabIndex={-1}
          className="drawer__view passport-column__view passport-column__view--listen"
        >
          <ListenView />
        </div>
      )}
      {/* En plein écran, la vue de l'adresse (<Outlet />) est la zone de
          contenu de la page : le lien d'évitement y mène. Une classe par
          vue, comme dans la colonne : chaque vue y pose son rendu. */}
      {isFull && (
        <main
          id="contenu"
          ref={(element) => {
            viewRef.current = element
            mainRef.current = element
          }}
          tabIndex={-1}
          className={`drawer__view passport-column__view passport-column__view--${view}`}
        >
          <Outlet />
        </main>
      )}
      {/* En plein écran, le mini-lecteur reste en bas ; le toucher ouvre
          l'Écoute à mi-hauteur. */}
      {isFull && <PassportMiniPlayer onOpen={openHalf} />}
    </section>
  )
}

// Y a-t-il une entrée précédente dans le site ? React Router range dans
// l'historique du navigateur le rang de chaque entrée (history.state.idx,
// 0 pour la première du site). Contournement assumé (ADR-0030) : c'est le
// seul moyen de savoir si « retour » quitterait le site. Ne reçoit rien ;
// renvoie true ou false.
function hasPreviousEntry() {
  return (window.history.state?.idx ?? 0) > 0
}

// Le focus quand la hauteur change. Reçoit la hauteur, la zone de la vue
// et la poignée ; ne renvoie rien.
// - En plein écran, la page de derrière devient inerte : le focus va
//   toujours à la vue, pour que le clavier et le lecteur d'écran y soient.
// - Sinon, seulement si le focus s'est perdu (l'élément touché a disparu
//   avec l'ancienne hauteur) : à mi-hauteur, il va à la vue ; replié, à
//   la poignée. Un focus resté en place (sur la poignée, ou dans la page)
//   ne bouge pas.
function useFocusAfterHeightChange({ height, viewRef, handleRef }) {
  const previousHeight = useRef(height)
  // Dans un effet : la nouvelle hauteur doit être affichée.
  useEffect(() => {
    const before = previousHeight.current
    previousHeight.current = height
    if (before === height) return
    if (height === 'full') {
      viewRef.current?.focus()
      return
    }
    const focused = document.activeElement
    const isLost = !focused || focused === document.body
    if (!isLost) return
    if (height === 'half') viewRef.current?.focus()
    else handleRef.current?.focus()
  }, [height, viewRef, handleRef])
}

// Le contenu du tiroir replié. Reçoit onOpen, qui ouvre l'Écoute à
// mi-hauteur. Renvoie le mini-lecteur et son bouton tampon ; sans radio,
// une invitation à choisir un lieu (jamais un faux titre).
function CollapsedPlayer({ onOpen }) {
  const { station } = usePlayer()
  if (!station) {
    return <p className="drawer__invite">Choisis un lieu pour l’écouter.</p>
  }
  return (
    <PassportMiniPlayer onOpen={onOpen}>
      <StampButton onStamp={onOpen} />
    </PassportMiniPlayer>
  )
}

// Le bouton tampon du tiroir replié (maquette telephone-carte.html).
// Reçoit onStamp, appelé après le toucher : il ouvre l'Écoute à
// mi-hauteur, où l'on voit la confirmation, ou l'invitation à créer son
// passeport sans compte. La même action que « Tamponner ce moment » de la
// vue Écoute (KeepMomentProvider, mêmes appels à l'API).
function StampButton({ onStamp }) {
  const player = usePlayer()
  const keeping = useSharedKeepMoment()
  const { station, entry } = player
  // Déjà tamponné pour cette radio, ou en cours d'envoi : un nouveau
  // toucher n'enverrait qu'un doublon.
  const isDone = keeping.status === 'kept' && keeping.moment?.stationId === station.id
  const isUnavailable = isDone || keeping.status === 'sending'

  function stamp() {
    if (isUnavailable) return
    keeping.keep({ station, entry, title: player.nowPlaying?.title ?? null })
    onStamp()
  }

  return (
    <button
      type="button"
      className={isDone ? 'drawer__stamp drawer__stamp--done' : 'drawer__stamp'}
      aria-label={isDone ? STAMP_WORDING.done : STAMP_WORDING.action}
      // aria-disabled plutôt que disabled : le bouton reste atteignable, et
      // son nom (« Moment tamponné ») reste lu.
      aria-disabled={isUnavailable ? 'true' : undefined}
      onClick={stamp}
    >
      <Icon name="stamp" size={20} />
    </button>
  )
}
