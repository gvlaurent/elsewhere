// Tests du nom d'un lieu affiché par les écrans : « Accra, Ghana ».
import { describe, expect, it } from 'vitest'
import { formatPlace } from './place-text.js'

describe('formatPlace', () => {
  it('écrit la ville puis le pays', () => {
    expect(formatPlace({ placeName: 'Accra', countryName: 'Ghana' })).toBe('Accra, Ghana')
  })

  it("n'écrit que ce qui est fourni, et rien s'il n'y a rien", () => {
    expect(formatPlace({ placeName: 'Accra' })).toBe('Accra')
    expect(formatPlace({ countryName: 'Ghana' })).toBe('Ghana')
    expect(formatPlace({})).toBe('')
  })
})
