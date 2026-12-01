// Tests du dessin d'un tampon (ELS-103) : forme, trait, couleur et angle
// tirés d'un hachage stable de sa clé. Même clé, même tampon, à chaque
// visite ; jamais de hasard au rendu.
import { describe, expect, it } from 'vitest'
import { STAMP_COLORS, stampStyle } from './stamp-style.js'

describe('stampStyle', () => {
  it('même clé, même tampon : la fonction ne dépend que de la clé', () => {
    expect(stampStyle('SN:Dakar')).toEqual(stampStyle('SN:Dakar'))
    expect(stampStyle(42)).toEqual(stampStyle('42'))
  })

  it('donne une forme, un trait, une couleur des jetons et un angle entier de −5° à +5°', () => {
    for (let id = 0; id < 200; id += 1) {
      const style = stampStyle(`clé ${id}`)
      expect(['circle', 'rect']).toContain(style.shape)
      expect(['solid', 'dashed']).toContain(style.line)
      expect(STAMP_COLORS).toContain(style.color)
      expect(Number.isInteger(style.angle)).toBe(true)
      expect(style.angle).toBeGreaterThanOrEqual(-5)
      expect(style.angle).toBeLessThanOrEqual(5)
    }
  })

  it('les tampons alternent : sur quelques villes, toutes les formes, traits, couleurs et des angles variés', () => {
    const styles = ['SN:Dakar', 'PT:Lisbonne', 'CA:Montréal', 'JP:Tokyo', 'AR:Buenos Aires', 'IS:Reykjavik',
      'NG:Lagos', 'KR:Séoul', 'BR:Brasilia', 'FR:Paris', 'MA:Rabat', 'PE:Lima'].map(stampStyle)
    expect(new Set(styles.map((style) => style.shape)).size).toBe(2)
    expect(new Set(styles.map((style) => style.line)).size).toBe(2)
    expect(new Set(styles.map((style) => style.color)).size).toBe(3)
    expect(new Set(styles.map((style) => style.angle)).size).toBeGreaterThan(3)
  })

  it('les trois couleurs sont celles des jetons de la colonne : rose, ciel, ocre', () => {
    expect(STAMP_COLORS).toEqual(['rose', 'ciel', 'ocre'])
  })
})
