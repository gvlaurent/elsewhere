// Rôle : choisir une ville, ou lancer une de ses radios, depuis la carte
// Atlas de l'ordinateur (clic ou Entrée sur une ville, ELS-98) et depuis la
// recherche au-dessus d'elle (une ville ou une radio, ELS-99). Sorti de
// PlacesDesktop.jsx pour que la règle du son vive en un seul endroit.
//
// Règle du son (RGAA 4.10, et les navigateurs) : rien ne joue sans un geste,
// et player.play() est appelé pendant le geste lui-même, sans rien attendre :
// Safari (Mac et iPhone) bloque un son lancé après une attente (ADR-0011).
// Toutes les fonctions de ce fichier sont donc synchrones : elles ne lisent
// les radios d'une ville que dans le cache (peek), jamais par le réseau.
// Si elles n'y sont pas encore, la ville est choisie sans son, sa lecture
// est lancée (prefetch), et c'est le geste suivant qui joue.
import { useCallback, useEffect, useRef } from 'react'
import { NO_RADIO_HINT, SECOND_CLICK_HINT } from './map-text.js'
import { placeEntry } from '../player/entry-list.js'
import { isSoundOn, usePlayer } from '../player/player-context.js'

// Ce qu'a donné un choix, pour la recherche : 'played' (une radio joue, ou
// jouait déjà), 'pending' (radios pas encore lues : le geste suivant
// jouera) ou 'no-radio' (aucune radio en direct dans la ville).
export const CHOICE = Object.freeze({ PLAYED: 'played', PENDING: 'pending', NO_RADIO: 'no-radio' })

// La seule définition de « ça joue déjà » : on ne relance pas un son qui
// joue. Reçoit le lecteur (usePlayer) et ce qu'on veut lancer : une radio
// ({ stationId }) ou n'importe quelle radio d'une ville ({ placeId }).
// Renvoie true si le son est en cours (ou en train de partir) pour elle.
export function isPlayingNow(player, { placeId = null, stationId = null }) {
  if (!isSoundOn(player.status)) return false
  if (stationId !== null) return player.station?.id === stationId
  return player.entry?.kind === 'place' && player.entry.id === placeId
}

// Lance une radio d'un lieu dans le lecteur commun, avec la liste d'entrée
// du lieu : « Radio suivante » restera dans ce lieu, comme depuis le
// tableau du direct. À appeler pendant le geste. Reçoit le lecteur, le
// tableau du direct du lieu ({ place, stations }), l'identifiant de la
// radio et le slug du thème du filtre (ou null) : il voyage avec la liste
// d'entrée et devient le thème d'un moment gardé (ELS-87). Ne renvoie rien
// (rien ne se passe si la radio n'est pas dans le lieu).
function playFromBoard(player, board, stationId, themeSlug) {
  const entry = placeEntry(board.place, board.stations, themeSlug)
  const playable = entry.stations.find((station) => station.id === stationId)
  if (playable) player.play(playable, entry)
}

// Reçoit un objet :
// - themeSlug : le thème du filtre, ou null ;
// - peek(id), prefetch(id) : le cache des radios des villes, déjà lié au
//   thème (PlacesDesktop.jsx) ;
// - onChoose(id) : la ville est choisie sur la carte ;
// - onHint(id, text) : un indice pour la carte (radios pas encore lues, ou
//   aucune radio) ;
// - onPlayed() : une radio de la ville joue (la colonne montre l'Écoute).
// Renvoie { chooseFromMap(id), chooseStation(id, stationId) }, deux
// fonctions stables (les mêmes à chaque affichage), qui renvoient CHOICE.
export function useChooseOrPlay({ themeSlug, peek, prefetch, onChoose, onHint, onPlayed }) {
  const player = usePlayer()

  // Clic ou Entrée sur une ville (carte, point groupé ou recherche) : la
  // ville est choisie et, si possible, sa première radio se lance.
  // - Une radio de cette ville joue déjà : rien n'est relancé.
  // - Radios déjà lues : la première joue, ici, pendant le geste.
  // - Lues, mais vides : la carte le dit.
  // - Pas encore lues : aucun son ; la carte dit « Choisis-la encore pour
  //   écouter », la lecture part, et le geste suivant joue.
  function chooseFromMap(id) {
    const board = peek(id)
    onChoose(id)
    if (isPlayingNow(player, { placeId: id })) {
      onPlayed()
      return CHOICE.PLAYED
    }
    if (board && board.stations.length > 0) {
      // Le son part ici, pendant le geste, sans rien attendre.
      playFromBoard(player, board, board.stations[0].id, themeSlug)
      onPlayed()
      return CHOICE.PLAYED
    }
    if (board) {
      onHint(id, NO_RADIO_HINT)
      return CHOICE.NO_RADIO
    }
    onHint(id, SECOND_CLICK_HINT)
    prefetch(id)
    return CHOICE.PENDING
  }

  // Choix d'une radio dans la recherche : sa ville est choisie, et la radio
  // joue, ici, pendant le geste. Ses radios sont déjà dans le cache (c'est
  // de là que vient la suggestion) : aucun appel réseau avant play(). Si le
  // cache a expiré entre-temps (5 minutes), on retombe sur le chemin d'une
  // ville : jamais de son après une attente.
  function chooseStation(id, stationId) {
    const board = peek(id)
    if (!board?.stations.some((station) => station.id === stationId)) return chooseFromMap(id)
    onChoose(id)
    if (!isPlayingNow(player, { stationId })) playFromBoard(player, board, stationId, themeSlug)
    onPlayed()
    return CHOICE.PLAYED
  }

  // La carte et la recherche reçoivent des fonctions stables (useCallback
  // sans dépendance), qui appellent toujours la dernière version des deux
  // fonctions ci-dessus : ainsi les 200 points de la carte (memo) ne sont
  // pas redessinés à chaque titre lu par le lecteur. La référence est mise
  // à jour après chaque affichage (useEffect), jamais pendant. L'appel reste
  // synchrone : play() part bien dans le geste.
  const latestRef = useRef({ chooseFromMap, chooseStation })
  useEffect(() => {
    latestRef.current = { chooseFromMap, chooseStation }
  })
  const stableChooseFromMap = useCallback((id) => latestRef.current.chooseFromMap(id), [])
  const stableChooseStation = useCallback((id, stationId) => latestRef.current.chooseStation(id, stationId), [])
  return { chooseFromMap: stableChooseFromMap, chooseStation: stableChooseStation }
}
