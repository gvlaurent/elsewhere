// Tests de l'âge du titre en cours (« Titre relevé il y a 2 minutes »).
import { describe, expect, it } from 'vitest'
import { describeTitleAge } from './title-age.js'

const NOW = new Date('2026-11-29T10:15:00Z')

describe('describeTitleAge', () => {
  it('compte les minutes entières depuis la lecture du titre', () => {
    expect(describeTitleAge('2026-11-29T10:13:00.000Z', NOW)).toBe('Titre relevé il y a 2 minutes')
    expect(describeTitleAge('2026-11-29T10:13:59.000Z', NOW)).toBe('Titre relevé il y a 1 minute')
  })

  it("dit « moins d'une minute » pour un titre tout juste lu, ou daté un peu dans le futur", () => {
    expect(describeTitleAge('2026-11-29T10:14:30.000Z', NOW)).toBe("Titre relevé il y a moins d'une minute")
    expect(describeTitleAge('2026-11-29T10:15:20.000Z', NOW)).toBe("Titre relevé il y a moins d'une minute")
  })

  it("ne dit rien sans heure de lecture, ou avec une heure illisible", () => {
    expect(describeTitleAge(null, NOW)).toBeNull()
    expect(describeTitleAge('pas une date', NOW)).toBeNull()
  })
})
