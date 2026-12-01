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

  it('reconnaît la connexion même écrite autrement : majuscules, barre finale', () => {
    expect(returnPathAfterSignIn('/connexion/')).toBe('/lieux')
    expect(returnPathAfterSignIn('/Connexion')).toBe('/lieux')
    expect(returnPathAfterSignIn('/INSCRIPTION//')).toBe('/lieux')
    expect(returnPathAfterSignIn('/Inscription/?x=1')).toBe('/lieux')
    expect(returnPathAfterSignIn('/connexion#haut')).toBe('/lieux')
    // Une vue ordinaire garde son adresse telle quelle.
    expect(returnPathAfterSignIn('/passeport/NG')).toBe('/passeport/NG')
  })

  it('refuse une adresse qui contient un espace ou un caractère de contrôle', () => {
    expect(returnPathAfterSignIn('/\t/ailleurs.example')).toBe('/lieux')
    expect(returnPathAfterSignIn('/\n/ailleurs.example')).toBe('/lieux')
    expect(returnPathAfterSignIn('/passeport\r')).toBe('/lieux')
    expect(returnPathAfterSignIn('/pass port')).toBe('/lieux')
    expect(returnPathAfterSignIn('/passeport\u0000')).toBe('/lieux')
    expect(returnPathAfterSignIn('/passeport\u007f')).toBe('/lieux')
    expect(returnPathAfterSignIn('/passeport\u00a0')).toBe('/lieux')
  })

  it('jamais hors d’Elsewhere : seulement une adresse interne', () => {
    expect(returnPathAfterSignIn('https://ailleurs.example/piege')).toBe('/lieux')
    expect(returnPathAfterSignIn('//ailleurs.example/piege')).toBe('/lieux')
    expect(returnPathAfterSignIn('/\\ailleurs.example')).toBe('/lieux')
    expect(returnPathAfterSignIn('javascript:alert(1)')).toBe('/lieux')
  })
})
