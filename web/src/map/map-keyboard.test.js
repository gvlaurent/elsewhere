// Tests de la navigation au clavier dans la carte (ELS-98, ADR-0027) : un
// seul arrêt de la touche Tab dans la carte, puis les flèches vont au point
// voisin, Début et Fin au premier et au dernier, et une lettre saute à la
// ville suivante qui commence par elle.
import { describe, expect, it } from 'vitest'
import { nextPointIndex } from './map-keyboard.js'

// Des points déjà triés d'ouest en est (comme clusterPlaces les renvoie),
// en fraction de la carte.
const POINTS = [
  { x: 0.1, y: 0.5, places: [{ name: 'Bogotá' }] },
  { x: 0.45, y: 0.2, places: [{ name: 'Édimbourg' }] },
  { x: 0.46, y: 0.6, places: [{ name: 'Lagos' }, { name: 'Accra' }] },
  { x: 0.5, y: 0.25, places: [{ name: 'Berlin' }] },
  { x: 0.9, y: 0.3, places: [{ name: 'Séoul' }] },
]
const SIZE = { width: 1000, height: 400 }

describe('Navigation au clavier dans la carte', () => {
  it('droite et gauche : le point suivant ou précédent d’ouest en est, sans faire le tour', () => {
    expect(nextPointIndex(POINTS, 0, 'ArrowRight', SIZE)).toBe(1)
    expect(nextPointIndex(POINTS, 4, 'ArrowRight', SIZE)).toBe(4)
    expect(nextPointIndex(POINTS, 1, 'ArrowLeft', SIZE)).toBe(0)
    expect(nextPointIndex(POINTS, 0, 'ArrowLeft', SIZE)).toBe(0)
  })

  it('haut et bas : le point le plus proche dans cette direction, sinon on reste', () => {
    // Sous Édimbourg : Lagos, à peu près en dessous, plutôt que Berlin, à
    // peine plus bas mais loin sur le côté (hors du cône de 45°).
    expect(nextPointIndex(POINTS, 1, 'ArrowDown', SIZE)).toBe(2)
    // Au-dessus de Lagos : Berlin, le plus proche dans le cône.
    expect(nextPointIndex(POINTS, 2, 'ArrowUp', SIZE)).toBe(3)
    // Au-dessus de Bogotá, rien dans le cône : le plus proche plus haut (Édimbourg).
    expect(nextPointIndex(POINTS, 0, 'ArrowUp', SIZE)).toBe(1)
    // Rien au-dessus d'Édimbourg.
    expect(nextPointIndex(POINTS, 1, 'ArrowUp', SIZE)).toBe(1)
  })

  it('Début et Fin : le premier et le dernier point', () => {
    expect(nextPointIndex(POINTS, 2, 'Home', SIZE)).toBe(0)
    expect(nextPointIndex(POINTS, 2, 'End', SIZE)).toBe(4)
  })

  it('une lettre : la ville suivante qui commence par elle, accents ignorés, en faisant le tour', () => {
    expect(nextPointIndex(POINTS, 0, 'b', SIZE)).toBe(3)
    expect(nextPointIndex(POINTS, 3, 'b', SIZE)).toBe(0)
    expect(nextPointIndex(POINTS, 0, 'E', SIZE)).toBe(1)
    expect(nextPointIndex(POINTS, 0, 's', SIZE)).toBe(4)
    // Une ville d'un point groupé compte aussi (Accra, avec Lagos).
    expect(nextPointIndex(POINTS, 0, 'a', SIZE)).toBe(2)
  })

  it('Ctrl, Cmd (meta) ou Alt enfoncé : null, la touche reste au navigateur (Ctrl+R, Cmd+L, Alt+←)', () => {
    expect(nextPointIndex(POINTS, 0, 'b', SIZE, { ctrlKey: true })).toBeNull()
    expect(nextPointIndex(POINTS, 0, 'l', SIZE, { metaKey: true })).toBeNull()
    expect(nextPointIndex(POINTS, 1, 'ArrowLeft', SIZE, { altKey: true })).toBeNull()
    // Maj seule ne compte pas : une majuscule reste une lettre.
    expect(nextPointIndex(POINTS, 0, 'B', SIZE, { shiftKey: true })).toBe(3)
  })

  it('une autre touche, ou aucune ville pour cette lettre : null (la touche n’est pas pour la carte)', () => {
    expect(nextPointIndex(POINTS, 0, 'Tab', SIZE)).toBeNull()
    expect(nextPointIndex(POINTS, 0, 'z', SIZE)).toBeNull()
  })
})
