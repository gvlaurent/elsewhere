// Tests des tampons de la semaine (ELS-103) : les villes des moments gardés
// pendant les 7 derniers jours, une seule fois chacune, de la plus récente
// à la plus ancienne. Depuis ELS-116 : le moment tout juste tamponné
// placé en tête sans attendre la relecture (withJustKept), et la clé de
// ville unique, partagée avec la carte. Depuis ELS-104 : findCityPlace,
// partagé avec les lignes de Mes moments.
import { describe, expect, it } from 'vitest'
import { WEEK_MS, cityKey, findCityPlace, weekStamps, withJustKept } from './week-stamps.js'

const NOW = Date.parse('2026-12-01T12:00:00Z')
const DAY = 24 * 60 * 60 * 1000

// Un moment comme l'API le renvoie, gardé « daysAgo » jours avant NOW.
function moment(id, placeName, countryCode, daysAgo, localTime = '2026-11-30T22:05:00') {
  return {
    id, placeName, countryCode, countryName: 'Pays', stationName: `Radio ${id}`,
    keptAt: new Date(NOW - daysAgo * DAY).toISOString(), localTime,
  }
}

describe('weekStamps', () => {
  it('garde les moments des 7 derniers jours, un tampon par ville, le plus récent d’abord', () => {
    const moments = [
      moment(5, 'Dakar', 'SN', 0.5, '2026-12-01T11:30:00'),
      moment(4, 'Lisbonne', 'PT', 2),
      moment(3, 'Dakar', 'SN', 3),
      moment(2, 'Tokyo', 'JP', 6.9),
      moment(1, 'Lima', 'PE', 7.1),
    ]
    const stamps = weekStamps(moments, NOW)
    expect(stamps.map((stamp) => stamp.placeName)).toEqual(['Dakar', 'Lisbonne', 'Tokyo'])
    // Dakar : l'heure du moment le plus récent dans cette ville.
    expect(stamps[0]).toMatchObject({ key: 'SN:Dakar', countryCode: 'SN', localTime: '2026-12-01T11:30:00', momentId: 5 })
  })

  it('la limite est exactement 7 × 24 heures avant maintenant', () => {
    expect(WEEK_MS).toBe(7 * DAY)
    expect(weekStamps([moment(1, 'Lima', 'PE', 7)], NOW)).toHaveLength(1)
    expect(weekStamps([moment(1, 'Lima', 'PE', 7.0001)], NOW)).toHaveLength(0)
  })

  it('deux villes du même nom dans deux pays font deux tampons', () => {
    const stamps = weekStamps([moment(2, 'Santiago', 'CL', 1), moment(1, 'Santiago', 'ES', 2)], NOW)
    expect(stamps.map((stamp) => stamp.key)).toEqual(['CL:Santiago', 'ES:Santiago'])
  })

  it('ignore un moment sans date lisible, et rend une liste vide sans moments', () => {
    expect(weekStamps([{ ...moment(1, 'Lima', 'PE', 1), keptAt: 'pas une date' }], NOW)).toEqual([])
    expect(weekStamps([], NOW)).toEqual([])
  })

  it('un moment daté dans le futur (horloge de l’appareil en retard) compte dans la semaine', () => {
    expect(weekStamps([moment(1, 'Lima', 'PE', -0.1)], NOW)).toHaveLength(1)
  })
})

describe('cityKey', () => {
  it('relie le code du pays et le nom de la ville', () => {
    expect(cityKey('SN', 'Dakar')).toBe('SN:Dakar')
  })

  it('une seule clé pour la carte et les tampons (ELS-116) : le séparateur « : » ne change pas le dessin d’ELS-103', () => {
    expect(cityKey('KR', 'Séoul')).toBe('KR:Séoul')
  })
})

describe('withJustKept (ELS-116)', () => {
  const stamps = () => weekStamps([moment(2, 'Lagos', 'NG', 1), moment(1, 'Dakar', 'SN', 2)], NOW)
  // Le moment tel que « Garder ce moment » le note au toucher (use-keep-moment.js).
  const kept = { stationId: 11, placeName: 'Tokyo', countryCode: 'JP', localTime: '2026-12-01T21:00:00' }

  it('sans moment tout juste gardé : les tampons tels quels', () => {
    const list = stamps()
    expect(withJustKept(list, null)).toBe(list)
  })

  it('une ville nouvelle : son tampon arrive en tête, avec l’heure sur place notée au toucher', () => {
    const list = withJustKept(stamps(), kept)
    expect(list.map((stamp) => stamp.key)).toEqual(['JP:Tokyo', 'NG:Lagos', 'SN:Dakar'])
    expect(list[0]).toMatchObject({ placeName: 'Tokyo', countryCode: 'JP', localTime: '2026-12-01T21:00:00' })
  })

  it('une ville déjà dans la semaine : elle remonte en tête, une seule fois', () => {
    const list = withJustKept(stamps(), { ...kept, placeName: 'Dakar', countryCode: 'SN' })
    expect(list.map((stamp) => stamp.key)).toEqual(['SN:Dakar', 'NG:Lagos'])
  })

  it('déjà en tête (la relecture l’a donné) : la liste ne change pas', () => {
    const list = stamps()
    expect(withJustKept(list, { ...kept, placeName: 'Lagos', countryCode: 'NG' })).toBe(list)
  })

  it('un moment sans ville ni pays (page d’un thème) : rien n’est inventé', () => {
    const list = stamps()
    expect(withJustKept(list, { ...kept, placeName: null })).toBe(list)
    expect(withJustKept(list, { ...kept, countryCode: null })).toBe(list)
  })
})

describe('findCityPlace (ELS-104)', () => {
  const PLACES = [
    { id: 1, name: 'Santiago', countryCode: 'CL' },
    { id: 2, name: 'Santiago', countryCode: 'ES' },
  ]

  it('retrouve le lieu par son pays et son nom : deux villes de même nom restent distinctes', () => {
    expect(findCityPlace(PLACES, 'ES', 'Santiago')).toBe(PLACES[1])
    expect(findCityPlace(PLACES, 'CL', 'Santiago')).toBe(PLACES[0])
  })

  it('ville absente de la carte : null, sans erreur', () => {
    expect(findCityPlace(PLACES, 'PE', 'Lima')).toBeNull()
    expect(findCityPlace([], 'CL', 'Santiago')).toBeNull()
  })
})
