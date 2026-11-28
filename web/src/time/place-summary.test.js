// Tests de la ligne qui résume un lieu, « 21 h 58 · 7 radios en direct »,
// commune à l'écran des lieux et au tableau du direct.
import { describe, expect, it } from 'vitest'
import { placeSummary } from './place-summary.js'

const INSTANT = new Date('2026-11-28T21:58:00Z')

describe('placeSummary', () => {
  it("donne l'heure locale du lieu et son nombre de radios", () => {
    expect(placeSummary({ timezone: 'Africa/Lagos', stationCount: 10 }, INSTANT)).toBe('22 h 58 · 10 radios en direct')
  })

  it('écrit « radio » au singulier pour une seule radio', () => {
    expect(placeSummary({ timezone: 'Africa/Dakar', stationCount: 1 }, INSTANT)).toBe('21 h 58 · 1 radio en direct')
  })

  it("omet l'heure quand le fuseau est inconnu, sans rien inventer", () => {
    expect(placeSummary({ timezone: 'Nulle/Part', stationCount: 0 }, INSTANT)).toBe('0 radios en direct')
  })
})
