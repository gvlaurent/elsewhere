// Rôle : la règle du tiroir du passeport sur téléphone (ELS-110,
// ADR-0030). Le tiroir a trois hauteurs :
//
//   'collapsed' (replié, ~100 px) : la poignée et le mini-lecteur ;
//   'half' (mi-hauteur, ~60 % de l'écran) : la vue Écoute ;
//   'full' (plein écran, le haut à 64 px) : Passeport, Mes moments,
//          Compte ou Connexion.
//
// La hauteur n'est pas un état caché du composant : elle se déduit de
// l'adresse (la vue, passport-views.js) et de l'état de navigation
// (location.state.drawer). Ouvrir le tiroir, c'est donc naviguer : chaque
// hauteur ouverte a son entrée dans l'historique, et le bouton retour du
// téléphone ramène à la hauteur d'avant au lieu de quitter le site.
//
// Ce fichier dit aussi où mène un glissement de la poignée : une distance
// suffisante, ou un geste court mais rapide (un « lancer »).
//
// Fonctions pures (sans React ni navigateur) : testées seules
// (drawer-heights.test.js).

// Les vues qui s'ouvrent en plein écran. La vue Écoute n'y est pas : elle
// est repliée ou à mi-hauteur.
const FULL_VIEWS = new Set(['passport', 'moments', 'account', 'login'])

// Un glissement compte s'il parcourt au moins cette distance (en pixels)…
const MIN_DISTANCE = 48
// … ou s'il va au moins à cette vitesse (pixels par milliseconde), sur une
// distance qui n'est pas une simple secousse du doigt.
const MIN_SPEED = 0.4
const MIN_FLICK_DISTANCE = 12

// Reçoit la vue de l'adresse (ce que renvoie viewForPath, null compris) et
// location.state (n'importe quoi : il vient de l'historique du navigateur).
// Renvoie la hauteur du tiroir : 'collapsed', 'half' ou 'full'.
export function drawerHeightFor(view, state) {
  if (FULL_VIEWS.has(view)) return 'full'
  // Une adresse sans vue (la page « introuvable ») s'affiche derrière le
  // tiroir replié.
  if (view !== 'listen') return 'collapsed'
  return state?.drawer === 'half' ? 'half' : 'collapsed'
}

// Reçoit un glissement de la poignée : { deltaY } (le déplacement vertical
// en pixels, négatif vers le haut) et { durationMs } (sa durée). Renvoie
// 'up', 'down', ou null si le geste est trop petit pour compter.
export function dragDirection({ deltaY, durationMs }) {
  const distance = Math.abs(deltaY)
  // Math.max : une durée nulle (deux événements dans la même milliseconde)
  // ne divise jamais par zéro.
  const speed = distance / Math.max(durationMs, 1)
  const counts = distance >= MIN_DISTANCE || (distance >= MIN_FLICK_DISTANCE && speed >= MIN_SPEED)
  if (!counts) return null
  return deltaY < 0 ? 'up' : 'down'
}

// L'ordre des hauteurs, de la plus basse à la plus haute.
const ORDER = ['collapsed', 'half', 'full']

// Reçoit la hauteur actuelle et une direction ('up', 'down' ou null).
// Renvoie la hauteur voisine dans cette direction, ou la même aux bouts.
export function heightAfter(height, direction) {
  const index = ORDER.indexOf(height)
  if (direction === 'up') return ORDER[Math.min(index + 1, ORDER.length - 1)]
  if (direction === 'down') return ORDER[Math.max(index - 1, 0)]
  return height
}
