// Tests de Media Session (ELS-65) : ce que le téléphone affiche sur l'écran
// verrouillé, et ses boutons lecture, pause, radio suivante.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { updateMediaSession } from './media-session.js'

const STATION = { id: 7, name: 'Cool FM', placeName: 'Lagos', countryName: 'Nigeria' }

// Une fausse Media Session, comme celle d'un téléphone : elle note les
// boutons branchés.
function fakeSession() {
  const handlers = {}
  return {
    metadata: null,
    playbackState: 'none',
    handlers,
    setActionHandler: vi.fn((action, handler) => {
      handlers[action] = handler
    }),
  }
}

// Une fausse classe MediaMetadata, qui garde ce qu'on lui donne.
class FakeMediaMetadata {
  constructor(init) {
    Object.assign(this, init)
  }
}

const actions = { play: vi.fn(), pause: vi.fn(), next: vi.fn() }

afterEach(() => {
  vi.clearAllMocks()
})

describe('updateMediaSession', () => {
  it('affiche le nom de la station et son lieu, sans titre quand la radio n’en transmet pas', () => {
    const session = fakeSession()

    updateMediaSession(session, FakeMediaMetadata, { station: STATION, title: null, status: 'playing', actions })

    expect(session.metadata).toEqual({ title: 'Cool FM', artist: '', album: 'Lagos, Nigeria' })
    expect(session.playbackState).toBe('playing')
  })

  it('ajoute le titre en cours seulement quand il est réellement transmis', () => {
    const session = fakeSession()

    updateMediaSession(session, FakeMediaMetadata, {
      station: STATION,
      title: 'Fela Kuti - Zombie',
      status: 'playing',
      actions,
    })

    expect(session.metadata.artist).toBe('Fela Kuti - Zombie')
  })

  it('branche lecture, pause et radio suivante sur les actions du lecteur', () => {
    const session = fakeSession()

    updateMediaSession(session, FakeMediaMetadata, { station: STATION, title: null, status: 'paused', actions })
    session.handlers.play()
    session.handlers.pause()
    session.handlers.nexttrack()

    expect(session.playbackState).toBe('paused')
    expect(actions.play).toHaveBeenCalledOnce()
    expect(actions.pause).toHaveBeenCalledOnce()
    expect(actions.next).toHaveBeenCalledOnce()
  })

  it("retire le bouton radio suivante quand il n'y a pas d'autre station", () => {
    const session = fakeSession()

    updateMediaSession(session, FakeMediaMetadata, {
      station: STATION,
      title: null,
      status: 'playing',
      actions: { ...actions, next: null },
    })

    expect(session.handlers.nexttrack).toBeNull()
  })

  it('efface tout quand aucune radio ne joue', () => {
    const session = fakeSession()

    updateMediaSession(session, FakeMediaMetadata, { station: null, title: null, status: 'idle', actions })

    expect(session.metadata).toBeNull()
    expect(session.playbackState).toBe('none')
    expect(session.handlers.play).toBeNull()
  })

  it("ne fait rien si le navigateur n'a pas Media Session", () => {
    expect(() =>
      updateMediaSession(undefined, undefined, { station: STATION, title: null, status: 'playing', actions }),
    ).not.toThrow()
  })

  it("supporte un navigateur qui refuse une action qu'il ne connaît pas", () => {
    const session = fakeSession()
    session.setActionHandler.mockImplementation((action) => {
      if (action === 'nexttrack') throw new TypeError('action inconnue')
    })

    expect(() =>
      updateMediaSession(session, FakeMediaMetadata, { station: STATION, title: null, status: 'playing', actions }),
    ).not.toThrow()
  })
})
