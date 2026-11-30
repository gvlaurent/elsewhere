// Tests de la comparaison de la recherche d'un lieu (ELS-92) : ni les
// accents, ni les majuscules, ni les espaces en trop ne comptent, et le
// pays en français trouve ses lieux.
import { describe, expect, it } from 'vitest'
import { filterPlaces, matchesPlace } from './match-place.js'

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
