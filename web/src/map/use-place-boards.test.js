// Tests de la lecture d'avance des radios d'une ville (ELS-98) : le son
// d'une ville doit partir pendant le clic, donc ses radios sont lues dès le
// survol ou le focus, une seule fois, et gardées en mémoire.
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { callsTo, stubApi } from '../test-utils.jsx'
import { boardKey, usePlaceBoards } from './use-place-boards.js'

const LAGOS_BOARD = {
  place: { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos' },
  stations: [{ id: 21, name: 'Cool FM', streamUrl: 'https://flux.example/cool', homepageUrl: null, title: null }],
}
const SERVER_ERROR = { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } }

describe('Lecture d’avance des radios d’une ville', () => {
  it('la clé réunit la ville et le thème, et vaut null sans ville', () => {
    expect(boardKey(2, null)).toBe('[2,null]')
    expect(boardKey(2, 'jazz')).toBe('[2,"jazz"]')
    expect(boardKey(null, 'jazz')).toBeNull()
  })

  it('renvoie le même objet à chaque affichage : ce qui en dépend ne change pas (ELS-101)', () => {
    const { result, rerender } = renderHook(() => usePlaceBoards())
    const first = result.current
    rerender()
    expect(result.current).toBe(first)
  })

  it('rien de prêt avant la réponse ; une seule demande par ville, même lue trois fois', async () => {
    const fetchMock = stubApi({ 'GET /places/2/stations': { status: 200, body: LAGOS_BOARD } })
    const { result } = renderHook(() => usePlaceBoards())
    const key = boardKey(2, null)

    act(() => result.current.prefetch(key))
    expect(result.current.peek(key)).toBeNull()
    await act(() => result.current.load(key))
    result.current.prefetch(key)

    expect(result.current.peek(key)).toEqual(LAGOS_BOARD)
    expect(callsTo(fetchMock, 'GET', '/places/2/stations')).toHaveLength(1)
  })

  it('avec un thème, demande seulement les radios de ce thème', async () => {
    const fetchMock = stubApi({ 'GET /places/2/stations?theme=jazz': { status: 200, body: LAGOS_BOARD } })
    const { result } = renderHook(() => usePlaceBoards())

    await act(() => result.current.load(boardKey(2, 'jazz')))

    expect(callsTo(fetchMock, 'GET', '/places/2/stations?theme=jazz')).toHaveLength(1)
  })

  it('une erreur n’est pas gardée : la lecture suivante redemande', async () => {
    let answer = SERVER_ERROR
    const fetchMock = stubApi({ 'GET /places/2/stations': () => answer })
    const { result } = renderHook(() => usePlaceBoards())
    const key = boardKey(2, null)

    await act(() => result.current.load(key).catch(() => {}))
    expect(result.current.peek(key)).toBeNull()
    answer = { status: 200, body: LAGOS_BOARD }
    await act(() => result.current.load(key))

    expect(result.current.peek(key)).toEqual(LAGOS_BOARD)
    expect(callsTo(fetchMock, 'GET', '/places/2/stations')).toHaveLength(2)
  })

  it('après 5 minutes, les radios gardées sont relues (la liste a pu changer)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetchMock = stubApi({ 'GET /places/2/stations': { status: 200, body: LAGOS_BOARD } })
    const { result } = renderHook(() => usePlaceBoards())
    const key = boardKey(2, null)
    await act(() => result.current.load(key))

    vi.advanceTimersByTime(5 * 60_000 + 1)

    expect(result.current.peek(key)).toBeNull()
    await act(() => result.current.load(key))
    expect(callsTo(fetchMock, 'GET', '/places/2/stations')).toHaveLength(2)
    vi.useRealTimers()
  })
})
