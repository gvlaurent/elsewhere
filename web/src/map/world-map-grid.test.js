// Tests de la projection de la carte du monde en pixels (ELS-80,
// ADR-0017) : la même grille dessine la carte (web/scripts/build-pixel-art.js)
// et place les antennes des lieux. Chaque lieu de départ doit tomber dans
// son pays, et sur une case de terre de la carte dessinée (à une case près :
// une ville au bord de la mer peut avoir sa case dans l'eau).
import { describe, expect, it } from 'vitest'
import landDotsSvg from '../assets/atlas/land-dots.svg?raw'
import worldMapSvg from '../assets/pixel/world-map.svg?raw'
import { LAND_DOTS_GRID, MAP_ASPECT_RATIO, WORLD_MAP_GRID, cellCenter, projectOnMap } from './world-map-grid.js'

// Les six lieux de départ (api/src/config/starting-places.js, migration
// 004), et le rectangle de leur pays (longitudes, latitudes approchées,
// d'ouest en est et du sud au nord).
const CITIES = [
  { name: 'Lagos', latitude: 6.45, longitude: 3.39, country: 'Nigeria', box: [2.67, 14.68, 4.27, 13.89] },
  { name: 'Lisbonne', latitude: 38.73, longitude: -9.15, country: 'Portugal', box: [-9.53, -6.19, 36.96, 42.15] },
  { name: 'Bogotá', latitude: 4.61, longitude: -74.08, country: 'Colombie', box: [-79.0, -66.85, -4.23, 12.46] },
  { name: 'Dakar', latitude: 14.69, longitude: -17.44, country: 'Sénégal', box: [-17.54, -11.35, 12.31, 16.69] },
  { name: 'Accra', latitude: 5.56, longitude: -0.2, country: 'Ghana', box: [-3.26, 1.2, 4.74, 11.17] },
  { name: 'Istanbul', latitude: 41.01, longitude: 28.95, country: 'Turquie', box: [25.66, 44.82, 35.81, 42.11] },
]

// Les cases de terre de la carte dessinée, lues dans world-map.svg : chaque
// carré y commence par « M<colonne + 0,1> <ligne + 0,1> ». Renvoie un
// ensemble de « colonne,ligne ».
function landCells() {
  const cells = new Set()
  for (const [, x, y] of worldMapSvg.matchAll(/M([\d.]+) ([\d.]+)h/g)) {
    cells.add(`${Math.round(Number(x) - 0.1)},${Math.round(Number(y) - 0.1)}`)
  }
  return cells
}

// Les cases de terre du fond en pointillé de la carte Atlas (ELS-98), lues
// dans land-dots.svg : chaque point y est « M<colonne + 0,5> <ligne + 0,5>h ».
// Renvoie un ensemble de « colonne,ligne ».
function landDotCells() {
  const cells = new Set()
  for (const [, x, y] of landDotsSvg.matchAll(/M([\d.]+) ([\d.]+)h/g)) {
    cells.add(`${Math.round(Number(x) - 0.5)},${Math.round(Number(y) - 0.5)}`)
  }
  return cells
}

describe('Projection de la carte du monde', () => {
  it('la grille est celle de la carte dessinée : 120 × 46 cases de 3 degrés, de 81° N à 57° S', () => {
    expect(WORLD_MAP_GRID).toEqual({ columns: 120, rows: 46, cellDegrees: 3, northLatitude: 81 })
    expect(worldMapSvg).toContain('viewBox="0 0 120 46"')
    // Le centre de la première et de la dernière case.
    expect(cellCenter(0, 0)).toEqual({ longitude: -178.5, latitude: 79.5 })
    expect(cellCenter(119, 45)).toEqual({ longitude: 178.5, latitude: -55.5 })
  })

  it('le fond en pointillé de la carte Atlas (ELS-98) : même projection et mêmes bornes, cases de 1,5 degré', () => {
    expect(LAND_DOTS_GRID).toEqual({ columns: 240, rows: 92, cellDegrees: 1.5, northLatitude: 81 })
    expect(landDotsSvg).toContain('viewBox="0 0 240 92"')
    expect(cellCenter(0, 0, LAND_DOTS_GRID)).toEqual({ longitude: -179.25, latitude: 80.25 })
    expect(cellCenter(239, 91, LAND_DOTS_GRID)).toEqual({ longitude: 179.25, latitude: -56.25 })
    // Les proportions de la carte : 360 degrés de large sur 138 de haut.
    expect(MAP_ASPECT_RATIO).toBeCloseTo(360 / 138, 10)
    // Aucune couleur dans le fichier : il sert de masque, la couleur vient
    // du jeton --pointille-carte (CSS).
    expect(landDotsSvg).not.toMatch(/#[0-9a-f]{3,6}/i)
  })

  it('place un point en fraction de la largeur et de la hauteur de la carte', () => {
    expect(projectOnMap({ latitude: 81, longitude: -180 })).toEqual({ x: 0, y: 0 })
    expect(projectOnMap({ latitude: -57, longitude: 180 })).toEqual({ x: 1, y: 1 })
    // Lagos : colonne 61, ligne 24 de la grille.
    const lagos = projectOnMap({ latitude: 6.45, longitude: 3.39 })
    expect(Math.floor(lagos.x * 120)).toBe(61)
    expect(Math.floor(lagos.y * 46)).toBe(24)
  })

  it('un lieu sans position, ou hors de la carte (Grand Nord, Antarctique), n’a pas de place', () => {
    expect(projectOnMap({ latitude: null, longitude: null })).toBeNull()
    expect(projectOnMap({ latitude: 6.45, longitude: null })).toBeNull()
    expect(projectOnMap({ latitude: 85, longitude: 10 })).toBeNull()
    expect(projectOnMap({ latitude: -70, longitude: 10 })).toBeNull()
  })

  it.each(CITIES)('$name tombe dans son pays ($country), sur la terre de la carte', ({ latitude, longitude, box }) => {
    const point = projectOnMap({ latitude, longitude })
    const [west, east, south, north] = box
    const northWest = projectOnMap({ latitude: north, longitude: west })
    const southEast = projectOnMap({ latitude: south, longitude: east })
    // Dans le rectangle du pays, une fois projeté (le nord en haut).
    expect(point.x).toBeGreaterThanOrEqual(northWest.x)
    expect(point.x).toBeLessThanOrEqual(southEast.x)
    expect(point.y).toBeGreaterThanOrEqual(northWest.y)
    expect(point.y).toBeLessThanOrEqual(southEast.y)

    // Sa case, ou une case voisine, est de la terre sur la carte dessinée.
    const land = landCells()
    const column = Math.floor(point.x * WORLD_MAP_GRID.columns)
    const row = Math.floor(point.y * WORLD_MAP_GRID.rows)
    const neighbours = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => `${column + dx},${row + dy}`))
    expect(neighbours.some((cell) => land.has(cell))).toBe(true)

    // Et sur le fond en pointillé de la carte Atlas (ELS-98), à un point près.
    const dots = landDotCells()
    const dotColumn = Math.floor(point.x * LAND_DOTS_GRID.columns)
    const dotRow = Math.floor(point.y * LAND_DOTS_GRID.rows)
    const dotNeighbours = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => `${dotColumn + dx},${dotRow + dy}`))
    expect(dotNeighbours.some((cell) => dots.has(cell))).toBe(true)
  })
})
