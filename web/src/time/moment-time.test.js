// Tests des textes de date d'un moment : l'heure locale gardée par le
// serveur, recopiée telle quelle, et le nombre de moments.
import { describe, expect, it } from 'vitest'
import { formatMomentCount, formatMomentLocalTime } from './moment-time.js'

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

describe('formatMomentCount', () => {
  it('accorde « moment » au nombre', () => {
    expect(formatMomentCount(1)).toBe('1 moment')
    expect(formatMomentCount(3)).toBe('3 moments')
  })
})
