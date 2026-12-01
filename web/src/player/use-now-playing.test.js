// Tests du sondage du titre en cours : pendant la lecture seulement, tout
// de suite puis toutes les 30 secondes ; jamais l'ancien titre après un
// échec ou un changement de radio. La route de l'API est simulée.
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW_PLAYING_INTERVAL_MS, useNowPlaying } from './use-now-playing.js'

// Faux fetch : répond, pour chaque appel, la réponse suivante de la liste
// (la dernière se répète). Une réponse { fail: true } imite un réseau coupé.
function stubNowPlaying(...answers) {
  let call = 0
  const fetchMock = vi.fn(async (url) => {
    const answer = answers[Math.min(call, answers.length - 1)]
    call += 1
    if (answer.fail) throw new TypeError('réseau coupé')
    const stationId = Number(url.match(/stations\/(\d+)/)[1])
    return Response.json({ stationId, ...answer }, { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const ZOMBIE = { title: 'Fela Kuti – Zombie', readAt: '2026-11-29T10:15:00.000Z' }
const BIRIMA = { title: "Youssou N'Dour – Birima", readAt: '2026-11-29T10:16:00.000Z' }

// Laisse passer le temps (faux) et les réponses en attente.
async function advance(ms) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useNowPlaying', () => {
  it("demande le titre dès le début de la lecture, puis toutes les 30 secondes", async () => {
    const fetchMock = stubNowPlaying(ZOMBIE, BIRIMA)
    const { result } = renderHook(() => useNowPlaying(7, true))

    await advance(0)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/stations/7/now-playing')
    expect(result.current).toEqual(ZOMBIE)

    await advance(NOW_PLAYING_INTERVAL_MS)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(result.current).toEqual(BIRIMA)
  })

  it("ne demande rien quand la radio ne joue pas", async () => {
    const fetchMock = stubNowPlaying(ZOMBIE)
    const { result } = renderHook(() => useNowPlaying(7, false))

    await advance(NOW_PLAYING_INTERVAL_MS * 2)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(result.current).toBeNull()
  })

  it("un appel en échec donne « titre non transmis par la radio », jamais l'ancien titre", async () => {
    stubNowPlaying(ZOMBIE, { fail: true })
    const { result } = renderHook(() => useNowPlaying(7, true))

    await advance(0)
    expect(result.current).toEqual(ZOMBIE)

    await advance(NOW_PLAYING_INTERVAL_MS)
    // failed : l'appel a échoué, ce n'est pas la radio qui n'a pas de titre.
    expect(result.current).toEqual({ title: null, readAt: null, failed: true })
  })

  it("s'arrête à la pause et oublie le titre", async () => {
    const fetchMock = stubNowPlaying(ZOMBIE)
    const { result, rerender } = renderHook(({ active }) => useNowPlaying(7, active), {
      initialProps: { active: true },
    })
    await advance(0)

    rerender({ active: false })
    await advance(NOW_PLAYING_INTERVAL_MS * 3)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result.current).toBeNull()
  })

  it("au changement de radio, l'ancien titre disparaît et la nouvelle radio est demandée", async () => {
    const fetchMock = stubNowPlaying(ZOMBIE, BIRIMA)
    const { result, rerender } = renderHook(({ id }) => useNowPlaying(id, true), { initialProps: { id: 7 } })
    await advance(0)
    expect(result.current).toEqual(ZOMBIE)

    rerender({ id: 8 })
    expect(result.current).toBeNull()
    await advance(0)

    expect(fetchMock.mock.calls[1][0]).toBe('/api/stations/8/now-playing')
    expect(result.current).toEqual(BIRIMA)
  })

  it("arrête de demander quand le lecteur disparaît", async () => {
    const fetchMock = stubNowPlaying(ZOMBIE)
    const { unmount } = renderHook(() => useNowPlaying(7, true))
    await advance(0)

    unmount()
    await advance(NOW_PLAYING_INTERVAL_MS * 3)

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
