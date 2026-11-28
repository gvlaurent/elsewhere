// Tests du crochet useCurrentMinute : l'instant se renouvelle au début de
// chaque minute, et la minuterie est arrêtée quand l'écran disparaît.
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useCurrentMinute } from './use-current-minute.js'

afterEach(() => {
  vi.useRealTimers()
})

describe('useCurrentMinute', () => {
  it('se met à jour au changement de minute, puis à la minute suivante', () => {
    vi.useFakeTimers({ now: new Date('2026-11-28T21:58:40Z') })
    const { result } = renderHook(() => useCurrentMinute())
    expect(result.current.toISOString()).toBe('2026-11-28T21:58:40.000Z')

    // Encore 19,999 s : rien ne change avant la minute pile.
    act(() => vi.advanceTimersByTime(19_999))
    expect(result.current.toISOString()).toBe('2026-11-28T21:58:40.000Z')

    act(() => vi.advanceTimersByTime(1))
    expect(result.current.toISOString()).toBe('2026-11-28T21:59:00.000Z')

    act(() => vi.advanceTimersByTime(60_000))
    expect(result.current.toISOString()).toBe('2026-11-28T22:00:00.000Z')
  })

  it('arrête sa minuterie au démontage', () => {
    vi.useFakeTimers({ now: new Date('2026-11-28T21:58:40Z') })
    const { unmount } = renderHook(() => useCurrentMinute())
    expect(vi.getTimerCount()).toBe(1)

    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })
})
