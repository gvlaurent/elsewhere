// Tests du choix de la ville suggérée par le passeport fermé (ELS-101) :
// une ville où c'est le soir (18 h 00 à 22 h 59), dont une radio transmet
// ses titres, tirée au hasard, en lisant au plus 5 tableaux du direct, un
// par un ; sinon, n'importe quelle ville avec une radio.
import { describe, expect, it, vi } from 'vitest'
import { eveningPlaces, MAX_BOARD_READS, pickStation, shuffle, suggestCity } from './suggest-city.js'

// 1er décembre 2026, 09 h 24 à Greenwich : 18 h 24 à Séoul (UTC+9),
// 18 h 24 à Tokyo, 10 h 24 à Lagos (UTC+1), 04 h 24 à Lima (UTC−5),
// 19 h 54 à Adélaïde (UTC+10 h 30 en été austral), 23 h 24 à Kiritimati
// (UTC+14).
const NOW = new Date('2026-12-01T09:24:00Z')

function place(id, name, timezone, stationCount = 2) {
  return { id, name, countryCode: 'XX', countryName: 'Pays', timezone, stationCount }
}

const SEOUL = place(1, 'Séoul', 'Asia/Seoul')
const TOKYO = place(2, 'Tokyo', 'Asia/Tokyo')
const LAGOS = place(3, 'Lagos', 'Africa/Lagos')
const LIMA = place(4, 'Lima', 'America/Lima')
const ADELAIDE = place(5, 'Adélaïde', 'Australia/Adelaide')
const KIRITIMATI = place(6, 'Kiritimati', 'Pacific/Kiritimati')

function station(id, givesTitles) {
  return { id, name: `Radio ${id}`, streamUrl: `https://flux.example/${id}`, homepageUrl: null, givesTitles, title: null }
}

// Un faux loadBoard : renvoie le tableau donné pour chaque ville, et note
// l'ordre des lectures. Reçoit { [placeId]: stations | Error }.
function fakeBoards(byPlace) {
  return vi.fn(async (placeId) => {
    const stations = byPlace[placeId]
    if (stations instanceof Error) throw stations
    return { place: { id: placeId }, stations: stations ?? [] }
  })
}

// Un tirage au hasard qui ne mélange rien : Fisher-Yates avec 0,999…
// échange chaque élément avec lui-même, l'ordre de la liste est gardé.
const KEEP_ORDER = () => 0.9999

describe('eveningPlaces', () => {
  it('garde les villes où il est entre 18 h 00 et 22 h 59', () => {
    expect(eveningPlaces([SEOUL, TOKYO, LAGOS, LIMA, ADELAIDE, KIRITIMATI], NOW)).toEqual([SEOUL, TOKYO, ADELAIDE])
  })

  it('18 h 00 pile compte, 23 h 00 pile non', () => {
    const sixPm = new Date('2026-12-01T09:00:00Z') // 18 h 00 à Séoul
    const elevenPm = new Date('2026-12-01T14:00:00Z') // 23 h 00 à Séoul
    expect(eveningPlaces([SEOUL], sixPm)).toEqual([SEOUL])
    expect(eveningPlaces([SEOUL], elevenPm)).toEqual([])
  })

  it('ignore une ville sans fuseau ou avec un fuseau inconnu', () => {
    expect(eveningPlaces([place(9, 'Nulle part', null), place(10, 'Ailleurs', 'Mars/Olympus')], NOW)).toEqual([])
  })
})

describe('shuffle', () => {
  it('rend une nouvelle liste avec les mêmes éléments, sans toucher l’originale', () => {
    const list = [1, 2, 3, 4]
    const mixed = shuffle(list, () => 0)
    expect(mixed).not.toBe(list)
    expect(list).toEqual([1, 2, 3, 4])
    expect([...mixed].sort()).toEqual([1, 2, 3, 4])
    // Avec 0 à chaque tirage, Fisher-Yates fait tourner la liste d'un cran.
    expect(mixed).toEqual([2, 3, 4, 1])
  })
})

describe('pickStation', () => {
  it('préfère une radio qui transmet ses titres', () => {
    expect(pickStation([station(1, null), station(2, false), station(3, true)]).id).toBe(3)
  })

  it('sinon, la première radio ; null sans radio', () => {
    expect(pickStation([station(1, null), station(2, false)]).id).toBe(1)
    expect(pickStation([])).toBeNull()
  })
})

describe('suggestCity', () => {
  it('choisit la première ville du soir dont une radio transmet ses titres, et cette radio', async () => {
    const loadBoard = fakeBoards({ 1: [station(11, false)], 2: [station(21, null), station(22, true)] })

    const choice = await suggestCity({ places: [LAGOS, SEOUL, TOKYO], now: NOW, loadBoard, random: KEEP_ORDER })

    expect(choice).toEqual({ placeId: 2, stationId: 22 })
    // Un par un, dans l'ordre du tirage : Séoul (aucune radio à titres), puis Tokyo.
    expect(loadBoard.mock.calls.map(([id]) => id)).toEqual([1, 2])
  })

  it('lit les tableaux un par un : le suivant attend la réponse du précédent', async () => {
    let answerFirst
    const loadBoard = vi.fn((placeId) => {
      if (placeId === 1) return new Promise((resolve) => (answerFirst = resolve))
      return Promise.resolve({ place: { id: placeId }, stations: [station(22, true)] })
    })

    const pending = suggestCity({ places: [SEOUL, TOKYO], now: NOW, loadBoard, random: KEEP_ORDER })
    await Promise.resolve()
    expect(loadBoard).toHaveBeenCalledTimes(1)

    answerFirst({ place: { id: 1 }, stations: [] })
    expect(await pending).toEqual({ placeId: 2, stationId: 22 })
  })

  it(`lit au plus ${MAX_BOARD_READS} tableaux de villes du soir, puis prend une ville avec une radio`, async () => {
    // Sept villes du soir (même fuseau que Séoul), aucune radio à titres.
    const evening = [1, 2, 3, 4, 5, 6, 7].map((id) => place(id, `Ville ${id}`, 'Asia/Seoul'))
    const loadBoard = fakeBoards({})
    // Le dernier tirage (la ville de secours) prend l'indice 0 de la liste
    // des villes avec une radio : la ville 1, déjà lue (le cache commun la
    // rendra sans nouvel appel réseau).
    const draws = [...Array(6).fill(0.9999), 0]
    const random = () => draws.shift()
    loadBoard.mockImplementation(async (placeId) => ({ place: { id: placeId }, stations: [station(placeId * 10, false)] }))

    const choice = await suggestCity({ places: evening, now: NOW, loadBoard, random })

    expect(loadBoard.mock.calls.map(([id]) => id)).toEqual([1, 2, 3, 4, 5, 1])
    expect(choice).toEqual({ placeId: 1, stationId: 10 })
  })

  it('aucune ville du soir : une ville avec une radio, au hasard, et une seule lecture', async () => {
    const loadBoard = fakeBoards({ 4: [station(41, false), station(42, null)] })

    const choice = await suggestCity({
      places: [LAGOS, LIMA, place(7, 'Muette', 'Africa/Lagos', 0)],
      now: NOW,
      loadBoard,
      // 0,6 × 2 villes avec une radio → la seconde : Lima.
      random: () => 0.6,
    })

    expect(choice).toEqual({ placeId: 4, stationId: 41 })
    expect(loadBoard).toHaveBeenCalledTimes(1)
  })

  it('un tableau du soir illisible est passé : la ville suivante est lue', async () => {
    const loadBoard = fakeBoards({ 1: new Error('Panne'), 2: [station(22, true)] })

    expect(await suggestCity({ places: [SEOUL, TOKYO], now: NOW, loadBoard, random: KEEP_ORDER })).toEqual({
      placeId: 2,
      stationId: 22,
    })
  })

  it('rien à suggérer : aucune ville, ville de secours sans radio, ou sa lecture en échec', async () => {
    expect(await suggestCity({ places: [], now: NOW, loadBoard: fakeBoards({}), random: KEEP_ORDER })).toBeNull()
    expect(await suggestCity({ places: [LAGOS], now: NOW, loadBoard: fakeBoards({ 3: [] }), random: KEEP_ORDER })).toBeNull()
    expect(
      await suggestCity({ places: [LAGOS], now: NOW, loadBoard: fakeBoards({ 3: new Error('Panne') }), random: KEEP_ORDER }),
    ).toBeNull()
  })
})
