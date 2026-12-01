// Rôle : le passeport fermé, l'écran d'entrée de l'ordinateur (ELS-101,
// maquette docs/design/atlas/accueil.html). Il remplace l'antenne en pixel
// art (ELS-78), que le téléphone garde jusqu'à ELS-114. Il prend toute la
// colonne de droite (PassportColumn.jsx), à côté de la carte, déjà visible :
//
//   ┌──────────────────────────────┐
//   │            (( ⊙ ))           │  ← l'emblème, décoratif
//   │          ELSEWHERE           │  ← le seul <h1> de la page
//   │  Écoute ce qui passe…        │
//   │ [▶ Écouter Séoul, 18 h 24 ]  │  ← un seul clic : la radio joue
//   │ ou touche une ville sur la   │
//   │ carte                        │
//   └──────────────────────────────┘
//
// Pourquoi : le navigateur bloque le son tant que la personne n'a pas
// cliqué. L'antenne servait à obtenir ce premier clic ; autant qu'il lance
// directement une radio.
//
// La ville suggérée (suggest-city.js, ADR-0026 section 9) : une ville où
// c'est le soir, avec une radio qui transmet ses titres. Elle est
// sélectionnée sur la carte dès qu'elle est trouvée, sans son, par le même
// état que la carte (MapChoiceProvider).
//
// Règle du son (Safari, ADR-0011) : le bouton n'existe que quand les radios
// de la ville sont déjà dans le cache commun. Le clic appelle alors
// replayMoment (map/use-choose-or-play.js, la même règle que la carte), qui
// lit ce cache et appelle player.play() pendant le clic, sans rien attendre.
//
// La couverture ne se ferme pas elle-même : AtlasShell la ferme dès qu'une
// radio part, que ce soit par ce bouton, par la carte ou par la recherche.
import { useEffect, useState } from 'react'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { withLocalTime } from '../time/local-time.js'
import { useMapChoice } from '../map/use-map-choice.js'
import { useSuggestedCity } from '../map/use-suggested-city.js'
import { markEntrySeen } from '../pages/entry-session.js'

// Le texte annoncé pendant la recherche de la ville (aria-live) : il dit ce
// qui se passe, sans nommer de ville avant d'en avoir trouvé une.
export const SEARCHING_TEXT = 'On cherche une ville où c’est le soir…'

// Reçoit placesStatus, l'état de la lecture de tous les lieux (AtlasShell) :
// en cas d'erreur, on ne dit pas qu'on cherche (la carte montre l'erreur et
// « Réessayer »). Renvoie la couverture.
export function ClosedPassport({ placesStatus }) {
  const { loadedPlaces, placesReady, place, choosePlace, loadCity, peekCity, replayMoment } = useMapChoice()
  // L'heure du bouton avance à chaque minute tant que la couverture est
  // ouverte : c'est l'heure de la ville au moment où l'on clique.
  const now = useCurrentMinute()
  // Un compteur qui ne sert qu'à redessiner la couverture quand les radios
  // de la ville arrivent dans le cache (le cache lui-même ne redessine
  // rien : use-place-boards.js).
  const [, setCacheVersion] = useState(0)

  const { status, choice } = useSuggestedCity({
    places: loadedPlaces,
    placesReady,
    loadCity,
    // La ville trouvée est sélectionnée sur la carte, sauf si la personne
    // en a déjà choisi une elle-même pendant la recherche.
    onFound: ({ placeId }) => {
      if (place === null) choosePlace(placeId)
    },
  })

  const city = choice ? (loadedPlaces.find((candidate) => candidate.id === choice.placeId) ?? null) : null
  // Lu dans le cache, sans attendre : c'est ce que lira le clic.
  const board = choice ? peekCity(choice.placeId) : null
  const station = board?.stations.find((candidate) => candidate.id === choice.stationId) ?? null
  const isWaitingForBoard = choice !== null && board === null

  // Dès qu'elle est vue, la couverture compte comme l'écran d'entrée de la
  // séance (ELS-80) : si la fenêtre passe en largeur de téléphone, l'antenne
  // n'y revient pas.
  useEffect(() => {
    markEntrySeen()
  }, [])

  // Les radios de la ville suggérée ont quitté le cache (5 minutes, ou plus,
  // couverture restée ouverte) : on les relit, puis on redessine. En
  // attendant, pas de bouton : un clic sans elles ne pourrait pas jouer.
  // L'effet repart quand ses dépendances changent : la ville trouvée,
  // l'arrivée ou le départ de son tableau, et la minute (now). Si la
  // relecture échoue, il réessaie donc une fois par minute. loadCity passe
  // par le cache commun : une lecture déjà en cours ou faite n'est jamais
  // redemandée, même si l'effet repart.
  useEffect(() => {
    if (!isWaitingForBoard) return undefined
    let isCancelled = false
    // Asynchrone : une erreur laisse simplement la couverture sans bouton,
    // avec « ou touche une ville sur la carte » (la carte marche toujours).
    loadCity(choice.placeId).then(
      () => !isCancelled && setCacheVersion((version) => version + 1),
      () => {},
    )
    return () => {
      isCancelled = true
    }
  }, [isWaitingForBoard, choice, loadCity, now])

  // Le clic sur le bouton : la radio choisie joue ici, pendant le geste.
  function listen() {
    replayMoment(choice.placeId, choice.stationId)
  }

  // « On cherche… » seulement pendant la recherche elle-même : une fois la
  // ville trouvée, ce texte serait faux, même si son tableau manque.
  const isSearching = placesStatus !== 'error' && status === 'searching'

  return (
    <div className="closed-passport">
      <svg className="closed-passport__emblem" width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
        <circle cx="48" cy="48" r="44" fill="none" strokeWidth="2" />
        <circle cx="48" cy="48" r="30" fill="none" strokeWidth="1.5" strokeDasharray="3 4" />
        <path d="M48 30v36M40 66h16M42 40a8 8 0 0 1 12 0M37 35a15 15 0 0 1 22 0" fill="none" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      {/* « Elsewhere » écrit normalement, mis en capitales par le CSS : le
          lecteur d'écran lit le mot, il ne l'épelle pas. */}
      <h1 className="closed-passport__title">Elsewhere</h1>
      <p className="closed-passport__lead">Écoute ce qui passe ailleurs, maintenant. Sans compte.</p>
      {city && station && (
        <button type="button" className="closed-passport__listen" onClick={listen}>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <path d="M6 3.5v13l11-6.5z" />
          </svg>
          {withLocalTime(`Écouter ${city.name}`, city.timezone, now)}
        </button>
      )}
      <div className="closed-passport__footer">
        {/* Toujours présent, pour que le lecteur d'écran annonce le texte
            dès qu'il s'y écrit. */}
        <p className="closed-passport__status" aria-live="polite">
          {isSearching ? SEARCHING_TEXT : ''}
        </p>
        <p className="closed-passport__hint">ou touche une ville sur la carte</p>
      </div>
    </div>
  )
}
