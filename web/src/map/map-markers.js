// Rôle : la place des lieux sur la carte du monde, dans la version
// ordinateur (ELS-80, ADR-0017 ; carte dense, ELS-70, ADR-0019).
//
// Avec la capitale de chaque pays, environ 200 lieux tombent sur une carte
// de 120 × 46 cases : en Europe, en Afrique de l'Ouest ou dans les
// Caraïbes, des antennes posées à leur place exacte se chevaucheraient.
// Chaque lieu est donc rangé dans la case de la grille où il tombe
// (world-map-grid.js, la même que le dessin de la carte), et les lieux
// d'une même case forment un seul point, posé au centre de la case. Deux
// points ne peuvent ainsi jamais se chevaucher, quelle que soit la largeur
// de la carte : chacun occupe sa propre case.
import { WORLD_MAP_GRID, projectOnMap } from './world-map-grid.js'

// Reçoit les lieux de GET /api/places ({ id, latitude, longitude, … }),
// déjà triés par l'API (par pays, puis par nom).
// Renvoie les points à dessiner, triés d'ouest en est puis du nord au sud :
// [{ key, column, row, x, y, places }], où :
// - key : « colonne-ligne », unique par point (clé React) ;
// - column, row : la case, en partant de 0 en haut à gauche ;
// - x, y : le centre de la case, en fraction de la largeur et de la hauteur ;
// - places : les lieux de la case, dans l'ordre reçu ; le premier est celui
//   qu'un clic choisit.
// Un lieu sans position, ou hors de la carte, n'a pas de point (il reste
// dans le menu « Lieu »).
export function placeDots(places) {
  const dots = new Map()
  for (const place of places) {
    const point = projectOnMap(place)
    if (point === null) continue
    // Math.min : un lieu pile au bord est (180°) ou au bord sud donnerait
    // une case juste hors de la grille ; il reste dans la dernière.
    const column = Math.min(Math.floor(point.x * WORLD_MAP_GRID.columns), WORLD_MAP_GRID.columns - 1)
    const row = Math.min(Math.floor(point.y * WORLD_MAP_GRID.rows), WORLD_MAP_GRID.rows - 1)
    const key = `${column}-${row}`
    if (!dots.has(key)) {
      dots.set(key, {
        key,
        column,
        row,
        x: (column + 0.5) / WORLD_MAP_GRID.columns,
        y: (row + 0.5) / WORLD_MAP_GRID.rows,
        places: [],
      })
    }
    dots.get(key).places.push(place)
  }
  return [...dots.values()].sort((a, b) => a.column - b.column || a.row - b.row)
}
