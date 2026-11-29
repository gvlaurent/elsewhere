// Tests du tirage de « Surprends-moi » (ELS-80, ADR-0017) : la fonction de
// hasard est reçue en paramètre, simulée ici, donc chaque tirage est connu.
import { describe, expect, it } from 'vitest'
import { pickAtRandom, surprisePlaces } from './surprise.js'

const DAKAR = { id: 1, name: 'Dakar', stationCount: 7 }
const LAGOS = { id: 2, name: 'Lagos', stationCount: 1 }
const MEXICO = { id: 3, name: 'Mexico', stationCount: 0 }

describe('Tirage de « Surprends-moi »', () => {
  it('prend l’élément qui correspond au nombre tiré, du premier au dernier', () => {
    expect(pickAtRandom([DAKAR, LAGOS], () => 0)).toBe(DAKAR)
    expect(pickAtRandom([DAKAR, LAGOS], () => 0.49)).toBe(DAKAR)
    expect(pickAtRandom([DAKAR, LAGOS], () => 0.5)).toBe(LAGOS)
    // Math.random() ne renvoie jamais 1, mais une fonction simulée pourrait :
    // on reste sur le dernier élément.
    expect(pickAtRandom([DAKAR, LAGOS], () => 1)).toBe(LAGOS)
  })

  it('ne renvoie rien pour une liste vide', () => {
    expect(pickAtRandom([], () => 0.3)).toBeNull()
  })

  it('ne propose que les lieux qui ont des radios en direct', () => {
    expect(surprisePlaces([DAKAR, MEXICO, LAGOS])).toEqual([DAKAR, LAGOS])
  })
})
