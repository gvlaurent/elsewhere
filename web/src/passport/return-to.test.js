// Tests de la règle du retour après la connexion (ELS-106) : vers la vue
// d'où l'on venait, l'Écoute par défaut, jamais hors d'Elsewhere ni vers la
// connexion elle-même.
import { describe, expect, it } from 'vitest'
import { returnPathAfterSignIn } from './return-to.js'

describe('returnPathAfterSignIn', () => {
  it('ramène à la vue de départ, avec son complément d’adresse', () => {
    expect(returnPathAfterSignIn('/passeport')).toBe('/passeport')
    expect(returnPathAfterSignIn('/passeport/NG')).toBe('/passeport/NG')
    expect(returnPathAfterSignIn('/compte')).toBe('/compte')
    expect(returnPathAfterSignIn('/lieux?theme=jazz')).toBe('/lieux?theme=jazz')
  })

  it('sans vue de départ : la vue Écoute', () => {
    expect(returnPathAfterSignIn(undefined)).toBe('/lieux')
    expect(returnPathAfterSignIn(null)).toBe('/lieux')
    expect(returnPathAfterSignIn('')).toBe('/lieux')
    expect(returnPathAfterSignIn(42)).toBe('/lieux')
  })

  it('jamais vers la connexion elle-même : on tournerait en rond', () => {
    expect(returnPathAfterSignIn('/connexion')).toBe('/lieux')
    expect(returnPathAfterSignIn('/inscription')).toBe('/lieux')
    expect(returnPathAfterSignIn('/inscription?x=1')).toBe('/lieux')
  })

  it('jamais hors d’Elsewhere : seulement une adresse interne', () => {
    expect(returnPathAfterSignIn('https://ailleurs.example/piege')).toBe('/lieux')
    expect(returnPathAfterSignIn('//ailleurs.example/piege')).toBe('/lieux')
    expect(returnPathAfterSignIn('/\\ailleurs.example')).toBe('/lieux')
    expect(returnPathAfterSignIn('javascript:alert(1)')).toBe('/lieux')
  })
})
