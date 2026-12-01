// Tests des textes des écrans du passeport.
import { describe, expect, it } from 'vitest'
import { formatCountryCount, formatKeptCount, formatMomentCount, formatWeekTitle } from './passport-text.js'

describe('formatMomentCount', () => {
  it('accorde « moment » au nombre', () => {
    expect(formatMomentCount(1)).toBe('1 moment')
    expect(formatMomentCount(3)).toBe('3 moments')
  })
})

describe('textes de la vue Passeport (ELS-103)', () => {
  it('« Cette semaine, N villes », avec « aucune ville » pour zéro', () => {
    expect(formatWeekTitle(0)).toBe('Cette semaine, aucune ville')
    expect(formatWeekTitle(1)).toBe('Cette semaine, 1 ville')
    expect(formatWeekTitle(6)).toBe('Cette semaine, 6 villes')
  })

  it('les compteurs du pied : singulier pour 0 et 1, comme en français', () => {
    expect(formatCountryCount(0)).toBe('0 pays traversé')
    expect(formatCountryCount(1)).toBe('1 pays traversé')
    expect(formatCountryCount(42)).toBe('42 pays traversés')
    expect(formatKeptCount(1)).toBe('1 moment gardé')
    expect(formatKeptCount(12)).toBe('12 moments gardés')
  })
})
