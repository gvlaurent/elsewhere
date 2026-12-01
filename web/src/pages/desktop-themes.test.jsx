// Tests d'ELS-87 (complément d'ELS-86, ADR-0021) : sur ordinateur, plus
// de page Thèmes. L'onglet disparaît du menu de gauche, /themes et
// /themes/:slug ramènent à /lieux (avec le thème choisi dans le filtre :
// depuis ELS-99, les puces de thèmes au-dessus de la carte), et un moment
// gardé avec un thème choisi enregistre ce thème. Sur téléphone, rien ne
// change (ThemesPage.test.jsx et ThemePage.test.jsx restent tels quels).
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MEMBER, callsTo, renderApp, stubApi, stubAudio, stubMedia, theAudio } from '../test-utils.jsx'

const LAGOS = {
  id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  latitude: 6.45, longitude: 3.39, stationCount: 2,
}
const LAGOS_PLACE = { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos' }
const COOL_FM = { id: 21, name: 'Cool FM', streamUrl: 'https://flux.example/cool', homepageUrl: null, title: null }
const BEAT_FM = { id: 22, name: 'Beat FM', streamUrl: 'https://flux.example/beat', homepageUrl: null, title: null }

const API = {
  'GET /themes': {
    status: 200,
    body: { themes: [{ slug: 'jazz', name: 'Jazz', stationCount: 1 }, { slug: 'rock', name: 'Rock', stationCount: 1 }] },
  },
  'GET /places': { status: 200, body: { places: [LAGOS] } },
  'GET /places?theme=jazz': { status: 200, body: { places: [{ ...LAGOS, stationCount: 1 }] } },
  'GET /places?theme=rock': { status: 200, body: { places: [{ ...LAGOS, stationCount: 1 }] } },
  'GET /places/2/stations': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM, BEAT_FM] } },
  'GET /places/2/stations?theme=jazz': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM] } },
  'GET /places/2/stations?theme=rock': { status: 200, body: { place: LAGOS_PLACE, stations: [BEAT_FM] } },
  'GET /places/random': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM, BEAT_FM], stationId: 21 } },
  'GET /places/random?theme=jazz': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM], stationId: 21 } },
  'GET /places/random?theme=rock': { status: 200, body: { place: LAGOS_PLACE, stations: [BEAT_FM], stationId: 22 } },
  'GET /stations/21/now-playing': { status: 200, body: { stationId: 21, title: null, readAt: null } },
  'GET /stations/22/now-playing': { status: 200, body: { stationId: 22, title: null, readAt: null } },
}

// Les puces de thèmes au-dessus de la carte (ELS-99), et la puce active.
const themeChips = () => screen.getByRole('group', { name: 'Thèmes' })
const themeChip = (name) => within(themeChips()).getByRole('button', { name })
const activeTheme = () => within(themeChips()).getByRole('button', { pressed: true }).textContent
// Le champ de recherche, présent dès que la carte est là.
const findSearch = () => screen.findByRole('combobox', { name: 'Chercher une ville ou une radio' })
// La vue Écoute de la colonne passeport (ELS-97).
const bar = () => screen.getByRole('region', { name: 'En écoute' })
const navLinks = () =>
  within(screen.getByRole('navigation', { name: 'Navigation principale' }))
    .getAllByRole('link')
    .map((link) => link.textContent)

// Ouvre une adresse en version ordinateur, avec les réponses à changer.
// Renvoie le faux fetch.
function openDesktop(path, overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi({ ...API, ...overrides })
  renderApp(path)
  return fetchMock
}

// Le corps JSON du premier POST /api/moments.
function sentMoment(fetchMock) {
  return JSON.parse(callsTo(fetchMock, 'POST', '/moments')[0][1].body)
}

// Choisit un thème (ou « Tout ») avec sa puce, une fois la liste des
// thèmes lue. Reçoit l'utilisateur simulé et le nom de la puce.
async function chooseTheme(user, name) {
  await within(await screen.findByRole('group', { name: 'Thèmes' })).findByRole('button', { name: 'Jazz' })
  await user.click(themeChip(name))
}

// Lance la première radio de Lagos par un clic sur sa ville : le survol lit
// ses radios d'avance (dans le thème choisi), puis le clic joue. Reçoit
// l'utilisateur simulé, le faux fetch et le chemin du tableau attendu.
async function listenInLagos(user, fetchMock, boardPath = '/places/2/stations') {
  const lagos = await screen.findByRole('button', { name: /^Lagos, Nigeria/ })
  await user.hover(lagos)
  await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', boardPath)).toHaveLength(1))
  await act(async () => {})
  fireEvent.click(lagos)
  fireEvent(theAudio(), new Event('playing'))
}

afterEach(() => {
  sessionStorage.clear()
})

describe('Ordinateur : plus de page Thèmes (ELS-87)', () => {
  it('plus d’onglet Thèmes sur ordinateur (plus d’onglets du tout, ELS-97), mais le téléphone le garde', async () => {
    openDesktop('/lieux')
    await findSearch()
    expect(screen.queryByRole('navigation', { name: 'Navigation principale' })).not.toBeInTheDocument()
    cleanup()

    stubMedia({ desktop: false })
    stubApi(API)
    renderApp('/lieux')
    await screen.findByRole('list', { name: 'Lieux en direct' })
    expect(navLinks()).toEqual(['Lieux', 'Thèmes', 'Passeport', 'Compte'])
  })

  it('/themes ramène à la page Lieux, filtre sur « Tout »', async () => {
    openDesktop('/themes')

    expect(await findSearch()).toBeInTheDocument()
    await within(themeChips()).findByRole('button', { name: 'Jazz' })
    expect(activeTheme()).toBe('Tout')
    expect(document.querySelectorAll('a[href^="/themes"]')).toHaveLength(0)
  })

  it('/themes/jazz ramène à la page Lieux avec Jazz choisi dans le filtre', async () => {
    const fetchMock = openDesktop('/themes/jazz')

    await findSearch()
    await vi.waitFor(() => expect(activeTheme()).toBe('Jazz'))
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/places?theme=jazz')).toHaveLength(1))
    // La page du thème n'est jamais lue.
    expect(callsTo(fetchMock, 'GET', '/themes/jazz/stations')).toHaveLength(0)
  })

  it('/themes/:slug d’un thème inconnu, mal formé ou trop long : « Tout », sans page blanche', async () => {
    // 65 caractères : un de plus que la limite de themeSlugSchema (API).
    for (const path of ['/themes/polka', '/themes/..%2Fauth', `/themes/${'a'.repeat(65)}`]) {
      const fetchMock = openDesktop(path)
      await findSearch()
      await within(themeChips()).findByRole('button', { name: 'Jazz' })
      expect(activeTheme()).toBe('Tout')
      expect(fetchMock.mock.calls.map(([url]) => url).filter((url) => url.includes('theme='))).toEqual([])
      cleanup()
    }
  })

  it('une fenêtre qui passe de téléphone à ordinateur sur /themes/jazz suit le même renvoi', async () => {
    const setMedia = stubMedia({ desktop: false })
    stubApi({
      ...API,
      'GET /themes/jazz/stations': {
        status: 200,
        body: { theme: { slug: 'jazz', name: 'Jazz', stationCount: 0 }, stations: [], neighbor: null },
      },
    })
    renderApp('/themes/jazz')
    expect(await screen.findByRole('heading', { level: 1, name: 'Jazz' })).toBeInTheDocument()

    act(() => setMedia({ desktop: true }))

    expect(await findSearch()).toBeInTheDocument()
    await vi.waitFor(() => expect(activeTheme()).toBe('Jazz'))
  })
})

describe('Ordinateur : le moment gardé enregistre le thème du filtre (ELS-87)', () => {
  const MEMBER_ROUTES = {
    'GET /auth/me': { status: 200, body: { user: MEMBER } },
    'POST /moments': { status: 201, body: { moment: { id: 1, stationId: 21, trackTitle: null } } },
  }

  it('avec Jazz choisi : le moment part avec themeSlug « jazz »', async () => {
    stubAudio()
    const user = userEvent.setup()
    const fetchMock = openDesktop('/lieux', MEMBER_ROUTES)
    await chooseTheme(user, 'Jazz')
    await listenInLagos(user, fetchMock, '/places/2/stations?theme=jazz')

    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    await within(bar()).findByText('Moment tamponné : Cool FM, Lagos.')
    expect(sentMoment(fetchMock)).toEqual({ stationId: 21, themeSlug: 'jazz', seenTitle: null })
  })

  it('sans thème choisi : themeSlug reste vide, comme avant', async () => {
    stubAudio()
    const user = userEvent.setup()
    const fetchMock = openDesktop('/lieux', MEMBER_ROUTES)
    await listenInLagos(user, fetchMock)

    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    await within(bar()).findByText('Moment tamponné : Cool FM, Lagos.')
    expect(sentMoment(fetchMock)).toEqual({ stationId: 21, themeSlug: null, seenTitle: null })
  })

  it('le thème retenu est celui du lancement de la radio, même si le filtre change ensuite', async () => {
    stubAudio()
    const user = userEvent.setup()
    const fetchMock = openDesktop('/lieux', MEMBER_ROUTES)
    await chooseTheme(user, 'Jazz')
    await listenInLagos(user, fetchMock, '/places/2/stations?theme=jazz')

    // Le filtre change après le lancement : la radio qui joue vient de Jazz.
    await user.click(themeChip('Rock'))
    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    await within(bar()).findByText('Moment tamponné : Cool FM, Lagos.')
    expect(sentMoment(fetchMock).themeSlug).toBe('jazz')
  })

  it('une radio choisie dans la recherche avec un thème : le moment garde aussi ce thème (ELS-99)', async () => {
    stubAudio()
    const user = userEvent.setup()
    const fetchMock = openDesktop('/lieux', MEMBER_ROUTES)
    await chooseTheme(user, 'Jazz')
    // Le nom de la ville fait lire ses radios du thème d'avance.
    await user.type(await findSearch(), 'lagos')
    const cool = await screen.findByRole('option', { name: 'Cool FM — Lagos, Nigeria' })

    fireEvent.click(cool)
    fireEvent(theAudio(), new Event('playing'))
    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    await within(bar()).findByText('Moment tamponné : Cool FM, Lagos.')
    expect(sentMoment(fetchMock).themeSlug).toBe('jazz')
    expect(callsTo(fetchMock, 'GET', '/places/2/stations?theme=jazz')).toHaveLength(1)
  })
})
