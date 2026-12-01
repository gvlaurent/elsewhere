// Tests des points des villes sur la carte Atlas (ELS-98, ADR-0027) :
// chaque ville qui a une position est projetée en pixels sur la carte telle
// qu'elle est affichée ; les villes à moins de 12 px l'une de l'autre
// forment un point groupé, pour que toutes restent atteignables, même en
// Europe avec 200 villes.
import { describe, expect, it } from 'vitest'
import { CLUSTER_DISTANCE_PX, clusterPlaces } from './map-markers.js'
import { projectOnMap } from './world-map-grid.js'

const LAGOS = { id: 2, name: 'Lagos', latitude: 6.45, longitude: 3.39 }
const ACCRA = { id: 3, name: 'Accra', latitude: 5.56, longitude: -0.2 }
const DAKAR = { id: 1, name: 'Dakar', latitude: 14.69, longitude: -17.44 }
// Ikeja est à quelques kilomètres de Lagos.
const IKEJA = { id: 4, name: 'Ikeja', latitude: 6.6, longitude: 3.35 }
const NOWHERE = { id: 9, name: 'Sans position', latitude: null, longitude: null }

// Une carte de 1000 px de large (et 383 px de haut : 360° sur 138°).
const SIZE = { width: 1000, height: 383 }

describe('Points des villes sur la carte', () => {
  it('le seuil de regroupement est d’environ 12 px à l’écran', () => {
    expect(CLUSTER_DISTANCE_PX).toBe(12)
  })

  it('une ville seule a son point à sa place exacte ; triés d’ouest en est ; sans position, pas de point', () => {
    const points = clusterPlaces([LAGOS, NOWHERE, DAKAR], SIZE)

    expect(points.map((point) => point.places.map((place) => place.name))).toEqual([['Dakar'], ['Lagos']])
    const exact = projectOnMap(LAGOS)
    expect(points[1].x).toBeCloseTo(exact.x, 6)
    expect(points[1].y).toBeCloseTo(exact.y, 6)
    expect(points[1].key).toBe('2')
  })

  it('des villes à moins de 12 px forment un seul point, au milieu d’elles, dans l’ordre reçu', () => {
    const points = clusterPlaces([IKEJA, LAGOS, ACCRA], SIZE)

    // Lagos et Ikeja sont à moins d'un pixel ; Accra, à 10 px de leur
    // milieu sur cette carte, les rejoint aussi.
    expect(points).toHaveLength(1)
    expect(points[0].places.map((place) => place.name)).toEqual(['Ikeja', 'Lagos', 'Accra'])
    expect(points[0].key).toBe('2-3-4')
    const xs = [IKEJA, LAGOS, ACCRA].map((place) => projectOnMap(place).x)
    expect(points[0].x).toBeCloseTo((xs[0] + xs[1] + xs[2]) / 3, 6)
  })

  it('sur une carte plus large, les mêmes villes se séparent', () => {
    const points = clusterPlaces([IKEJA, LAGOS, ACCRA], { width: 4000, height: 1533 })

    expect(points.map((point) => point.places.map((place) => place.name))).toEqual([['Accra'], ['Ikeja', 'Lagos']])
  })

  it('taille encore inconnue (avant la première mesure) : aucun regroupement', () => {
    const points = clusterPlaces([IKEJA, LAGOS, ACCRA], { width: 0, height: 0 })

    expect(points).toHaveLength(3)
  })

  it('avec 200 villes, chaque ville est dans un seul point, et deux points restent à au moins 12 px', () => {
    const places = Array.from({ length: 200 }, (_, index) => ({
      id: index,
      name: `Ville ${index}`,
      latitude: -50 + ((index * 7) % 120),
      longitude: -170 + ((index * 13) % 340),
    }))

    const points = clusterPlaces(places, SIZE)

    expect(points.flatMap((point) => point.places)).toHaveLength(200)
    expect(new Set(points.map((point) => point.key)).size).toBe(points.length)
    for (let a = 0; a < points.length; a += 1) {
      for (let b = a + 1; b < points.length; b += 1) {
        const distance = Math.hypot((points[a].x - points[b].x) * SIZE.width, (points[a].y - points[b].y) * SIZE.height)
        expect(distance).toBeGreaterThanOrEqual(CLUSTER_DISTANCE_PX)
      }
    }
  })

  it('une file de villes espacées de 10 px ne devient pas un seul grand groupe (pas d’enchaînement)', () => {
    // Dix villes sur l'équateur, à 10 px l'une de l'autre sur cette carte :
    // de proche en proche, elles formeraient un seul point de 10 villes.
    const degreesFor10px = (10 / SIZE.width) * 360
    const line = Array.from({ length: 10 }, (_, index) => ({
      id: index + 1,
      name: `Ville ${index}`,
      latitude: 0,
      longitude: index * degreesFor10px,
    }))

    const points = clusterPlaces(line, SIZE)

    expect(points.length).toBeGreaterThanOrEqual(4)
    expect(Math.max(...points.map((point) => point.places.length))).toBeLessThanOrEqual(3)
  })
})

