// Rôle : choisir une ville, ou lancer une de ses radios, depuis la carte
// Atlas de l'ordinateur (clic ou Entrée sur une ville, ELS-98), depuis la
// recherche au-dessus d'elle (une ville ou une radio, ELS-99), et depuis
// une ligne de la vue Mes moments (la radio du moment, ELS-104). Sorti de
// PlacesDesktop.jsx pour que la règle du son vive en un seul endroit ;
// depuis ELS-104, il est appelé une seule fois, par le fournisseur commun à
// la carte et à la colonne (MapChoiceProvider.jsx).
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

// Ce qu'a donné un choix, pour la recherche et les lignes de Mes moments :
// 'played' (une radio joue, ou jouait déjà), 'pending' (radios pas encore
// lues : le geste suivant jouera), 'no-radio' (aucune radio en direct dans
// la ville) ou 'not-live' (la radio demandée n'est plus en direct dans sa
// ville, ELS-104).
export const CHOICE = Object.freeze({ PLAYED: 'played', PENDING: 'pending', NO_RADIO: 'no-radio', NOT_LIVE: 'not-live' })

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
//   thème du filtre (use-map-choice.js) ;
// - peekAll(id), prefetchAll(id) : le même cache, sans thème : toutes les
//   radios de la ville (pour la radio d'un moment, ELS-104) ;
// - onChoose(id) : la ville est choisie sur la carte ;
// - onHint(id, text) : un indice pour la carte (radios pas encore lues, ou
//   aucune radio) ;
// - onPlayed() : une radio de la ville joue (la colonne montre l'Écoute).
// Renvoie { chooseFromMap(id), chooseStation(id, stationId),
// replayStation(id, stationId) }, trois fonctions stables (les mêmes à
// chaque affichage), qui renvoient CHOICE.
export function useChooseOrPlay({ themeSlug, peek, prefetch, peekAll, prefetchAll, onChoose, onHint, onPlayed }) {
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

  // Clic sur une ligne de Mes moments (ELS-104) : la ville du moment est
  // choisie et, si possible, sa radio à lui se relance. Le tableau lu est
  // celui de toute la ville, sans le thème du filtre : la radio d'un moment
  // n'est pas forcément de ce thème. La colonne reste sur Mes moments (pas
  // de onPlayed) : le mini-lecteur montre la radio.
  // - Cette radio joue déjà : rien n'est relancé.
  // - Tableau pas encore lu : aucun son, la lecture part, le geste suivant
  //   joue (PENDING).
  // - La radio n'est plus dans le tableau : NOT_LIVE. Jamais une autre
  //   radio de la ville à sa place : ce ne serait pas le moment gardé.
  // - Sinon, elle joue ici, pendant le geste, sans rien attendre.
  function replayStation(id, stationId) {
    const board = peekAll(id)
    onChoose(id)
    if (isPlayingNow(player, { stationId })) return CHOICE.PLAYED
    if (!board) {
      prefetchAll(id)
      return CHOICE.PENDING
    }
    if (!board.stations.some((station) => station.id === stationId)) return CHOICE.NOT_LIVE
    // Sans thème : on n'est pas entré par un filtre, mais par un moment.
    playFromBoard(player, board, stationId, null)
    return CHOICE.PLAYED
  }

  // La carte, la recherche et la colonne reçoivent des fonctions stables
  // (useCallback sans dépendance), qui appellent toujours la dernière
  // version des fonctions ci-dessus : ainsi les 200 points de la carte
  // (memo) ne sont pas redessinés à chaque titre lu par le lecteur. La
  // référence est mise à jour après chaque affichage (useEffect), jamais
  // pendant. L'appel reste synchrone : play() part bien dans le geste.
  const latestRef = useRef({ chooseFromMap, chooseStation, replayStation })
  useEffect(() => {
    latestRef.current = { chooseFromMap, chooseStation, replayStation }
  })
  const stableChooseFromMap = useCallback((id) => latestRef.current.chooseFromMap(id), [])
  const stableChooseStation = useCallback((id, stationId) => latestRef.current.chooseStation(id, stationId), [])
  const stableReplayStation = useCallback((id, stationId) => latestRef.current.replayStation(id, stationId), [])
  return { chooseFromMap: stableChooseFromMap, chooseStation: stableChooseStation, replayStation: stableReplayStation }
}
