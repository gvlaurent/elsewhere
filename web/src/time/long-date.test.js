// Tests de la date longue partagée (« 28 novembre 2026 »).
import { describe, expect, it } from 'vitest'
import { formatLongDate } from './long-date.js'

describe('formatLongDate', () => {
  it('écrit une date en toutes lettres, dans le fuseau demandé', () => {
    // 23 h 30 UTC le 28 : encore le 28 en UTC, déjà le 29 à Tokyo.
    const instant = new Date('2026-11-28T23:30:00Z')
    expect(formatLongDate(instant, 'UTC')).toBe('28 novembre 2026')
    expect(formatLongDate(instant, 'Asia/Tokyo')).toBe('29 novembre 2026')
  })
})
