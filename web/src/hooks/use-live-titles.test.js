// Tests des titres en cours demandés dès l'ouverture d'un écran (ELS-90,
// ADR-0023) : seules les stations « donne ses titres » sans titre frais
// sont demandées, quatre à la fois au plus ; chaque titre s'ajoute à sa
// place dès qu'il arrive ; une erreur ou un 429 n'affiche rien ; tout
// s'arrête quand l'écran est quitté. La route de l'API est simulée.
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MAX_PARALLEL_TITLE_REQUESTS, MAX_TITLES_PER_PASS, useLiveTitles } from './use-live-titles.js'

// Fabrique une station telle que la renvoie l'API.
function station(id, givesTitles, title = null) {
  return { id, name: `Radio ${id}`, streamUrl: `https://stream.example/${id}`, homepageUrl: null, givesTitles, title }
}

// Faux fetch qui laisse le test répondre à chaque demande quand il veut.
// Renvoie { fetchMock, pending, answer, fail } : pending liste les demandes
// en attente ({ id, signal }) ; answer(id, title) répond 200 ; fail(id,
// status) répond une erreur dans le format commun de l'API.
function controlledFetch() {
  const waiting = new Map()
  const pending = []
  const fetchMock = vi.fn(
    (url, options) =>
      new Promise((resolve, reject) => {
        const id = Number(url.match(/stations\/(\d+)\/now-playing$/)[1])
        pending.push({ id, signal: options?.signal })
        waiting.set(id, resolve)
        options?.signal?.addEventListener('abort', () => reject(new DOMException('arrêt', 'AbortError')))
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  async function settle(id, response) {
    await act(async () => {
      waiting.get(id)(response)
      waiting.delete(id)
      // Laisse passer les promesses : lecture du JSON, demande suivante.
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }
  return {
    fetchMock,
    pending,
    answer: (id, title) =>
      settle(id, Response.json({ stationId: id, title, readAt: title ? '2026-11-30T20:00:00.000Z' : null })),
    fail: (id, status) => settle(id, Response.json({ error: { message: 'Refusé', details: [] } }, { status })),
  }
}

// Les identifiants demandés à l'API, dans l'ordre des demandes.
function askedIds(fetchMock) {
  return fetchMock.mock.calls.map(([url]) => Number(url.match(/stations\/(\d+)/)[1]))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useLiveTitles', () => {
  it('ne demande que les stations « oui » sans titre : jamais « non », « pas encore testée » ni celles qui ont déjà un titre', async () => {
    const { fetchMock } = controlledFetch()
    const stations = [
      station(1, true),
      station(2, false),
      station(3, null),
      station(4, true, 'Fela Kuti – Zombie'),
      station(5, true),
    ]

    renderHook(() => useLiveTitles(stations))
    await act(async () => {})

    expect(askedIds(fetchMock)).toEqual([1, 5])
    expect(fetchMock.mock.calls[0][0]).toBe('/api/stations/1/now-playing')
  })

  it('ajoute chaque titre à sa place dès qu’il arrive, sans changer l’ordre des stations', async () => {
    const { answer } = controlledFetch()
    const stations = [station(1, true), station(2, false), station(3, true)]
    const { result } = renderHook(() => useLiveTitles(stations))
    await act(async () => {})

    expect(result.current.map((s) => s.title)).toEqual([null, null, null])

    await answer(3, "Youssou N'Dour – Birima")
    expect(result.current.map((s) => [s.id, s.title])).toEqual([
      [1, null],
      [2, null],
      [3, "Youssou N'Dour – Birima"],
    ])

    await answer(1, 'Fela Kuti – Zombie')
    expect(result.current.map((s) => [s.id, s.title])).toEqual([
      [1, 'Fela Kuti – Zombie'],
      [2, null],
      [3, "Youssou N'Dour – Birima"],
    ])
    // Le reste de chaque station est celui reçu de l'API.
    expect(result.current[1]).toBe(stations[1])
  })

  it('une réponse sans titre, une erreur ou un 429 n’affichent rien : la station reste « titre non transmis par la radio »', async () => {
    const { answer, fail, pending } = controlledFetch()
    const stations = [station(1, true), station(2, true), station(3, true), station(4, true)]
    const { result } = renderHook(() => useLiveTitles(stations))
    await act(async () => {})
    expect(pending).toHaveLength(4)

    await answer(1, null)
    await fail(2, 429)
    await fail(3, 500)
    await answer(4, 'Fela Kuti – Zombie')

    expect(result.current.map((s) => s.title)).toEqual([null, null, null, 'Fela Kuti – Zombie'])
  })

  it('fait quatre demandes en même temps au plus, puis lance la suivante dès qu’une réponse arrive', async () => {
    const { fetchMock, answer, fail } = controlledFetch()
    const stations = [1, 2, 3, 4, 5, 6].map((id) => station(id, true))
    renderHook(() => useLiveTitles(stations))
    await act(async () => {})

    expect(MAX_PARALLEL_TITLE_REQUESTS).toBe(4)
    expect(askedIds(fetchMock)).toEqual([1, 2, 3, 4])

    await answer(2, null)
    expect(askedIds(fetchMock)).toEqual([1, 2, 3, 4, 5])
    // Une erreur libère aussi sa place.
    await fail(1, 429)
    expect(askedIds(fetchMock)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it(`ne demande pas plus de ${MAX_TITLES_PER_PASS} titres par écran, les premiers dans l’ordre de l’écran`, async () => {
    const { fetchMock, answer } = controlledFetch()
    const stations = Array.from({ length: MAX_TITLES_PER_PASS + 5 }, (unused, index) => station(index + 1, true))
    renderHook(() => useLiveTitles(stations))
    await act(async () => {})

    for (let id = 1; id <= MAX_TITLES_PER_PASS; id += 1) await answer(id, null)

    expect(fetchMock).toHaveBeenCalledTimes(MAX_TITLES_PER_PASS)
    expect(askedIds(fetchMock).at(-1)).toBe(MAX_TITLES_PER_PASS)
  })

  it('arrête les demandes en cours et n’en lance plus quand l’écran est quitté', async () => {
    const { fetchMock, pending } = controlledFetch()
    const stations = [1, 2, 3, 4, 5].map((id) => station(id, true))
    const { unmount } = renderHook(() => useLiveTitles(stations))
    await act(async () => {})

    unmount()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(pending.every(({ signal }) => signal.aborted)).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('une nouvelle liste (autre lieu, autre thème) relance une passe et n’affiche jamais un titre de l’ancienne', async () => {
    const { fetchMock, answer } = controlledFetch()
    const dakar = [station(1, true)]
    const lagos = [station(1, true), station(2, true)]
    const { result, rerender } = renderHook(({ stations }) => useLiveTitles(stations), {
      initialProps: { stations: dakar },
    })
    await act(async () => {})
    await answer(1, 'Fela Kuti – Zombie')
    expect(result.current[0].title).toBe('Fela Kuti – Zombie')

    rerender({ stations: lagos })
    await act(async () => {})

    expect(result.current.map((s) => s.title)).toEqual([null, null])
    expect(askedIds(fetchMock)).toEqual([1, 1, 2])
  })

  it('une demande annulée en changeant de lieu ne s’affiche jamais, ni comme titre ni comme erreur', async () => {
    const { pending } = controlledFetch()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const dakar = [station(1, true)]
    const lagos = [station(2, false)]
    const { result, rerender } = renderHook(({ stations }) => useLiveTitles(stations), {
      initialProps: { stations: dakar },
    })
    await act(async () => {})

    // On quitte Dakar pendant que son titre est demandé.
    rerender({ stations: lagos })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(pending[0].signal.aborted).toBe(true)
    expect(result.current).toBe(lagos)
    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('sans liste, ne demande rien et renvoie null', async () => {
    const { fetchMock } = controlledFetch()

    const { result } = renderHook(() => useLiveTitles(null))
    await act(async () => {})

    expect(result.current).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
