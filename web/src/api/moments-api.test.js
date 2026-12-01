// Tests de l'appel « Garder ce moment » (ELS-26) : POST /api/moments avec
// la station, le slug du thème d'entrée et le titre vu ; et la suppression
// (ELS-104), qui peut partir pendant la fermeture de l'onglet.
import { describe, expect, it, vi } from 'vitest'
import { deleteMoment, keepMoment } from './moments-api.js'

describe('moments-api', () => {
  it('keepMoment envoie seulement la station, le thème et le titre vu, et renvoie le moment', async () => {
    const moment = { id: 1, stationId: 7, trackTitle: null }
    const fetchMock = vi.fn(async () => Response.json({ moment }, { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      keepMoment({ stationId: 7, stationName: 'Cool FM', placeName: 'Lagos', themeSlug: 'highlife', seenTitle: null }),
    ).resolves.toEqual(moment)

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/moments')
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ stationId: 7, themeSlug: 'highlife', seenTitle: null })
  })

  it('deleteMoment : DELETE /api/moments/:id, sans keepalive par défaut, avec keepalive à la fermeture de l’onglet (ELS-104)', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await deleteMoment(4)
    await deleteMoment(5, { keepalive: true })

    const [[firstUrl, first], [secondUrl, second]] = fetchMock.mock.calls
    expect(firstUrl).toBe('/api/moments/4')
    expect(first).toMatchObject({ method: 'DELETE', credentials: 'same-origin', keepalive: false })
    expect(secondUrl).toBe('/api/moments/5')
    // Mêmes en-têtes et même cookie que les autres appels.
    expect(second).toMatchObject({ method: 'DELETE', credentials: 'same-origin', headers: first.headers, keepalive: true })
  })
})
