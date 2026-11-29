// Tests des règles communes du lecteur : quand le son est « en marche »,
// le nom accessible du bouton lecture ou pause, les textes d'état.
import { describe, expect, it } from 'vitest'
import { STATUS_TEXT, isSoundOn, toggleLabel } from './player-context.js'

describe('isSoundOn', () => {
  it('vaut true pendant le chargement et la lecture seulement', () => {
    expect(isSoundOn('loading')).toBe(true)
    expect(isSoundOn('playing')).toBe(true)
    for (const status of ['idle', 'paused', 'error', 'blocked']) expect(isSoundOn(status)).toBe(false)
  })
})

describe('toggleLabel', () => {
  it('dit ce que fera le bouton, avec le nom de la station', () => {
    expect(toggleLabel('Cool FM', true)).toBe('Mettre en pause Cool FM')
    expect(toggleLabel('Cool FM', false)).toBe('Écouter Cool FM')
  })
})

describe('STATUS_TEXT', () => {
  it('a un texte pour chaque état où une radio est choisie', () => {
    for (const status of ['loading', 'playing', 'paused', 'error', 'blocked']) {
      expect(STATUS_TEXT[status]).toEqual(expect.any(String))
    }
  })
})
