// Tests des villes déjà tamponnées sur la carte (ELS-98) : seulement pour
// un membre connecté, lues dans ses moments (GET /api/moments), et mises à
// jour sans recharger la page dès qu'un moment vient d'être gardé. Les
// clés sont celles des tampons (cityKey, « SN:Dakar ») depuis ELS-116.
import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AuthContext } from '../auth/auth-context.js'
import { MemberMomentsProvider } from '../passport/MemberMomentsProvider.jsx'
import { KeepMomentContext } from '../player/keep-moment-context.js'
import { MEMBER, callsTo, stubApi } from '../test-utils.jsx'
import { useStampedPlaces } from './use-stamped-places.js'

// Un moment tel que le renvoie GET /api/moments (seuls comptent ici le
// pays et le nom du lieu).
function moment(id, placeName, countryCode) {
  return { id, placeName, countryCode, countryName: 'Pays', stationName: 'Radio', stationId: 1 }
}

// Affiche le crochet avec le membre donné (ou personne) et l'état de
// « Garder ce moment » donné ; renvoie le résultat et de quoi les changer.
function renderStamps({ user, keeping = { status: 'idle' }, places = [] }) {
  let current = { user, keeping }
  const wrapper = ({ children }) => (
    <AuthContext.Provider value={{ user: current.user }}>
      <KeepMomentContext.Provider value={current.keeping}>
        <MemberMomentsProvider>{children}</MemberMomentsProvider>
      </KeepMomentContext.Provider>
    </AuthContext.Provider>
  )
  const view = renderHook(() => useStampedPlaces(places), { wrapper })
  return {
    ...view,
    setKeeping(keeping) {
      current = { ...current, keeping }
      view.rerender()
    },
  }
}

describe('Villes déjà tamponnées', () => {
  it('hors du fournisseur des moments (carte seule) : aucune ville, sans erreur', () => {
    stubApi({})
    const { result } = renderHook(() => useStampedPlaces([]))
    expect(result.current.size).toBe(0)
  })

  it('sans compte : aucune ville, et aucune demande', () => {
    const fetchMock = stubApi({})
    const { result } = renderStamps({ user: null })

    expect(result.current.size).toBe(0)
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(0)
  })

  it('connecté : les villes de ses moments', async () => {
    stubApi({
      'GET /moments': { status: 200, body: { moments: [moment(1, 'Lagos', 'NG'), moment(2, 'Lagos', 'NG')] } },
    })
    const { result } = renderStamps({ user: MEMBER })

    await waitFor(() => expect([...result.current]).toEqual(['NG:Lagos']))
  })

  it('un moment vient d’être gardé : les moments sont relus, et la ville s’ajoute sans recharger', async () => {
    let moments = [moment(1, 'Lagos', 'NG')]
    const fetchMock = stubApi({ 'GET /moments': () => ({ status: 200, body: { moments } }) })
    const view = renderStamps({ user: MEMBER })
    await waitFor(() => expect(view.result.current.has('NG:Lagos')).toBe(true))

    moments = [moment(3, 'Dakar', 'SN'), ...moments]
    view.setKeeping({ status: 'kept', moment: { stationId: 11, placeName: 'Dakar' } })

    await waitFor(() => expect(view.result.current.has('SN:Dakar')).toBe(true))
    // Pendant la relecture, les anciennes villes restaient tamponnées.
    expect(view.result.current.has('NG:Lagos')).toBe(true)
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(2)
  })

  it('keptPlaceId (ELS-100) : la ville du moment gardé est tamponnée tout de suite, avant la relecture', async () => {
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    let calls = 0
    stubApi({ 'GET /moments': () => (calls++ === 0 ? { status: 200, body: { moments: [] } } : pending) })
    const dakar = { id: 1, name: 'Dakar', countryCode: 'SN' }
    const view = renderStamps({ user: MEMBER, places: [dakar] })
    await waitFor(() => expect(calls).toBe(1))

    view.setKeeping({ status: 'kept', moment: { stationId: 11, placeName: 'Dakar' }, keptPlaceId: 1 })

    // La relecture des moments n'a pas encore répondu.
    expect(view.result.current.has('SN:Dakar')).toBe(true)
    answer({ status: 200, body: { moments: [moment(3, 'Dakar', 'SN')] } })
    await waitFor(() => expect(calls).toBe(2))
    expect(view.result.current.has('SN:Dakar')).toBe(true)
  })

  it('si les moments ne peuvent pas être lus : aucune ville tamponnée, sans message', async () => {
    const fetchMock = stubApi({ 'GET /moments': { status: 500, body: { error: { message: 'Erreur', details: [] } } } })
    const { result } = renderStamps({ user: MEMBER })

    await waitFor(() => expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(1))
    expect(result.current.size).toBe(0)
  })
})
