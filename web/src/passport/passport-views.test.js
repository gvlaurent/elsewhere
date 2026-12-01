// Tests de la règle « adresse → vue du passeport » (ELS-97) : chaque
// adresse existante ouvre une seule des cinq vues de la colonne.
import { describe, expect, it } from 'vitest'
import { hasAtlasPage, viewForPath } from './passport-views.js'

describe('Vues du passeport : quelle vue pour quelle adresse', () => {
  it('/ et /lieux ouvrent la vue Écoute, comme les anciennes adresses qui y ramènent', () => {
    for (const path of ['/', '/lieux', '/lieux/', '/lieux/2', '/lecteur', '/themes', '/themes/jazz']) {
      expect(viewForPath(path, { isSignedIn: false })).toBe('listen')
    }
  })

  it('/passeport et un pays du passeport ouvrent la vue Passeport', () => {
    expect(viewForPath('/passeport', { isSignedIn: true })).toBe('passport')
    expect(viewForPath('/passeport/NG', { isSignedIn: true })).toBe('passport')
  })

  it('/moments ouvre la vue Mes moments', () => {
    expect(viewForPath('/moments', { isSignedIn: true })).toBe('moments')
  })

  it('/compte ouvre Compte si l’on est connecté, Connexion sinon', () => {
    expect(viewForPath('/compte', { isSignedIn: true })).toBe('account')
    expect(viewForPath('/compte', { isSignedIn: false })).toBe('login')
  })

  it('/connexion et /inscription ouvrent la vue Connexion', () => {
    expect(viewForPath('/connexion', { isSignedIn: false })).toBe('login')
    expect(viewForPath('/inscription', { isSignedIn: false })).toBe('login')
  })

  it('une adresse inconnue ne prend aucune vue (la page « introuvable » s’affiche dans la colonne)', () => {
    expect(viewForPath('/nulle-part', { isSignedIn: false })).toBe(null)
    // Un préfixe ne suffit pas : /passeports n'est pas /passeport.
    expect(viewForPath('/passeports', { isSignedIn: false })).toBe(null)
  })
})

describe('Vues du passeport : celles qui ont déjà leur rendu Atlas', () => {
  it('Écoute (ELS-100), Passeport (ELS-103), Compte (ELS-105) et Connexion (ELS-106) posent leur propre page', () => {
    expect(hasAtlasPage('listen')).toBe(true)
    expect(hasAtlasPage('passport')).toBe(true)
    expect(hasAtlasPage('account')).toBe(true)
    expect(hasAtlasPage('login')).toBe(true)
  })

  it('les vues pas encore converties, et une adresse sans vue, gardent la page claire de la colonne', () => {
    for (const view of ['moments', null]) {
      expect(hasAtlasPage(view)).toBe(false)
    }
  })
})
