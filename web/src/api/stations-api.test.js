// Tests de l'appel du titre en cours : la route du contrat commun (ELS-71),
// GET /api/stations/:id/now-playing, simulée ici.
import { describe, expect, it, vi } from 'vitest'
import { getNowPlaying } from './stations-api.js'

// Faux fetch qui répond selon le code et le corps donnés.
function stubFetch(status, body) {
  const fetchMock = vi.fn(async () => Response.json(body, { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('stations-api', () => {
  it('getNowPlaying appelle GET /api/stations/:id/now-playing et renvoie le titre et son heure', async () => {
    const answer = { stationId: 7, title: 'Fela Kuti – Zombie', readAt: '2026-11-29T10:15:00.000Z' }
    const fetchMock = stubFetch(200, answer)

    await expect(getNowPlaying(7)).resolves.toEqual({ title: 'Fela Kuti – Zombie', readAt: '2026-11-29T10:15:00.000Z' })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/stations/7/now-playing')
  })

  it('getNowPlaying renvoie un titre null tel quel : rien n’est inventé', async () => {
    stubFetch(200, { stationId: 7, title: null, readAt: null })

    await expect(getNowPlaying(7)).resolves.toEqual({ title: null, readAt: null })
  })

  it("getNowPlaying ne croit pas un titre qui n'est pas du texte", async () => {
    stubFetch(200, { stationId: 7, title: 42, readAt: '2026-11-29T10:15:00.000Z' })

    await expect(getNowPlaying(7)).resolves.toEqual({ title: null, readAt: null })
  })

  it('getNowPlaying transmet le signal d’arrêt à fetch, pour couper la demande quand l’écran est quitté (ELS-90)', async () => {
    const fetchMock = stubFetch(200, { stationId: 7, title: null, readAt: null })
    const controller = new AbortController()

    await getNowPlaying(7, { signal: controller.signal })

    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal)
  })

  it("getNowPlaying refuse sans requête un identifiant qui n'est pas un entier positif", async () => {
    const fetchMock = stubFetch(200, {})

    for (const id of ['..', 'abc', 0, -1, 1.5]) {
      await expect(getNowPlaying(id)).rejects.toMatchObject({ status: 404 })
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
