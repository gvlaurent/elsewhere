// Tests du moment en attente : gardé dans sessionStorage pendant
// l'inscription ou la connexion, puis effacé une fois envoyé.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearPendingMoment, readPendingMoment, savePendingMoment } from './pending-moment.js'

const MOMENT = {
  stationId: 7,
  stationName: 'Cool FM',
  placeName: 'Lagos',
  themeSlug: 'highlife',
  seenTitle: 'Fela Kuti - Zombie',
}

afterEach(() => {
  sessionStorage.clear()
})

describe('moment en attente', () => {
  it('se garde, se relit, puis s’efface', () => {
    savePendingMoment(MOMENT)
    expect(readPendingMoment()).toEqual(MOMENT)

    clearPendingMoment()
    expect(readPendingMoment()).toBeNull()
  })

  it('vit dans sessionStorage : il disparaît avec l’onglet, pas dans localStorage', () => {
    savePendingMoment(MOMENT)

    expect(sessionStorage.length).toBe(1)
    expect(localStorage.length).toBe(0)
  })

  it('ignore un contenu abîmé ou modifié à la main', () => {
    sessionStorage.setItem('elsewhere.pendingMoment', '{pas du json')
    expect(readPendingMoment()).toBeNull()

    sessionStorage.setItem('elsewhere.pendingMoment', JSON.stringify({ ...MOMENT, stationId: 'abc' }))
    expect(readPendingMoment()).toBeNull()
  })

  it('remet à null un thème ou un titre vu qui ne sont pas du texte', () => {
    sessionStorage.setItem('elsewhere.pendingMoment', JSON.stringify({ ...MOMENT, themeSlug: 3, seenTitle: {} }))

    expect(readPendingMoment()).toEqual({ ...MOMENT, themeSlug: null, seenTitle: null })
  })

  it('ne plante pas si le navigateur refuse le stockage (navigation privée stricte)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })

    expect(savePendingMoment(MOMENT)).toBe(false)
    expect(readPendingMoment()).toBeNull()
  })
})
