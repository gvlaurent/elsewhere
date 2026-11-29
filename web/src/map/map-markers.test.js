// Tests de la place des antennes sur la carte (ELS-80, ADR-0017) : chaque
// lieu qui a une position reçoit une antenne à sa place projetée ; deux
// lieux trop proches (Lagos et Accra) sont repérés, pour être écartés juste
// assez pour rester cliquables tous les deux.
import { describe, expect, it } from 'vitest'
import { placeMarkers } from './map-markers.js'

const LAGOS = { id: 2, name: 'Lagos', latitude: 6.45, longitude: 3.39 }
const ACCRA = { id: 3, name: 'Accra', latitude: 5.56, longitude: -0.2 }
const DAKAR = { id: 1, name: 'Dakar', latitude: 14.69, longitude: -17.44 }
const NOWHERE = { id: 9, name: 'Sans position', latitude: null, longitude: null }

describe('Antennes sur la carte', () => {
  it('une antenne par lieu qui a une position, à sa place en fraction de la carte', () => {
    const markers = placeMarkers([DAKAR, NOWHERE, LAGOS])

    expect(markers.map((marker) => marker.place.name)).toEqual(['Dakar', 'Lagos'])
    const lagos = markers.find((marker) => marker.place.id === 2)
    expect(lagos.x).toBeCloseTo((3.39 + 180) / 360, 5)
    expect(lagos.y).toBeCloseTo((81 - 6.45) / 138, 5)
  })

  it('un lieu seul n’est pas déplacé', () => {
    const [dakar] = placeMarkers([DAKAR, LAGOS])

    expect(dakar).toMatchObject({ side: 0, gapCells: 0 })
  })

  it('deux lieux proches s’écartent l’un de l’autre : l’ouest à gauche, l’est à droite', () => {
    const markers = placeMarkers([LAGOS, ACCRA, DAKAR])
    const accra = markers.find((marker) => marker.place.id === 3)
    const lagos = markers.find((marker) => marker.place.id === 2)

    expect(accra.side).toBe(-1)
    expect(lagos.side).toBe(1)
    // L'écart réel entre eux, en cases de la carte (3 degrés) : le CSS en
    // tire le décalage nécessaire à la largeur affichée.
    expect(accra.gapCells).toBeCloseTo(3.59 / 3, 5)
    expect(lagos.gapCells).toBeCloseTo(3.59 / 3, 5)
  })
})
