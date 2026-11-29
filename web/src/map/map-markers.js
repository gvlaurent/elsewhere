// Rôle : la place des antennes des lieux sur la carte du monde, dans la
// version ordinateur (ELS-80, ADR-0017). Chaque lieu qui a une position
// reçoit une antenne à sa place projetée (world-map-grid.js).
//
// Deux lieux proches, comme Lagos et Accra (à peine plus d'une case de la
// carte), auraient des antennes l'une sur l'autre : on ne pourrait plus
// cliquer que celle du dessus. On repère donc ces paires ici ; le CSS
// (index.css, .map-antenna) les écarte ensuite, chacune de son côté, juste
// assez pour que leurs zones cliquables ne se chevauchent pas, à la largeur
// où la carte est réellement affichée. Si la carte est assez large, le
// décalage tombe à zéro.
import { WORLD_MAP_GRID, projectOnMap } from './world-map-grid.js'

// Largeur de la carte à la plus petite taille de la version ordinateur, en
// pixels : 1024 px d'écran, moins le menu (240 px) et les marges (96 px).
const NARROWEST_MAP_PX = 688
const PX_PER_CELL = NARROWEST_MAP_PX / WORLD_MAP_GRID.columns // ≈ 5,7 px

// Zone cliquable d'une antenne (index.css, .map-antenna__button), en
// pixels : au-delà des 24 × 24 px demandés (WCAG 2.5.8).
const BUTTON_WIDTH_PX = 26
const BUTTON_HEIGHT_PX = 34

// Deux antennes sont « proches » si leurs zones se chevauchent sur la carte
// la plus étroite : moins d'une largeur de bouton de côté, et moins d'une
// hauteur de bouton de haut en bas. Exprimé en cases de la carte.
const CLOSE_X_CELLS = BUTTON_WIDTH_PX / PX_PER_CELL
const CLOSE_Y_CELLS = BUTTON_HEIGHT_PX / PX_PER_CELL

// Reçoit les lieux de GET /api/places ({ id, latitude, longitude, … }).
// Renvoie, triées d'ouest en est, les antennes à dessiner :
// [{ place, x, y, side, gapCells }], où :
// - x, y : la place du lieu, en fraction de la largeur et de la hauteur ;
// - side : -1 si l'antenne s'écarte vers la gauche, 1 vers la droite, 0 si
//   elle reste en place ;
// - gapCells : l'écart réel avec sa voisine trop proche, en cases (0 sans
//   voisine). Le CSS en tire le décalage à appliquer.
// Un lieu sans position, ou hors de la carte, n'a pas d'antenne.
// Limite connue : les lieux sont écartés deux par deux. Trois lieux serrés
// demanderaient une autre règle (aucun cas parmi les lieux de départ).
export function placeMarkers(places) {
  const markers = places
    .map((place) => ({ place, point: projectOnMap(place) }))
    .filter(({ point }) => point !== null)
    .map(({ place, point }) => ({ place, x: point.x, y: point.y, side: 0, gapCells: 0 }))
    .sort((a, b) => a.x - b.x)

  for (let i = 0; i < markers.length; i += 1) {
    const west = markers[i]
    if (west.side !== 0) continue
    // La première voisine à l'est, encore libre, qui chevauche celle-ci.
    const east = markers.slice(i + 1).find((candidate) => candidate.side === 0 && areClose(west, candidate))
    if (!east) continue
    const gapCells = (east.x - west.x) * WORLD_MAP_GRID.columns
    Object.assign(west, { side: -1, gapCells })
    Object.assign(east, { side: 1, gapCells })
  }
  return markers
}

// Dit si deux antennes se chevauchent sur la carte la plus étroite. Reçoit
// les deux antennes ({ x, y } en fractions) ; renvoie un booléen.
function areClose(a, b) {
  const dx = Math.abs(a.x - b.x) * WORLD_MAP_GRID.columns
  const dy = Math.abs(a.y - b.y) * WORLD_MAP_GRID.rows
  return dx < CLOSE_X_CELLS && dy < CLOSE_Y_CELLS
}
