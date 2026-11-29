// Tests des textes de date d'un moment : l'heure locale gardée par le
// serveur, recopiée telle quelle, sans fuseau.
import { describe, expect, it } from 'vitest'
import { formatMomentLocalDate, formatMomentLocalTime } from './moment-time.js'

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
