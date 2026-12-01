// Tests du message d'attente (ELS-119) : « Chargement… » tout de suite,
// puis le message de réveil du serveur après 3 secondes, et plus rien à
// l'arrivée des données. Les fausses horloges de Vitest (vi.useFakeTimers)
// font avancer le temps sans attendre vraiment.
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LOADING_MESSAGE, WAKE_UP_DELAY_MS, WAKE_UP_MESSAGE, useLoadingMessage } from './use-loading-message.js'

afterEach(() => {
  vi.useRealTimers()
})

describe('useLoadingMessage', () => {
  it('les textes et le délai du ticket', () => {
    expect(WAKE_UP_DELAY_MS).toBe(3000)
    expect(LOADING_MESSAGE).toBe('Chargement…')
    expect(WAKE_UP_MESSAGE).toBe('Le serveur se réveille, ça peut prendre jusqu’à une minute…')
  })

  it('dit « Chargement… », puis le réveil du serveur après 3 s, pas avant', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useLoadingMessage(true))
    expect(result.current).toBe(LOADING_MESSAGE)

    act(() => vi.advanceTimersByTime(WAKE_UP_DELAY_MS - 1))
    expect(result.current).toBe(LOADING_MESSAGE)
    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toBe(WAKE_UP_MESSAGE)
  })

  it('ne dit plus rien à l’arrivée des données, et repart de zéro au chargement suivant', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ isLoading }) => useLoadingMessage(isLoading), {
      initialProps: { isLoading: true },
    })
    act(() => vi.advanceTimersByTime(WAKE_UP_DELAY_MS))
    expect(result.current).toBe(WAKE_UP_MESSAGE)

    rerender({ isLoading: false })
    expect(result.current).toBeNull()

    // Un nouvel essai (après une erreur) : de nouveau « Chargement… », et
    // le message de réveil seulement 3 s plus tard.
    rerender({ isLoading: true })
    expect(result.current).toBe(LOADING_MESSAGE)
    act(() => vi.advanceTimersByTime(WAKE_UP_DELAY_MS))
    expect(result.current).toBe(WAKE_UP_MESSAGE)
  })

  it('données arrivées avant 3 s : jamais de message de réveil', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ isLoading }) => useLoadingMessage(isLoading), {
      initialProps: { isLoading: true },
    })
    act(() => vi.advanceTimersByTime(1000))
    rerender({ isLoading: false })
    act(() => vi.advanceTimersByTime(WAKE_UP_DELAY_MS))
    expect(result.current).toBeNull()
  })
})
