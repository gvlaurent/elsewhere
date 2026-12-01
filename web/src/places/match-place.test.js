// Tests de la comparaison de la recherche d'un lieu (ELS-92) : ni les
// accents, ni les majuscules, ni les espaces en trop ne comptent, et le
// pays en français trouve ses lieux.
import { describe, expect, it } from 'vitest'
import { buildSuggestions, filterPlaces, filterStations, isSearchable, matchesPlace } from './match-place.js'

const DAKAR = { id: 1, name: 'Dakar', countryName: 'Sénégal' }
const BOGOTA = { id: 2, name: 'Bogotá', countryName: 'Colombie' }
// Le nom du pays tel qu'il est dans les données, avec l'apostrophe courbe.
const ABIDJAN = { id: 3, name: 'Abidjan', countryName: 'Côte d’Ivoire' }
const LAGOS = { id: 4, name: 'Lagos', countryName: 'Nigeria' }

describe('matchesPlace', () => {
  it('trouve un lieu par le début ou le milieu de son nom', () => {
    expect(matchesPlace(DAKAR, 'dak')).toBe(true)
    expect(matchesPlace(DAKAR, 'kar')).toBe(true)
    expect(matchesPlace(DAKAR, 'lagos')).toBe(false)
  })

  it('ne tient pas compte des majuscules', () => {
    expect(matchesPlace(DAKAR, 'DAK')).toBe(true)
    expect(matchesPlace(BOGOTA, 'BoGoTá')).toBe(true)
  })

  it('ne tient pas compte des accents, dans un sens ou dans l’autre', () => {
    expect(matchesPlace(BOGOTA, 'bogota')).toBe(true)
    expect(matchesPlace(DAKAR, 'sénégal')).toBe(true)
    expect(matchesPlace(LAGOS, 'nigéria')).toBe(true)
  })

  it('trouve un lieu par le nom de son pays en français', () => {
    expect(matchesPlace(DAKAR, 'senegal')).toBe(true)
    expect(matchesPlace(BOGOTA, 'colom')).toBe(true)
  })

  it('l’apostrophe droite ou courbe trouve le même pays', () => {
    expect(matchesPlace(ABIDJAN, "cote d'ivoire")).toBe(true)
    expect(matchesPlace(ABIDJAN, 'côte d’ivoire')).toBe(true)
  })

  it('ignore les espaces en trop, et chaque mot peut viser le lieu ou le pays', () => {
    expect(matchesPlace(DAKAR, '  dakar  ')).toBe(true)
    expect(matchesPlace(DAKAR, 'dakar   senegal')).toBe(true)
    expect(matchesPlace(DAKAR, 'senegal dakar')).toBe(true)
    expect(matchesPlace(DAKAR, 'dakar nigeria')).toBe(false)
  })

  it('un mot ne court pas d’un champ à l’autre', () => {
    // « Dakar » puis « Sénégal » : « arsen » n'est ni dans l'un ni dans l'autre.
    expect(matchesPlace(DAKAR, 'arsen')).toBe(false)
  })

  it('une recherche vide ou faite d’espaces garde tous les lieux', () => {
    expect(matchesPlace(DAKAR, '')).toBe(true)
    expect(matchesPlace(DAKAR, '   ')).toBe(true)
  })
})

describe('filterPlaces', () => {
  it('garde les lieux qui correspondent, dans leur ordre', () => {
    const places = [ABIDJAN, BOGOTA, LAGOS, DAKAR]
    expect(filterPlaces(places, 'a')).toEqual(places)
    expect(filterPlaces(places, 'go')).toEqual([BOGOTA, LAGOS])
    expect(filterPlaces(places, 'zzz')).toEqual([])
  })

  it('une recherche vide renvoie la même liste, sans copie', () => {
    const places = [DAKAR, LAGOS]
    expect(filterPlaces(places, '  ')).toBe(places)
  })
})

// ELS-99 : la recherche de l'ordinateur (au-dessus de la carte) reprend la
// même comparaison, étendue aux radios des villes déjà lues.
const COOL_FM = { id: 21, name: 'Cool FM' }
const BEAT_FM = { id: 22, name: 'Beat FM' }
const SABAR_FM = { id: 11, name: 'Sabar FM' }
const LAGOS_BOARD = { place: LAGOS, stations: [COOL_FM, BEAT_FM] }
const DAKAR_BOARD = { place: DAKAR, stations: [SABAR_FM] }

describe('isSearchable', () => {
  it('demande au moins 2 lettres, sans compter les espaces', () => {
    expect(isSearchable('')).toBe(false)
    expect(isSearchable('d')).toBe(false)
    expect(isSearchable(' d ')).toBe(false)
    expect(isSearchable('da')).toBe(true)
    expect(isSearchable('d a')).toBe(true)
  })
})

describe('filterStations', () => {
  it('trouve une radio par son nom, sans accents ni majuscules', () => {
    expect(filterStations([LAGOS_BOARD, DAKAR_BOARD], 'COOL')).toEqual([{ place: LAGOS, station: COOL_FM }])
  })

  it('trouve les radios d’une ville par le nom de la ville ou de son pays', () => {
    expect(filterStations([LAGOS_BOARD, DAKAR_BOARD], 'lagos')).toEqual([
      { place: LAGOS, station: COOL_FM },
      { place: LAGOS, station: BEAT_FM },
    ])
    expect(filterStations([LAGOS_BOARD, DAKAR_BOARD], 'sénégal fm')).toEqual([{ place: DAKAR, station: SABAR_FM }])
  })

  it('une recherche vide ne trouve aucune radio', () => {
    expect(filterStations([LAGOS_BOARD], '  ')).toEqual([])
  })
})

describe('buildSuggestions', () => {
  const places = [DAKAR, BOGOTA, LAGOS]

  it('rien avant 2 lettres', () => {
    expect(buildSuggestions(places, [LAGOS_BOARD], 'l')).toEqual([])
  })

  it('les villes d’abord, puis les radios, chacune avec une clé stable', () => {
    expect(buildSuggestions(places, [LAGOS_BOARD, DAKAR_BOARD], 'lagos')).toEqual([
      { key: 'place-4', kind: 'place', place: LAGOS },
      { key: 'station-21', kind: 'station', place: LAGOS, station: COOL_FM },
      { key: 'station-22', kind: 'station', place: LAGOS, station: BEAT_FM },
    ])
  })

  it('une radio trouvée par son nom seul, sans ville qui corresponde', () => {
    expect(buildSuggestions(places, [LAGOS_BOARD, DAKAR_BOARD], 'beat').map((item) => item.key)).toEqual(['station-22'])
  })

  it('au plus 5 villes et 5 radios', () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ id: 100 + index, name: `Ville ${index}`, countryName: 'Pays' }))
    const board = { place: many[0], stations: Array.from({ length: 8 }, (_, index) => ({ id: 200 + index, name: `Ville FM ${index}` })) }
    const suggestions = buildSuggestions(many, [board], 'ville')
    expect(suggestions.filter((item) => item.kind === 'place')).toHaveLength(5)
    expect(suggestions.filter((item) => item.kind === 'station')).toHaveLength(5)
  })
})
