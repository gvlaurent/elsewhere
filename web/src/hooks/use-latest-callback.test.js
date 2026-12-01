// Tests du crochet useLatestCallback (relecture de la PR #83) : une
// fonction stable d'un affichage à l'autre, qui appelle toujours la
// dernière version reçue, y compris juste après un affichage, avant que
// les effets ordinaires (useEffect) soient passés.
import { renderHook } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { describe, expect, it } from 'vitest'
import { useLatestCallback } from './use-latest-callback.js'

describe('useLatestCallback', () => {
  it('renvoie la même fonction à chaque affichage', () => {
    const { result, rerender } = renderHook(({ n }) => useLatestCallback(() => n), { initialProps: { n: 1 } })
    const first = result.current

    rerender({ n: 2 })

    expect(result.current).toBe(first)
  })

  it('appelle la dernière version reçue, avec ses arguments et sa valeur de retour', () => {
    const { result, rerender } = renderHook(({ n }) => useLatestCallback((x) => x + n), { initialProps: { n: 1 } })
    const add = result.current

    rerender({ n: 10 })

    expect(add(5)).toBe(15)
  })

  it('à jour dès la fin de l’affichage, avant tout effet ordinaire (useEffect)', () => {
    // Un useLayoutEffect écrit après le crochet passe aussitôt l'affichage
    // fait, avant les effets ordinaires : comme un clic qui arriverait
    // juste après. Il doit déjà voir la dernière version.
    const seen = []
    const { rerender } = renderHook(
      ({ n }) => {
        const read = useLatestCallback(() => n)
        useLayoutEffect(() => {
          seen.push(read())
        })
      },
      { initialProps: { n: 1 } },
    )

    rerender({ n: 2 })

    expect(seen).toEqual([1, 2])
  })
})
