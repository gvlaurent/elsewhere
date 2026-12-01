// Tests de la liste d'entrée : les stations de l'écran d'où l'on a lancé
// la lecture, et la radio suivante, prise seulement dans cette liste.
import { describe, expect, it } from 'vitest'
import { nextStation, placeEntry, themeEntry } from './entry-list.js'

const DAKAR = { id: 3, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar' }

describe('placeEntry', () => {
  it('donne à chaque station du lieu son lieu, son pays (code du drapeau) et son fuseau, et le chemin du tableau', () => {
    const entry = placeEntry(DAKAR, [
      { id: 1, name: 'Radio Teranga', streamUrl: 'https://teranga.example/live', homepageUrl: null, title: 'X' },
    ])

    expect(entry).toEqual({
      kind: 'place',
      // Sans thème du filtre (ELS-87) : null.
      themeSlug: null,
      id: 3,
      name: 'Dakar',
      path: '/lieux/3',
      stations: [
        {
          id: 1,
          name: 'Radio Teranga',
          streamUrl: 'https://teranga.example/live',
          // Le lieu, pour savoir quelle ville tamponner sur la carte (ELS-100).
          placeId: 3,
          placeName: 'Dakar',
          countryCode: 'SN',
          countryName: 'Sénégal',
          timezone: 'Africa/Dakar',
        },
      ],
    })
  })

  it('garde le thème du filtre de la page Lieux, s’il est donné (ELS-87)', () => {
    expect(placeEntry(DAKAR, [], 'jazz').themeSlug).toBe('jazz')
  })
})

describe('themeEntry', () => {
  it('garde le slug du thème dans themeSlug (même forme que placeEntry), et le lieu et le pays de chaque station', () => {
    const entry = themeEntry({ slug: 'highlife', name: 'Highlife' }, [
      {
        id: 9,
        name: 'Joy FM',
        streamUrl: 'https://joy.example/live',
        placeName: 'Accra',
        countryCode: 'GH',
        countryName: 'Ghana',
        timezone: 'Africa/Accra',
        title: null,
      },
    ])

    expect(entry).toEqual({
      kind: 'theme',
      themeSlug: 'highlife',
      name: 'Highlife',
      path: '/themes/highlife',
      stations: [
        {
          id: 9,
          name: 'Joy FM',
          streamUrl: 'https://joy.example/live',
          // L'API des thèmes ne donne pas l'identifiant du lieu : null,
          // jamais un lieu deviné (ELS-100).
          placeId: null,
          placeName: 'Accra',
          countryCode: 'GH',
          countryName: 'Ghana',
          timezone: 'Africa/Accra',
        },
      ],
    })
  })
})

describe('nextStation', () => {
  const stations = [{ id: 1 }, { id: 2 }, { id: 3 }]

  it('donne la station qui suit dans la liste', () => {
    expect(nextStation(stations, 1)).toEqual({ id: 2 })
  })

  it('revient au début après la dernière : la liste tourne en boucle', () => {
    expect(nextStation(stations, 3)).toEqual({ id: 1 })
  })

  it("ne propose rien s'il n'y a pas d'autre station dans la liste", () => {
    expect(nextStation([{ id: 1 }], 1)).toBeNull()
    expect(nextStation([], 1)).toBeNull()
  })

  it("ne prend jamais une station hors de la liste : une station absente mène à la première de la liste", () => {
    expect(nextStation(stations, 99)).toEqual({ id: 1 })
  })
})
