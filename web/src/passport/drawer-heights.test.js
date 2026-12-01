// Tests de la règle du tiroir du téléphone (ELS-110) : quelle hauteur pour
// quelle adresse, et où mène un glissement de la poignée.
import { describe, expect, it } from 'vitest'
import { dragDirection, drawerHeightFor, heightAfter } from './drawer-heights.js'

describe('drawerHeightFor : la hauteur du tiroir selon la vue de l’adresse', () => {
  it('la vue Écoute est repliée par défaut', () => {
    expect(drawerHeightFor('listen', null)).toBe('collapsed')
    expect(drawerHeightFor('listen', { placeId: 3 })).toBe('collapsed')
  })

  it('la vue Écoute est à mi-hauteur quand la navigation le demande', () => {
    expect(drawerHeightFor('listen', { drawer: 'half' })).toBe('half')
  })

  it('Passeport, Mes moments, Compte et Connexion sont en plein écran', () => {
    for (const view of ['passport', 'moments', 'account', 'login']) {
      expect(drawerHeightFor(view, null)).toBe('full')
      // Une demande de mi-hauteur ne change rien : la vue l'emporte.
      expect(drawerHeightFor(view, { drawer: 'half' })).toBe('full')
    }
  })

  it('une adresse sans vue (page introuvable) laisse le tiroir replié', () => {
    expect(drawerHeightFor(null, { drawer: 'half' })).toBe('collapsed')
  })

  it('ignore un état d’historique qui n’est pas le sien', () => {
    expect(drawerHeightFor('listen', { drawer: 'full' })).toBe('collapsed')
    expect(drawerHeightFor('listen', 'half')).toBe('collapsed')
  })
})

describe('dragDirection : un glissement de la poignée', () => {
  it('une petite secousse ne compte pas', () => {
    expect(dragDirection({ deltaY: -8, durationMs: 40 })).toBe(null)
    expect(dragDirection({ deltaY: 0, durationMs: 0 })).toBe(null)
  })

  it('une distance suffisante compte, même lentement', () => {
    expect(dragDirection({ deltaY: -60, durationMs: 2000 })).toBe('up')
    expect(dragDirection({ deltaY: 60, durationMs: 2000 })).toBe('down')
  })

  it('un geste court mais rapide compte aussi', () => {
    // 30 px en 50 ms : 0,6 px par milliseconde.
    expect(dragDirection({ deltaY: -30, durationMs: 50 })).toBe('up')
    expect(dragDirection({ deltaY: 30, durationMs: 50 })).toBe('down')
  })

  it('un geste court et lent ne compte pas', () => {
    expect(dragDirection({ deltaY: -30, durationMs: 400 })).toBe(null)
  })

  it('une durée nulle ne divise jamais par zéro', () => {
    expect(dragDirection({ deltaY: -30, durationMs: 0 })).toBe('up')
  })
})

describe('heightAfter : la hauteur d’arrivée', () => {
  it('vers le haut : replié → mi-hauteur → plein écran', () => {
    expect(heightAfter('collapsed', 'up')).toBe('half')
    expect(heightAfter('half', 'up')).toBe('full')
    expect(heightAfter('full', 'up')).toBe('full')
  })

  it('vers le bas : plein écran → mi-hauteur → replié', () => {
    expect(heightAfter('full', 'down')).toBe('half')
    expect(heightAfter('half', 'down')).toBe('collapsed')
    expect(heightAfter('collapsed', 'down')).toBe('collapsed')
  })

  it('sans direction, rien ne change', () => {
    expect(heightAfter('half', null)).toBe('half')
  })
})
