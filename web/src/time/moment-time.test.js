// Tests des textes de date d'un moment : l'heure locale gardée par le
// serveur, recopiée telle quelle, sans fuseau.
import { describe, expect, it } from 'vitest'
import { formatMomentLocalDate, formatMomentLocalTime, formatMomentShortTime } from './moment-time.js'

describe('formatMomentLocalTime', () => {
  it("écrit l'heure locale du moment à la française, sans la décaler", () => {
    expect(formatMomentLocalTime('2026-11-28T21:30:00')).toBe('28 novembre 2026 à 21 h 30')
    // Minuit reste minuit, et le 1er garde son jour : aucun fuseau n'est appliqué.
    expect(formatMomentLocalTime('2026-01-01T00:05:00')).toBe('1 janvier 2026 à 0 h 05')
  })

  it('renvoie null pour un texte illisible plutôt que d\'inventer une date', () => {
    expect(formatMomentLocalTime('hier soir')).toBeNull()
    expect(formatMomentLocalTime(null)).toBeNull()
  })
})

describe('formatMomentLocalDate', () => {
  it("écrit le jour vécu sur place, sans fuseau", () => {
    expect(formatMomentLocalDate('2026-11-26T23:00:00')).toBe('26 novembre 2026')
    expect(formatMomentLocalDate('n\'importe quoi')).toBeNull()
  })
})

describe('formatMomentShortTime', () => {
  it('écrit le jour et l’heure sur place en court, pour un tampon (ELS-103)', () => {
    expect(formatMomentShortTime('2026-11-30T22:05:00')).toBe('30 nov., 22 h 05')
    // Mois court sans point quand il est entier (« mai »), minuit sans décalage.
    expect(formatMomentShortTime('2026-05-03T00:00:00')).toBe('3 mai, 0 h 00')
  })

  it('renvoie null pour un texte illisible', () => {
    expect(formatMomentShortTime('demain')).toBeNull()
    expect(formatMomentShortTime(undefined)).toBeNull()
  })
})
