// Tests du crochet useApiData : chargement, succès, erreur et nouvel
// essai, et surtout une réponse en retard ignorée après un changement de
// lieu (elle ne doit jamais remplacer la plus récente).
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useApiData } from './use-api-data.js'

// Fausse fonction d'appel : chaque appel attend que le test le règle.
// Renvoie { load, answer(key, value), fail(key, error) }.
function deferredLoad() {
  const pending = new Map()
  const load = vi.fn(
    (key) =>
      new Promise((resolve, reject) => {
        pending.set(key, { resolve, reject })
      }),
  )
  return {
    load,
    answer: (key, value) => pending.get(key).resolve(value),
    fail: (key, error) => pending.get(key).reject(error),
  }
}

describe('useApiData', () => {
  it('passe de « chargement » aux données', async () => {
    const { load, answer } = deferredLoad()
    const { result } = renderHook(() => useApiData(load, '1'))
    expect(result.current.status).toBe('loading')

    await act(async () => answer('1', { name: 'Dakar' }))

    expect(result.current).toMatchObject({ status: 'success', data: { name: 'Dakar' }, error: null })
  })

  it('ignore une réponse en retard arrivée après un changement de lieu', async () => {
    const { load, answer } = deferredLoad()
    const { result, rerender } = renderHook(({ key }) => useApiData(load, key), { initialProps: { key: '1' } })

    // L'auditeur passe de Dakar (1) à Lagos (2) avant la réponse de Dakar.
    rerender({ key: '2' })
    await act(async () => answer('2', { name: 'Lagos' }))
    await act(async () => answer('1', { name: 'Dakar' }))

    expect(result.current.data).toEqual({ name: 'Lagos' })
  })

  it('signale une erreur, puis relance l\'appel avec retry()', async () => {
    const { load, answer, fail } = deferredLoad()
    const { result } = renderHook(() => useApiData(load, '1'))
    const error = new Error('Erreur interne du serveur')
    await act(async () => fail('1', error))
    expect(result.current).toMatchObject({ status: 'error', error })

    act(() => result.current.retry())
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2))
    await act(async () => answer('1', { name: 'Dakar' }))

    expect(result.current).toMatchObject({ status: 'success', data: { name: 'Dakar' } })
  })
})
