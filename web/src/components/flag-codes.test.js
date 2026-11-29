// Test des données des drapeaux (ELS-85, ADR-0020) : chaque pays des lieux
// d'Elsewhere (les six lieux de départ et la capitale de chaque pays,
// api/src/config/starting-places.js) a son drapeau en pixels, sauf s'il
// figure dans la courte liste d'exceptions ci-dessous, avec sa raison.
// Ainsi, un pays ajouté aux lieux sans drapeau fait échouer le test.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import { STARTING_PLACES } from '../../../api/src/config/starting-places.js'
import { FLAG_CODES } from './flag-codes.js'

// Pays des lieux sans drapeau, avec la raison. Vide avec flag-icons 7.6.0 :
// les 194 pays des lieux ont tous leur drapeau.
const PLACES_WITHOUT_FLAG = {}

describe('Drapeaux des lieux', () => {
  it('chaque pays des lieux a un drapeau, ou une exception justifiée', () => {
    const placeCodes = [...new Set(STARTING_PLACES.map((place) => place.countryCode.toLowerCase()))]
    const missing = placeCodes.filter((code) => !FLAG_CODES.includes(code) && !(code in PLACES_WITHOUT_FLAG))

    expect(placeCodes.length).toBeGreaterThan(190)
    expect(missing).toEqual([])
  })

  it('chaque code de la liste a son fichier dans web/public/flags/, et la licence de la source est à côté', () => {
    // Vitest se lance depuis web/ (npm test) : le dossier est relatif à lui.
    const publicFlags = join(process.cwd(), 'public', 'flags')
    // Les six dessinés à la main, plus ceux tirés de flag-icons.
    expect(FLAG_CODES.length).toBeGreaterThan(240)
    for (const code of FLAG_CODES) {
      expect(code).toMatch(/^[a-z]{2}$/)
      expect(existsSync(join(publicFlags, `${code}.svg`)), code).toBe(true)
    }
    expect(existsSync(join(publicFlags, 'LICENSE'))).toBe(true)
  })
})
