// Tests des textes communs aux écrans des thèmes (theme-text.js) : compte
// des radios, « de » ou « d' » devant le nom d'un thème, lieux sans doublon.
import { describe, expect, it } from 'vitest'
import { formatRadioCount, ofTheme, describePlaces } from './theme-text.js'

describe('formatRadioCount', () => {
  it('écrit 0, 1 et plusieurs radios en français', () => {
    expect(formatRadioCount(0)).toBe('aucune radio')
    expect(formatRadioCount(1)).toBe('1 radio')
    expect(formatRadioCount(11)).toBe('11 radios')
  })
})

describe('ofTheme', () => {
  it("écrit « d' » devant une voyelle, accentuée ou non", () => {
    expect(ofTheme('Afrobeats')).toBe('d’afrobeats')
    expect(ofTheme('Arabesk')).toBe('d’arabesk')
    expect(ofTheme('Électro')).toBe('d’électro')
  })

  it("écrit « d' » devant un h muet", () => {
    expect(ofTheme('Hymnes')).toBe('d’hymnes')
  })

  it('écrit « de » devant une consonne ou un h aspiré', () => {
    expect(ofTheme('Fado')).toBe('de fado')
    expect(ofTheme('Türkü')).toBe('de türkü')
    expect(ofTheme('Highlife')).toBe('de highlife')
  })

  it('écrit « de » devant un y, qui n’est pas traité comme une voyelle', () => {
    expect(ofTheme('Yoga')).toBe('de yoga')
    expect(ofTheme('Afrobeats')).toBe('d’afrobeats')
  })
})

describe('describePlaces', () => {
  it('liste les lieux sans doublon, avec « et » avant le dernier', () => {
    const stations = [
      { placeName: 'Accra', countryName: 'Ghana' },
      { placeName: 'Accra', countryName: 'Ghana' },
      { placeName: 'Lagos', countryName: 'Nigeria' },
    ]
    expect(describePlaces(stations)).toBe('à Accra et à Lagos')
  })

  it('distingue deux lieux homonymes par leur pays', () => {
    const stations = [
      { placeName: 'San José', countryName: 'Costa Rica' },
      { placeName: 'San José', countryName: 'États-Unis' },
      { placeName: 'Lagos', countryName: 'Nigeria' },
    ]
    expect(describePlaces(stations)).toBe('à San José (Costa Rica), à San José (États-Unis) et à Lagos')
  })
})
