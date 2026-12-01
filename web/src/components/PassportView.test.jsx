// Tests de la vue Passeport de la colonne, sur ordinateur (ELS-103,
// refonte Atlas) : les tampons des 7 derniers jours (une ville, un tampon),
// « Tout le passeport » (la liste des pays), les compteurs du pied, le
// clic sur un tampon qui choisit la ville sur la carte sans lancer le son,
// et le visiteur sans compte (le moment en attente, puis « Crée ton
// passeport pour les garder »). Sur téléphone, la même vue s'ouvre dans le
// tiroir (dernier test, et PassportDrawer.test.jsx, ELS-110).
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { savePendingMoment } from '../player/pending-moment.js'
import { stampStyle } from '../passport/stamp-style.js'
import { MEMBER, callsTo, flagOf, renderApp, stubApi, stubAudio, stubMedia } from '../test-utils.jsx'

// Le point de Dakar sur la carte Atlas (ELS-98) : aria-pressed dit s'il
// est la ville choisie.
const dakarPoint = () => screen.getByRole('button', { name: 'Dakar, Sénégal, 1 radio' })

const DAY = 24 * 60 * 60 * 1000
const CONNECTED = { 'GET /auth/me': { status: 200, body: { user: MEMBER } } }

const DAKAR = { id: 3, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar', latitude: 14.7, longitude: -17.4, stationCount: 1 }
const LAGOS = { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos', latitude: 6.45, longitude: 3.39, stationCount: 2 }

// Un moment comme l'API le renvoie, gardé « daysAgo » jours avant l'instant
// du test.
function moment(id, place, daysAgo, localTime) {
  return {
    id, stationId: 20 + id, themeId: null, stationName: `Radio ${id}`, placeName: place.name,
    countryCode: place.countryCode, countryName: place.countryName, themeName: null, trackTitle: null,
    keptAt: new Date(Date.now() - daysAgo * DAY).toISOString(), localTime,
  }
}

// Trois moments : Dakar deux fois cette semaine, Lima il y a dix jours
// (hors de la semaine, et absent de la carte).
const LIMA = { name: 'Lima', countryCode: 'PE', countryName: 'Pérou' }
const MOMENTS = () => [
  moment(3, DAKAR, 0.2, '2026-11-30T22:05:00'),
  moment(2, LAGOS, 1, '2026-11-29T07:40:00'),
  moment(1, DAKAR, 2, '2026-11-28T10:00:00'),
  moment(0, LIMA, 10, '2026-11-20T18:00:00'),
]
const PASSPORT = {
  countries: [
    { countryCode: 'SN', countryName: 'Sénégal', momentCount: 2, lastKeptAt: '2026-11-30T22:05:00.000Z', lastLocalTime: '2026-11-30T22:05:00' },
    { countryCode: 'NG', countryName: 'Nigeria', momentCount: 1, lastKeptAt: '2026-11-29T06:40:00.000Z', lastLocalTime: '2026-11-29T07:40:00' },
    { countryCode: 'PE', countryName: 'Pérou', momentCount: 1, lastKeptAt: '2026-11-20T23:00:00.000Z', lastLocalTime: '2026-11-20T18:00:00' },
  ],
}

const API = {
  'GET /themes': { status: 200, body: { themes: [] } },
  'GET /places': { status: 200, body: { places: [LAGOS, DAKAR] } },
  'GET /places/random': { status: 404, body: { error: { message: 'Aucun lieu', details: [] } } },
  'GET /places/3/stations': { status: 200, body: { place: DAKAR, stations: [{ id: 31, name: 'Radio Dakar', streamUrl: 'https://flux.example/dakar', homepageUrl: null, title: null }] } },
}

const MEMBER_API = () => ({
  ...API, ...CONNECTED,
  'GET /moments': { status: 200, body: { moments: MOMENTS() } },
  'GET /passport': { status: 200, body: PASSPORT },
})

// Ouvre une adresse en version ordinateur ; renvoie le faux fetch.
function openDesktop(path, routes) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi(routes)
  renderApp(path)
  return fetchMock
}

const column = () => screen.getByRole('region', { name: 'Passeport' })
const week = () => within(column()).getByRole('region', { name: /^Cette semaine/ })

afterEach(() => {
  sessionStorage.clear()
})

describe('Vue Passeport (ordinateur) : membre', () => {
  it('les tampons des 7 derniers jours, une ville une fois, avec l’heure sur place en petit et le drapeau', async () => {
    openDesktop('/passeport', MEMBER_API())

    expect(await within(column()).findByRole('heading', { level: 2, name: 'Cette semaine, 2 villes' })).toBeInTheDocument()
    expect(within(column()).getByRole('heading', { level: 1, name: 'Passeport' })).toBeInTheDocument()
    const stamps = within(week()).getAllByRole('listitem')
    expect(stamps).toHaveLength(2)
    expect(stamps[0]).toHaveTextContent('Dakar')
    // Dakar : l'heure du moment le plus récent, sur place.
    expect(stamps[0]).toHaveTextContent('30 nov., 22 h 05')
    expect(stamps[1]).toHaveTextContent('Lagos')
    expect(stamps.map(flagOf)).toEqual(['SN', 'NG'])
    // Lima (il y a dix jours) n'est pas dans la semaine.
    expect(within(week()).queryByText('Lima')).not.toBeInTheDocument()
  })

  it('chaque tampon garde son dessin, tiré de la ville, d’une visite à l’autre', async () => {
    openDesktop('/passeport', MEMBER_API())
    const dakar = await within(column()).findByRole('button', { name: /^Dakar,/ })
    const { shape, line, color } = stampStyle('SN:Dakar')
    expect(dakar).toHaveClass(`stamp--${shape}`, `stamp--${line}`, `stamp--${color}`)
  })

  it('« Tout le passeport » mène à la liste de tous les pays, chacun vers son détail, et à tous les moments', async () => {
    openDesktop('/passeport', MEMBER_API())

    const link = await within(column()).findByRole('link', { name: 'Tout le passeport' })
    expect(link).toHaveAttribute('href', '#tout-le-passeport')
    const all = within(column()).getByRole('heading', { level: 2, name: 'Tout le passeport' })
    expect(all).toHaveAttribute('id', 'tout-le-passeport')
    const countries = within(within(column()).getByRole('list', { name: 'Pays de mon passeport' })).getAllByRole('link')
    expect(countries.map((country) => country.getAttribute('href'))).toEqual(['/passeport/SN', '/passeport/NG', '/passeport/PE'])
    expect(countries[0]).toHaveTextContent('Sénégal')
    expect(countries[0]).toHaveTextContent('2 moments · dernier le 30 novembre 2026')
    expect(countries.map(flagOf)).toEqual(['SN', 'NG', 'PE'])
    expect(within(column()).getByRole('link', { name: 'Tous mes moments' })).toHaveAttribute('href', '/moments')
  })

  it('une seule lecture des moments pour la vue et la carte (ELS-116)', async () => {
    const fetchMock = openDesktop('/passeport', MEMBER_API())
    expect(await within(column()).findByRole('heading', { level: 2, name: 'Cette semaine, 2 villes' })).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(1)
  })

  it('la vue relit les moments partagés à son ouverture : un moment supprimé ailleurs ne reste pas compté (ELS-116)', async () => {
    const user = userEvent.setup()
    let moments = MOMENTS()
    const fetchMock = openDesktop('/lieux', { ...MEMBER_API(), 'GET /moments': () => ({ status: 200, body: { moments } }) })
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(1))
    // Lagos est supprimé ailleurs (un autre onglet) avant d'ouvrir la vue Passeport.
    moments = MOMENTS().filter((item) => item.placeName !== 'Lagos')
    await user.click(await screen.findByRole('link', { name: 'Tout le passeport' }))
    expect(await within(column()).findByRole('heading', { level: 2, name: 'Cette semaine, 1 ville' })).toBeInTheDocument()
    expect(within(column()).getByText('3 moments gardés')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(2)
  })

  it('le pied de la vue compte les pays traversés et les moments gardés', async () => {
    openDesktop('/passeport', MEMBER_API())
    expect(await within(column()).findByText('3 pays traversés')).toBeInTheDocument()
    expect(within(column()).getByText('4 moments gardés')).toBeInTheDocument()
  })

  it('au singulier : 1 ville, 1 pays traversé, 1 moment gardé', async () => {
    openDesktop('/passeport', {
      ...MEMBER_API(),
      'GET /moments': { status: 200, body: { moments: [moment(1, DAKAR, 1, '2026-11-30T10:00:00')] } },
      'GET /passport': { status: 200, body: { countries: PASSPORT.countries.slice(0, 1) } },
    })
    expect(await within(column()).findByRole('heading', { level: 2, name: 'Cette semaine, 1 ville' })).toBeInTheDocument()
    expect(within(column()).getByText('1 pays traversé')).toBeInTheDocument()
    expect(within(column()).getByText('1 moment gardé')).toBeInTheDocument()
  })

  it('une semaine sans moment : aucune ville, et l’invitation à en choisir une sur la carte', async () => {
    openDesktop('/passeport', {
      ...MEMBER_API(),
      'GET /moments': { status: 200, body: { moments: [moment(0, LIMA, 10, '2026-11-20T18:00:00')] } },
    })
    expect(await within(column()).findByRole('heading', { level: 2, name: 'Cette semaine, aucune ville' })).toBeInTheDocument()
    expect(within(column()).getByText('Aucun tampon ces 7 derniers jours. Choisis une ville sur la carte pour l’écouter.')).toBeInTheDocument()
  })

  it('un clic sur un tampon choisit la ville sur la carte et ouvre l’écoute, sans lancer le son', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    openDesktop('/passeport', MEMBER_API())

    await user.click(await within(column()).findByRole('button', { name: 'Dakar, 30 nov., 22 h 05 : choisir sur la carte' }))

    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    // La ville est choisie sur la carte (ELS-99 : plus de menu « Lieu »).
    expect(dakarPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(play).not.toHaveBeenCalled()
  })

  it('une ville absente de la carte donne un tampon qu’on ne peut pas choisir', async () => {
    openDesktop('/passeport', {
      ...MEMBER_API(),
      'GET /moments': { status: 200, body: { moments: [moment(0, LIMA, 1, '2026-11-30T18:00:00')] } },
    })
    // La liste des lieux chargée, Lima n'y est pas : le tampon le dit, sans
    // bouton mort.
    expect(await within(column()).findByText('Plus sur la carte')).toBeInTheDocument()
    const stamp = within(week()).getAllByRole('listitem')[0]
    expect(stamp).toHaveTextContent('Lima')
    expect(within(stamp).queryByRole('button')).not.toBeInTheDocument()
  })

  it('l’API ne répond pas : le message et « Réessayer », sans tampons inventés', async () => {
    const user = userEvent.setup()
    let fail = true
    openDesktop('/passeport', {
      ...MEMBER_API(),
      'GET /moments': () => (fail
        ? { status: 500, body: { error: { message: 'Erreur du serveur', details: [] } } }
        : { status: 200, body: { moments: MOMENTS() } }),
    })
    const retry = await within(column()).findByRole('button', { name: 'Réessayer' })
    expect(within(column()).queryByRole('region', { name: /^Cette semaine/ })).not.toBeInTheDocument()
    fail = false
    await user.click(retry)
    expect(await within(column()).findByRole('heading', { level: 2, name: 'Cette semaine, 2 villes' })).toBeInTheDocument()
  })
})

describe('Vue Passeport (ordinateur) : dans la colonne', () => {
  it('la vue a son rendu Atlas : la colonne ne pose ni page claire ni lien en double, la vue a son « Retour à l’écoute »', async () => {
    openDesktop('/passeport', MEMBER_API())
    await within(column()).findByRole('heading', { level: 2, name: 'Cette semaine, 2 villes' })
    expect(document.getElementById('contenu')).toHaveClass('passport-column__view--passport')
    const back = within(column()).getAllByRole('link', { name: 'Retour à l’écoute' })
    expect(back).toHaveLength(1)
    expect(back[0]).toHaveAttribute('href', '/lieux')
  })

  it('le détail d’un pays garde sa page claire et son lien « Passeport », dans la même vue', async () => {
    openDesktop('/passeport/SN', {
      ...MEMBER_API(),
      'GET /passport/SN': { status: 200, body: { country: { countryCode: 'SN', countryName: 'Sénégal' }, moments: [] } },
    })
    await within(column()).findByRole('heading', { level: 1, name: 'Sénégal' })
    expect(document.getElementById('contenu')).toHaveClass('passport-column__view--passport')
    expect(document.querySelector('#contenu > .passport-country')).not.toBeNull()
    expect(within(column()).getByRole('link', { name: 'Passeport' })).toHaveAttribute('href', '/passeport')
  })
})

describe('Vue Passeport (ordinateur) : visiteur sans compte', () => {
  it('sans moment en attente : aucune donnée privée demandée, et « Crée ton passeport pour les garder »', async () => {
    const fetchMock = openDesktop('/passeport', API)

    const create = await within(column()).findByRole('link', { name: 'Crée ton passeport pour les garder' })
    expect(create).toHaveAttribute('href', '/inscription')
    expect(within(column()).getByRole('heading', { level: 1, name: 'Passeport' })).toBeInTheDocument()
    expect(within(column()).getByText('Aucun tampon pour l’instant.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(0)
    expect(callsTo(fetchMock, 'GET', '/passport')).toHaveLength(0)
    // Pas de compteurs : ils ne disent rien sans compte.
    expect(within(column()).queryByText(/pays traversés?$/)).not.toBeInTheDocument()
  })

  it('le moment en attente de la séance est montré en tampon, et choisit sa ville sur la carte', async () => {
    const { play } = stubAudio()
    savePendingMoment({
      stationId: 31, stationName: 'Radio Dakar', placeId: 3, placeName: 'Dakar', countryCode: 'SN',
      localTime: '2026-11-30T22:05:00', themeSlug: null, seenTitle: null,
    })
    const user = userEvent.setup()
    openDesktop('/passeport', API)

    // La date et l'heure sur place au toucher, puis « En attente ».
    const stamp = await within(column()).findByRole('button', { name: 'Dakar, 30 nov., 22 h 05, En attente : choisir sur la carte' })
    // Même dessin que le tampon de Dakar une fois le compte créé.
    const { shape, color } = stampStyle('SN:Dakar')
    expect(stamp).toHaveClass(`stamp--${shape}`, `stamp--${color}`)
    expect(flagOf(stamp)).toBe('SN')
    expect(within(column()).getByRole('link', { name: 'Crée ton passeport pour les garder' })).toBeInTheDocument()

    await user.click(stamp)
    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    // La ville est choisie sur la carte (ELS-99 : plus de menu « Lieu »).
    expect(dakarPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(play).not.toHaveBeenCalled()
  })
})

describe('Vue Passeport (ordinateur) : clé du tampon du visiteur', () => {
  it('le dessin vient du moment en attente dès le premier affichage, sans attendre la liste des lieux', async () => {
    savePendingMoment({ stationId: 31, stationName: 'Radio Dakar', placeId: 3, placeName: 'Dakar', countryCode: 'SN', localTime: null, themeSlug: null, seenTitle: null })
    // La liste des lieux ne répond jamais : le tampon est là quand même.
    openDesktop('/passeport', { ...API, 'GET /places': () => new Promise(() => {}) })
    const week = await within(column()).findByRole('region', { name: 'Cette semaine, 1 ville' })
    const stamp = within(week).getAllByRole('listitem')[0].firstChild
    const { shape, line, color } = stampStyle('SN:Dakar')
    expect(stamp).toHaveClass(`stamp--${shape}`, `stamp--${line}`, `stamp--${color}`)
    // Heure inconnue : « En attente » seul.
    expect(stamp).toHaveTextContent('DakarEn attente')
  })

  it('un moment en attente sans lieu ni pays (page d’un thème) : la radio nommée, jamais « undefined »', async () => {
    savePendingMoment({ stationId: 31, stationName: 'Radio Dakar', placeId: null, placeName: null, themeSlug: 'jazz', seenTitle: null })
    openDesktop('/passeport', API)
    const week = await within(column()).findByRole('region', { name: 'Cette semaine, 1 ville' })
    const stamp = within(week).getAllByRole('listitem')[0]
    expect(stamp).toHaveTextContent('Radio Dakar')
    expect(stamp.innerHTML).not.toMatch(/undefined/)
    expect(stamp.firstChild).toHaveClass(...['stamp--' + stampStyle('station:31').shape])
  })
})

describe('Vue Passeport : le téléphone ne change pas', () => {
  it('sur téléphone, /passeport ouvre la même vue Passeport, dans le tiroir en plein écran (ELS-110)', async () => {
    stubMedia({ desktop: false })
    stubApi(MEMBER_API())
    renderApp('/passeport')
    const drawer = await screen.findByRole('region', { name: 'Passeport' })
    expect(drawer).toHaveClass('drawer--full')
    expect(await within(drawer).findByRole('region', { name: /^Cette semaine/ })).toBeInTheDocument()
  })
})
