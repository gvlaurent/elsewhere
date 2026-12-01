// Rôle : la grille et la projection de la carte du monde (ELS-80, ADR-0017 ;
// carte Atlas, ELS-98, ADR-0027), partagées par deux programmes qui doivent
// dire la même chose :
// - web/scripts/build-pixel-art.js, qui dessine les cartes en gardant les
//   cases dont le centre est sur la terre : la carte en pixels
//   (world-map.svg, grille WORLD_MAP_GRID) et le fond en pointillé de la
//   carte Atlas (land-dots.svg, grille LAND_DOTS_GRID, deux fois plus fine) ;
// - la carte des lieux sur ordinateur, qui pose le point de chaque ville à
//   sa latitude et sa longitude, par-dessus ce fond.
// Si l'un changeait de projection sans l'autre, les villes tomberaient à
// côté de leur pays : un seul module, testé, l'évite. Les deux grilles ont
// les mêmes bornes (81° N, 57° S, -180°, 180°) : une seule projection.
//
// La projection est la plus simple qui soit (« équirectangulaire ») : la
// longitude va de gauche à droite et la latitude de haut en bas, en lignes
// droites et à pas égal. Aucune bibliothèque de cartes : quelques calculs.
// Pas d'import ici : le module tourne aussi bien dans Node (le script) que
// dans le navigateur.

// 120 colonnes de 3 degrés de longitude (de -180 à 180), et les latitudes
// de 81° N à 57° S (46 lignes de 3°). L'Antarctique et le Grand Nord,
// presque vides de radios, sont coupés, comme sur le prototype.
export const WORLD_MAP_GRID = Object.freeze({ columns: 120, rows: 46, cellDegrees: 3, northLatitude: 81 })

// Le fond en pointillé de la carte Atlas (ELS-98, ADR-0027) : les mêmes
// bornes, en cases de 1,5 degré (240 colonnes, 92 lignes), pour un
// pointillé plus fin que les pixels de la carte du prototype.
export const LAND_DOTS_GRID = Object.freeze({ columns: 240, rows: 92, cellDegrees: 1.5, northLatitude: 81 })

const WIDTH_DEGREES = WORLD_MAP_GRID.columns * WORLD_MAP_GRID.cellDegrees // 360
const HEIGHT_DEGREES = WORLD_MAP_GRID.rows * WORLD_MAP_GRID.cellDegrees // 138
const SOUTH_LATITUDE = WORLD_MAP_GRID.northLatitude - HEIGHT_DEGREES // -57

// Les proportions de la carte (largeur sur hauteur) : 360 degrés sur 138,
// soit environ 2,6. La carte Atlas les garde à toutes les tailles.
export const MAP_ASPECT_RATIO = WIDTH_DEGREES / HEIGHT_DEGREES

// Le centre d'une case de la grille, là où le script regarde s'il y a de la
// terre. Reçoit la colonne et la ligne (en partant de 0, en haut à gauche),
// et la grille (par défaut celle de la carte en pixels) ; renvoie
// { longitude, latitude } en degrés.
export function cellCenter(column, row, grid = WORLD_MAP_GRID) {
  return {
    longitude: -180 + (column + 0.5) * grid.cellDegrees,
    latitude: grid.northLatitude - (row + 0.5) * grid.cellDegrees,
  }
}

// La place d'un point sur la carte. Reçoit { latitude, longitude } en
// degrés (null pour un lieu sans position). Renvoie { x, y } : la fraction
// de la largeur (0 à gauche, 1 à droite) et de la hauteur (0 en haut, 1 en
// bas) de l'image, que l'écran transforme en pourcentages. Renvoie null si
// le lieu n'a pas de position, ou s'il est hors de la carte (au nord de
// 81° N ou au sud de 57° S) : pas d'antenne plutôt qu'une antenne fausse.
export function projectOnMap({ latitude, longitude }) {
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return null
  if (latitude > WORLD_MAP_GRID.northLatitude || latitude < SOUTH_LATITUDE) return null
  if (longitude < -180 || longitude > 180) return null
  return {
    x: (longitude + 180) / WIDTH_DEGREES,
    y: (WORLD_MAP_GRID.northLatitude - latitude) / HEIGHT_DEGREES,
  }
}
