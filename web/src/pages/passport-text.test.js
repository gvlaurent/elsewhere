// Tests des textes des écrans du passeport.
import { describe, expect, it } from 'vitest'
import { formatMomentCount } from './passport-text.js'

describe('formatMomentCount', () => {
  it('accorde « moment » au nombre', () => {
    expect(formatMomentCount(1)).toBe('1 moment')
    expect(formatMomentCount(3)).toBe('3 moments')
  })
})
