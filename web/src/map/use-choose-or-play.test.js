// Tests de la seule définition de « cette radio joue déjà »
// (use-choose-or-play.js, ELS-99) : la carte et la recherche s'en servent
// pour ne jamais relancer un son qui joue. Le reste du hook (son dans le
// geste, second geste) est vérifié par PlacesDesktop.test.jsx, dans la page,
// et la relance de la radio d'un moment (replayStation, ELS-104) par
// MomentsView.test.jsx.
import { describe, expect, it } from 'vitest'
import { isPlayingNow } from './use-choose-or-play.js'

// Un lecteur qui joue Cool FM (21), lancée depuis Lagos (2).
const PLAYING_LAGOS = { status: 'playing', station: { id: 21 }, entry: { kind: 'place', id: 2 } }

describe('isPlayingNow', () => {
  it('une radio : vrai seulement pour celle qui joue', () => {
    expect(isPlayingNow(PLAYING_LAGOS, { stationId: 21 })).toBe(true)
    expect(isPlayingNow(PLAYING_LAGOS, { stationId: 22 })).toBe(false)
  })

  it('une ville : vrai si une radio lancée depuis elle joue', () => {
    expect(isPlayingNow(PLAYING_LAGOS, { placeId: 2 })).toBe(true)
    expect(isPlayingNow(PLAYING_LAGOS, { placeId: 1 })).toBe(false)
    // Lancée depuis un thème, et non depuis la ville : on ne la compte pas.
    expect(isPlayingNow({ ...PLAYING_LAGOS, entry: { kind: 'theme', id: 'jazz' } }, { placeId: 2 })).toBe(false)
  })

  it('le son en train de partir compte ; en pause ou arrêté, non', () => {
    expect(isPlayingNow({ ...PLAYING_LAGOS, status: 'loading' }, { stationId: 21 })).toBe(true)
    expect(isPlayingNow({ ...PLAYING_LAGOS, status: 'paused' }, { stationId: 21 })).toBe(false)
    expect(isPlayingNow({ status: 'idle', station: null, entry: null }, { placeId: 2 })).toBe(false)
  })
})
