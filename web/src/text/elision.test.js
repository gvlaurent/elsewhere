// Tests de l'élision « de » / « d’ » devant un nom de lieu (ELS-70).
import { describe, expect, it } from 'vitest'
import { deName } from './elision.js'

describe('deName', () => {
  it('« de » devant une consonne', () => {
    expect(deName('Lagos')).toBe('de Lagos')
    expect(deName('Bogotá')).toBe('de Bogotá')
    // Y se lit ici comme une consonne : « de Yaoundé ».
    expect(deName('Yaoundé')).toBe('de Yaoundé')
  })

  it('« d’ » devant une voyelle, accentuée ou non, en majuscule ou non', () => {
    expect(deName('Abuja')).toBe('d’Abuja')
    expect(deName('Oslo')).toBe('d’Oslo')
    expect(deName('Erevan')).toBe('d’Erevan')
    expect(deName('Île-de-France')).toBe('d’Île-de-France')
    expect(deName('Ulaanbaatar')).toBe('d’Ulaanbaatar')
  })

  it('« d’ » devant un h, traité comme muet (règle simple, voir le module)', () => {
    expect(deName('Hanoï')).toBe('d’Hanoï')
  })
})
