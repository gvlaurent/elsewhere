// Rôle : la vue Mes moments de la colonne passeport, sur ordinateur
// (ELS-104, refonte Atlas), maquette docs/design/atlas/moments.html. Elle
// remplace, sur ordinateur, l'ancien écran /moments (MomentsPage.jsx, que
// le téléphone garde jusqu'au tiroir, ELS-113) :
//
//   Retour au passeport
//   Mes moments                                   ← titre, Big Shoulders 800
//   8 tampons, du plus récent au plus ancien. Toi seul les vois.
//   [Moment supprimé · Annuler]                   ← pendant 5 s (aria-live)
//   ┌──────────────────────────────────────────┐
//   │ (NG)  Air Gospel                      🗑 │  ← une ligne : la ligne
//   │       Lagos, 30 nov., 23 h 40            │    entière est un bouton
//   │       Mercy Chinwo – My Lover            │    (réécouter), la
//   ├──────────────────────────────────────────┤    corbeille un autre
//   │ …  (la liste défile dans la colonne)     │
//   └──────────────────────────────────────────┘
//
// Une seule lecture des moments : la vue lit la liste partagée par
// MemberMomentsProvider (ELS-116), la même que la carte et les tampons de
// la vue Écoute. Supprimer un moment la met à jour pour tous.
//
// Clic sur une ligne : la ville du moment est choisie sur la carte et sa
// radio se relance, pendant le clic même (règle Safari : jamais de play()
// après une attente). Le choix passe par MapChoiceProvider (useMapChoice),
// qui partage avec la carte le cache des radios des villes : survoler ou
// atteindre une ligne au clavier lit d'avance le tableau de sa ville. S'il
// n'est pas encore là, la ville est choisie sans son, et le clic suivant
// sur la même ligne joue. Si c'est la liste des lieux elle-même qui n'est
// pas encore lue, le moment est retenu, et le tableau de sa ville est lu
// dès qu'elle arrive : là aussi, le clic suivant joue.
//
// Les lignes sont mémorisées (memo) : la valeur de MapChoiceProvider
// change à chaque nouvel état du lecteur (son qui part, titre lu), et la
// liste ne doit pas se redessiner pour autant.
//
// Corbeille : le moment disparaît tout de suite, avec « Moment supprimé » et
// « Annuler » pendant 5 secondes ; l'appel DELETE est retardé d'autant
// (passport/use-moment-deletion.js), sans route de restauration.
//
// Jamais de faux titre : sans titre gardé, « Titre non transmis », en
// italique.
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { NOT_LIVE_HINT, REPLAY_AGAIN_HINT, offMapHint } from '../map/map-text.js'
import { CHOICE } from '../map/use-choose-or-play.js'
import { useMapChoice } from '../map/use-map-choice.js'
import { formatMomentsLead } from '../pages/passport-text.js'
import { stampStyle } from '../passport/stamp-style.js'
import { useMemberMomentsData } from '../passport/use-member-moments.js'
import { useMomentDeletion } from '../passport/use-moment-deletion.js'
import { cityKey, findCityPlace } from '../passport/week-stamps.js'
import { formatMomentShortTime } from '../time/moment-time.js'
import { FormAlert } from './FormAlert.jsx'
import { Icon } from './Icon.jsx'
import { LoadError } from './LoadError.jsx'
import { MembersOnly } from './MembersOnly.jsx'

const TITLE = 'Mes moments'
// Le texte du ticket pour un moment sans titre (plus court que celui du
// lecteur : la ligne est étroite), à l'écran comme dans le nom du bouton.
const MISSING_TITLE = 'Titre non transmis'
const EMPTY = 'Ton passeport est vierge. Tamponne un moment depuis la vue Écoute.'

// Ne reçoit rien. Renvoie la vue : le lien de retour, puis les moments du
// membre, gardés par MembersOnly (attente de la session, session expirée,
// visiteur sans compte).
export function MomentsView() {
  return (
    <div className="passport-view moments-view">
      <Link className="passport-view__back" to="/passeport">
        <Icon name="back" />
        Retour au passeport
      </Link>
      <MembersOnly title={TITLE}>
        <MemberMoments />
      </MembersOnly>
    </div>
  )
}

// Les moments d'un membre connecté. Le titre reste le même élément <h1>
// du chargement à la liste. Renvoie le titre, le sous-titre, la région de
// suppression, puis le chargement, l'erreur, la liste ou le message vide.
function MemberMoments() {
  const { status, data: moments, error, retry } = useMemberMomentsData()
  const deletion = useMomentDeletion()
  const { loadedPlaces, placesReady, replayMoment, prefetchCity } = useMapChoice()
  // L'indice d'une ligne dont le clic n'a pas relancé la radio :
  // { momentId, text }, ou null. Une seule ligne à la fois.
  const [hint, setHint] = useState(null)
  // Le moment cliqué avant que la liste des lieux soit lue, ou null : on
  // lira le tableau de sa ville dès qu'elle arrive (effet plus bas). Une
  // référence : la retenir ne change rien à l'écran.
  const awaitedMomentRef = useRef(null)
  // Où mettre le focus après une suppression ou une annulation :
  // { momentId, target: 'replay' | 'delete' }, 'heading', ou null. Une
  // référence et non un état : la demande est lue une fois après
  // l'affichage, sans en provoquer un autre.
  const focusRequestRef = useRef(null)
  const listRef = useRef(null)
  const headingRef = useRef(null)

  // Le bouton cliqué a disparu (corbeille) ou va disparaître (« Annuler ») :
  // sans cela, le focus retomberait sur <body>. On le donne après
  // l'affichage (d'où l'effet, sans liste de dépendances : après chaque
  // affichage), quand la ligne visée existe ; la demande est alors vidée.
  useEffect(() => {
    const request = focusRequestRef.current
    if (request === null) return
    focusRequestRef.current = null
    if (request === 'heading') {
      headingRef.current?.focus()
      return
    }
    // data-moment-id : un nombre, venu de l'API ; rien d'autre n'entre
    // dans le sélecteur.
    const row = listRef.current?.querySelector(`[data-moment-id="${request.momentId}"]`)
    row?.querySelector(`.moment-line__${request.target}`)?.focus()
  })

  // La ville d'un moment sur la carte : un moment ne garde pas l'identifiant
  // de son lieu, on la retrouve par le pays et le nom. Reçoit le moment ;
  // renvoie le lieu, ou null (liste pas encore lue, ou ville qui n'est
  // plus sur la carte).
  const placeOf = useCallback(
    (moment) => findCityPlace(loadedPlaces, moment.countryCode, moment.placeName),
    [loadedPlaces],
  )

  // La liste des lieux vient d'arriver, et un moment avait été cliqué
  // avant : le tableau de sa ville est lu d'avance (sans son), pour que le
  // clic suivant joue. Un effet : c'est une lecture réseau, qui suit
  // l'affichage, jamais un play().
  useEffect(() => {
    const awaited = awaitedMomentRef.current
    if (!placesReady || awaited === null) return
    awaitedMomentRef.current = null
    const place = placeOf(awaited)
    if (place) prefetchCity(place.id)
  }, [placesReady, placeOf, prefetchCity])

  // Clic sur une corbeille. Reçoit le moment. Le focus va à la ligne
  // suivante (ou à la précédente, ou au titre s'il n'en reste aucune).
  function remove(moment) {
    const index = moments.findIndex((candidate) => candidate.id === moment.id)
    const neighbour = moments[index + 1] ?? moments[index - 1]
    focusRequestRef.current = neighbour ? { momentId: neighbour.id, target: 'replay' } : 'heading'
    if (hint?.momentId === moment.id) setHint(null)
    deletion.remove(moment)
  }

  // Clic sur « Annuler » : la ligne revient, et le focus sur sa corbeille,
  // là où l'on était avant de supprimer.
  function undo() {
    if (deletion.pending) focusRequestRef.current = { momentId: deletion.pending.id, target: 'delete' }
    deletion.undo()
  }

  // Clic sur une ligne. Reçoit le moment. Synchrone de bout en bout :
  // replayMoment appelle play() pendant ce clic, ou ne joue pas du tout.
  function replay(moment) {
    const place = placeOf(moment)
    if (!place && placesReady) {
      setHint({ momentId: moment.id, text: offMapHint(moment.placeName) })
      return
    }
    if (!place) {
      // Liste des lieux pas encore lue : on ne peut pas encore dire que la
      // ville a quitté la carte. Le moment est retenu : son tableau sera lu
      // dès que la liste arrive (effet plus haut).
      awaitedMomentRef.current = moment
      setHint({ momentId: moment.id, text: REPLAY_AGAIN_HINT })
      return
    }
    const choice = replayMoment(place.id, moment.stationId)
    if (choice === CHOICE.PENDING) setHint({ momentId: moment.id, text: REPLAY_AGAIN_HINT })
    else if (choice === CHOICE.NOT_LIVE) setHint({ momentId: moment.id, text: NOT_LIVE_HINT })
    else setHint(null)
  }

  // Survol ou focus d'une ligne : le tableau de sa ville est lu d'avance,
  // pour que le clic puisse jouer. Reçoit le moment.
  function prefetch(moment) {
    const place = placeOf(moment)
    if (place) prefetchCity(place.id)
  }

  // Les lignes reçoivent des fonctions stables (les mêmes à chaque
  // affichage), sinon memo ne servirait à rien : chacune appelle la
  // dernière version de replay, prefetch ou remove, mise à jour après
  // chaque affichage, jamais pendant. useLayoutEffect et non useEffect :
  // il passe aussitôt l'affichage fait, avant tout clic possible, alors
  // qu'un effet ordinaire peut être retardé. L'appel reste synchrone, donc
  // play() part bien pendant le clic.
  const latestRef = useRef({ replay, prefetch, remove })
  useLayoutEffect(() => {
    latestRef.current = { replay, prefetch, remove }
  })
  const onReplay = useCallback((moment) => latestRef.current.replay(moment), [])
  const onPrefetch = useCallback((moment) => latestRef.current.prefetch(moment), [])
  const onRemove = useCallback((moment) => latestRef.current.remove(moment), [])

  let content = <p role="status">Chargement…</p>
  if (status === 'error') content = <LoadError error={error} onRetry={retry} />
  else if (status === 'success' && moments.length === 0) content = <p className="moments-view__empty">{EMPTY}</p>
  else if (status === 'success') {
    content = (
      <ul ref={listRef} className="moments-view__list" aria-label="Tous mes moments">
        {moments.map((moment) => (
          <MomentLine
            key={moment.id}
            moment={moment}
            hint={hint?.momentId === moment.id ? hint.text : null}
            onReplay={onReplay}
            onPrefetch={onPrefetch}
            onRemove={onRemove}
          />
        ))}
      </ul>
    )
  }

  return (
    <>
      <header className="moments-view__header">
        {/* tabIndex -1 : le titre peut recevoir le focus (dernier moment
            supprimé) sans devenir une étape de la touche Tab. */}
        <h1 ref={headingRef} tabIndex={-1} className="moments-view__title">
          {TITLE}
        </h1>
        {status === 'success' && moments.length > 0 && (
          <p className="moments-view__lead">{formatMomentsLead(moments.length)}</p>
        )}
      </header>
      {/* Toujours présente, pour que le lecteur d'écran annonce « Moment
          supprimé » dès qu'il s'y écrit (aria-live="polite" : sans couper
          ce qu'il est en train de lire). */}
      <div className="moments-view__deletion" aria-live="polite" data-testid="moment-deletion">
        {deletion.pending && (
          <p className="moments-view__toast">
            <span>Moment supprimé</span>
            <button type="button" className="moments-view__undo" onClick={undo}>
              Annuler
            </button>
          </p>
        )}
      </div>
      <FormAlert message={deletion.failure} />
      {content}
    </>
  )
}

// Une ligne de la liste. Reçoit le moment (tel que l'API le renvoie), hint
// (l'indice de la ligne, ou null), et les gestes : onReplay, onPrefetch et
// onRemove, des fonctions stables qui reçoivent le moment. Renvoie un
// élément <li>. memo : la ligne ne se redessine que si l'une de ces
// valeurs change.
const MomentLine = memo(function MomentLine({ moment, hint, onReplay, onPrefetch, onRemove }) {
  const { id, stationName, placeName, countryCode, localTime, trackTitle } = moment
  // Le même dessin que les tampons de la semaine : la clé est la ville
  // (cityKey), donc une ville a le même tampon partout. La forme, elle,
  // est toujours ronde ici (le ticket) : seuls la couleur, le trait et
  // l'angle viennent de stampStyle.
  const { line, color, angle } = stampStyle(cityKey(countryCode, placeName))
  const time = formatMomentShortTime(localTime)
  const titleText = trackTitle ? `titre : ${trackTitle}` : MISSING_TITLE

  return (
    <li className="moment-line" data-moment-id={id}>
      <button
        type="button"
        className="moment-line__replay"
        // Le nom dit ce que fait le bouton, puis ce qu'on voit sur la ligne.
        aria-label={`Réécouter ${[stationName, placeName, time, titleText].filter(Boolean).join(', ')}`}
        onClick={() => onReplay(moment)}
        onPointerEnter={() => onPrefetch(moment)}
        onFocus={() => onPrefetch(moment)}
      >
        <span
          className={`moment-stamp moment-stamp--${line} stamp--${color}`}
          // Une variable CSS, lue par « transform: rotate(...) ».
          style={{ '--stamp-angle': `${angle}deg` }}
          aria-hidden="true"
        >
          {countryCode}
        </span>
        <span className="moment-line__text">
          <span className="moment-line__station">{stationName}</span>
          <span className="moment-line__meta">
            {placeName}
            {/* <time> : l'heure sur place lisible par une machine, sans
                fuseau, comme l'API la donne. */}
            {time && (
              <>
                {', '}
                <time dateTime={localTime}>{time}</time>
              </>
            )}
          </span>
          <span className="moment-line__title">{trackTitle ?? <em>{MISSING_TITLE}</em>}</span>
        </span>
      </button>
      <button
        type="button"
        className="moment-line__delete"
        aria-label={`Supprimer le moment de ${stationName}`}
        onClick={() => onRemove(moment)}
      >
        <Icon name="trash" />
      </button>
      {/* Toujours présente, pour que l'indice soit annoncé dès qu'il
          s'écrit. */}
      <p role="status" className="moment-line__hint">
        {hint}
      </p>
    </li>
  )
})
