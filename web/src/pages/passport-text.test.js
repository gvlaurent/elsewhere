// Tests des textes des écrans du passeport.
import { describe, expect, it } from 'vitest'
import {
  formatCountryCount,
  formatKeptCount,
  formatMomentCount,
  formatMomentsLead,
  formatWeekTitle,
  plural,
} from './passport-text.js'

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

describe('une seule règle de pluriel', () => {
  it('plural : singulier pour 0 et 1, pluriel à partir de 2', () => {
    expect([0, 1, 2].map((count) => plural(count, 'ville', 'villes'))).toEqual(['ville', 'ville', 'villes'])
  })

  it('0, 1 et 2 s’accordent de la même façon dans tous les textes du passeport', () => {
    expect([0, 1, 2].map(formatMomentCount)).toEqual(['0 moment', '1 moment', '2 moments'])
    expect([0, 1, 2].map(formatKeptCount)).toEqual(['0 moment gardé', '1 moment gardé', '2 moments gardés'])
    expect([0, 1, 2].map(formatCountryCount)).toEqual(['0 pays traversé', '1 pays traversé', '2 pays traversés'])
    expect([0, 1, 2].map(formatWeekTitle)).toEqual(['Cette semaine, aucune ville', 'Cette semaine, 1 ville', 'Cette semaine, 2 villes'])
  })

  it('le sous-titre de Mes moments (ELS-104) : « 1 tampon », « 8 tampons »', () => {
    expect(formatMomentsLead(1)).toBe('1 tampon, du plus récent au plus ancien. Toi seul les vois.')
    expect(formatMomentsLead(8)).toBe('8 tampons, du plus récent au plus ancien. Toi seul les vois.')
  })
})
