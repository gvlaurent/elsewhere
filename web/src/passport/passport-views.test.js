// Tests de la règle « adresse → vue du passeport » (ELS-97) : chaque
// adresse existante ouvre une seule des cinq vues de la colonne.
import { describe, expect, it } from 'vitest'
import { ALL_VIEWS, viewForPath, viewName } from './passport-views.js'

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

// ELS-107 : la colonne annonce le nom de la vue qu'elle ouvre (zone
// aria-live de PassportColumn.jsx). Les noms vivent ici, à côté de la règle
// des adresses : une vue nouvelle sans nom ferait échouer ce test.
describe('Vues du passeport : chaque vue a un nom à annoncer', () => {
  it('les cinq vues, et rien d’autre', () => {
    expect([...ALL_VIEWS].sort()).toEqual(['account', 'listen', 'login', 'moments', 'passport'])
  })

  it('chaque vue a son propre nom, non vide', () => {
    const names = ALL_VIEWS.map(viewName)
    for (const name of names) expect(name).toMatch(/\S/)
    expect(new Set(names).size).toBe(ALL_VIEWS.length)
    expect(viewName('moments')).toBe('Mes moments')
    expect(viewName('account')).toBe('Mon compte')
  })

  it('une adresse sans vue s’annonce « Page introuvable »', () => {
    expect(viewName(viewForPath('/nulle-part', { isSignedIn: false }))).toBe('Page introuvable')
  })
})
