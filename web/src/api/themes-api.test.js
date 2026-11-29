// Tests de la forme d'un slug de thème lu dans l'adresse (ELS-87). La règle
// est celle de themeSlugSchema côté API (api/src/config/themes.js).
import { describe, expect, it } from 'vitest'
import { isThemeSlug } from './themes-api.js'

describe('isThemeSlug', () => {
  it('accepte minuscules, chiffres et tirets simples, jusqu’à 64 caractères, et refuse le reste', () => {
    expect(isThemeSlug('jazz')).toBe(true)
    expect(isThemeSlug('musique-du-monde-2')).toBe(true)
    expect(isThemeSlug('a'.repeat(64))).toBe(true)

    expect(isThemeSlug('a'.repeat(65))).toBe(false)
    expect(isThemeSlug('Jazz')).toBe(false)
    expect(isThemeSlug('jazz--rock')).toBe(false)
    expect(isThemeSlug('-jazz')).toBe(false)
    expect(isThemeSlug('../auth')).toBe(false)
    expect(isThemeSlug('')).toBe(false)
  })
})
