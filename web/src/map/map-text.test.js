// Tests des textes de la carte Atlas (ELS-98) : le nom accessible d'une
// ville et d'un point groupé, et l'étiquette « 17 h 24, 24 radios ».
import { describe, expect, it } from 'vitest'
import { cityCaption, cityName, groupName, offMapHint } from './map-text.js'

const SEOUL = { name: 'Séoul', countryName: 'Corée du Sud', timezone: 'Asia/Seoul', stationCount: 24 }
const DAKAR = { name: 'Dakar', countryName: 'Sénégal', timezone: 'Africa/Dakar', stationCount: 1 }

describe('Textes de la carte', () => {
  it('le nom d’une ville : la ville, son pays et son nombre de radios', () => {
    expect(cityName(SEOUL)).toBe('Séoul, Corée du Sud, 24 radios')
    expect(cityName(DAKAR)).toBe('Dakar, Sénégal, 1 radio')
  })

  it('l’étiquette : l’heure du fuseau de la ville et son nombre de radios', () => {
    // 8 h 24 à Paris en hiver, c'est 7 h 24 en temps universel : 16 h 24 à Séoul.
    const now = new Date('2026-12-01T07:24:00Z')
    expect(cityCaption(SEOUL, now)).toBe('16 h 24, 24 radios')
    expect(cityCaption(DAKAR, now)).toBe('7 h 24, 1 radio')
    // Un fuseau inconnu : le nombre de radios seul, jamais une heure fausse.
    expect(cityCaption({ ...DAKAR, timezone: 'Nulle/Part' }, now)).toBe('1 radio')
  })

  it('le nom d’un point groupé : le nombre de villes, puis leurs noms', () => {
    expect(groupName([SEOUL, DAKAR])).toBe('2 villes : Séoul, Dakar')
  })
})

describe('offMapHint (ELS-104)', () => {
  it('le message d’une ligne de Mes moments dont la ville n’est plus sur la carte', () => {
    expect(offMapHint('Lima')).toBe('Lima n’est plus sur la carte.')
  })
})
