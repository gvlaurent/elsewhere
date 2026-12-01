// Rôle : la navigation au clavier dans la carte Atlas de l'ordinateur
// (ELS-98, ADR-0027). Toutes les villes doivent être atteignables au
// clavier, sans imposer 200 arrêts de la touche Tab : la carte n'a qu'un
// seul arrêt (la technique du « tabindex itinérant » : un seul point a
// tabIndex 0, les autres -1), puis les flèches déplacent le focus d'un
// point à l'autre (PlacesMap.jsx).
//
// Fonction pure (aucun React) : testée seule dans map-keyboard.test.js.
import { MAP_ASPECT_RATIO } from './world-map-grid.js'

// Les touches qui ne dépendent pas de la géographie.
const FIXED_MOVES = {
  ArrowRight: (index, count) => Math.min(index + 1, count - 1),
  ArrowLeft: (index) => Math.max(index - 1, 0),
  Home: () => 0,
  End: (index, count) => count - 1,
}

// Reçoit :
// - points : les points de la carte, triés d'ouest en est (clusterPlaces) ;
// - index : la place du point qui a le focus ;
// - key : la touche (event.key) ;
// - size : { width, height }, la taille de la carte en pixels (pour
//   comparer les distances comme on les voit à l'écran) ;
// - modifiers : les touches de modification de l'événement ({ ctrlKey,
//   metaKey, altKey }, facultatif).
// Renvoie la place du point qui doit prendre le focus, ou null si la touche
// n'est pas pour la carte (Tab, Entrée… : le navigateur fait son travail).
// - Droite, Gauche : le point suivant ou précédent d'ouest en est ;
// - Haut, Bas : le point le plus proche dans cette direction ;
// - Début, Fin : le premier, le dernier ;
// - une lettre : la ville suivante dont le nom commence par elle (accents
//   ignorés), en repartant du début après la dernière.
// Aux bords, le focus reste sur place (renvoie index).
// Avec Ctrl, Cmd (meta) ou Alt enfoncé, renvoie toujours null : la touche
// est un raccourci du navigateur (Ctrl+R, Cmd+L, Alt+← pour revenir en
// arrière) que la carte ne doit jamais bloquer. Maj seule ne compte pas.
export function nextPointIndex(points, index, key, size, modifiers = {}) {
  if (modifiers.ctrlKey || modifiers.metaKey || modifiers.altKey) return null
  if (key in FIXED_MOVES) return FIXED_MOVES[key](index, points.length)
  if (key === 'ArrowUp' || key === 'ArrowDown') return verticalNeighbour(points, index, key === 'ArrowDown', size)
  if (/^\p{L}$/u.test(key)) return letterMatch(points, index, key)
  return null
}

// Le point le plus proche au-dessus (ou au-dessous) du point index, à vol
// d'oiseau à l'écran. On cherche d'abord dans un cône de 45° autour de la
// verticale : « Bas » descend vers une ville à peu près en dessous, plutôt
// que vers une ville voisine à peine plus basse mais loin sur le côté ; s'il
// n'y a rien dans le cône, n'importe quel point dans cette direction.
// Renvoie index s'il n'y a rien du tout dans cette direction.
function verticalNeighbour(points, index, isDown, { width, height }) {
  // Taille inconnue (avant la première mesure) : les proportions de la
  // carte (MAP_ASPECT_RATIO sur 1), qui suffisent pour comparer des distances.
  const mapWidth = width || MAP_ASPECT_RATIO
  const mapHeight = height || 1
  const from = points[index]
  let best = { index, inCone: false, distance: Infinity }
  points.forEach((point, candidate) => {
    const dy = (point.y - from.y) * mapHeight
    const dx = (point.x - from.x) * mapWidth
    if (isDown ? dy <= 0 : dy >= 0) return
    const inCone = Math.abs(dx) <= Math.abs(dy)
    const distance = Math.hypot(dx, dy)
    // Un point du cône passe toujours devant un point hors du cône.
    if ((inCone && !best.inCone) || (inCone === best.inCone && distance < best.distance)) {
      best = { index: candidate, inCone, distance }
    }
  })
  return best.index
}

// La première lettre d'un nom, en minuscule et sans accent : « Édimbourg »
// donne « e ». normalize('NFD') sépare la lettre de son accent, que le
// remplacement retire.
function initial(name) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').charAt(0).toLowerCase()
}

// Le point suivant (après index, en faisant le tour) dont une ville commence
// par la lettre. Renvoie null si aucune ville ne commence par elle.
function letterMatch(points, index, key) {
  const letter = initial(key)
  for (let step = 1; step <= points.length; step += 1) {
    const candidate = (index + step) % points.length
    if (points[candidate].places.some((place) => initial(place.name) === letter)) return candidate
  }
  return null
}
