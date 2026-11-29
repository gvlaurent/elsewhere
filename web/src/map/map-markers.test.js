// Tests des points des lieux sur la carte (ELS-70, ADR-0019) : chaque lieu
// qui a une position tombe dans une case de la grille de la carte ; les
// lieux d'une même case forment un seul point, centré sur la case, pour
// que deux points ne se chevauchent jamais, même avec 200 lieux.
import { describe, expect, it } from 'vitest'
import { placeDots } from './map-markers.js'
import { WORLD_MAP_GRID } from './world-map-grid.js'

const LAGOS = { id: 2, name: 'Lagos', latitude: 6.45, longitude: 3.39 }
const ACCRA = { id: 3, name: 'Accra', latitude: 5.56, longitude: -0.2 }
const DAKAR = { id: 1, name: 'Dakar', latitude: 14.69, longitude: -17.44 }
// Ikeja est à quelques kilomètres de Lagos : même case de 3° que Lagos.
const IKEJA = { id: 4, name: 'Ikeja', latitude: 6.6, longitude: 3.35 }
const NOWHERE = { id: 9, name: 'Sans position', latitude: null, longitude: null }

describe('Points des lieux sur la carte', () => {
  it('un point par case qui a des lieux, au centre de la case, triés d’ouest en est', () => {
    const dots = placeDots([LAGOS, NOWHERE, DAKAR])

    expect(dots.map((dot) => dot.places.map((place) => place.name))).toEqual([['Dakar'], ['Lagos']])
    const lagos = dots[1]
    // 3,39° E tombe dans la colonne 61 (de 3° à 6° E), 6,45° N dans la ligne 24.
    expect(lagos).toMatchObject({ key: '61-24', column: 61, row: 24 })
    expect(lagos.x).toBeCloseTo(61.5 / WORLD_MAP_GRID.columns, 5)
    expect(lagos.y).toBeCloseTo(24.5 / WORLD_MAP_GRID.rows, 5)
  })

  it('les lieux d’une même case forment un seul point, dans l’ordre reçu (celui de l’API)', () => {
    const dots = placeDots([IKEJA, LAGOS, ACCRA])

    expect(dots.map((dot) => dot.places.map((place) => place.name))).toEqual([['Accra'], ['Ikeja', 'Lagos']])
  })

  it('avec 200 lieux, jamais deux points dans la même case', () => {
    const places = Array.from({ length: 200 }, (_, index) => ({
      id: index,
      name: `Lieu ${index}`,
      latitude: -50 + ((index * 7) % 120),
      longitude: -170 + ((index * 13) % 340),
    }))

    const dots = placeDots(places)

    expect(new Set(dots.map((dot) => dot.key)).size).toBe(dots.length)
    expect(dots.flatMap((dot) => dot.places)).toHaveLength(200)
  })

  it('un lieu au bord est de la carte (180° E) reste dans la dernière colonne', () => {
    const [dot] = placeDots([{ id: 5, name: 'Bord', latitude: 0, longitude: 180 }])

    expect(dot.column).toBe(WORLD_MAP_GRID.columns - 1)
  })
})
