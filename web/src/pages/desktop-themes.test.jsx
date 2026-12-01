// Tests d'ELS-87 (complément d'ELS-86, ADR-0021) : sur ordinateur, plus
// de page Thèmes. L'onglet disparaît du menu de gauche, /themes et
// /themes/:slug ramènent à /lieux (avec le thème choisi dans le filtre),
// et un moment gardé avec un thème choisi enregistre ce thème. Sur
// téléphone, rien ne change (ThemesPage.test.jsx et ThemePage.test.jsx
// restent tels quels).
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

const themeMenu = () => screen.getByRole('combobox', { name: 'Thème' })
const placeMenu = () => screen.getByRole('combobox', { name: 'Lieu' })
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

// Choisit un thème (ou « Tous les thèmes ») dans le filtre, une fois la
// liste des thèmes lue. Reçoit l'utilisateur simulé et le libellé.
async function chooseTheme(user, label) {
  await within(await screen.findByRole('combobox', { name: 'Thème' })).findByRole('option', { name: 'Jazz' })
  await user.selectOptions(themeMenu(), label)
}

// Choisit Lagos puis lance la première radio du menu avec « Écouter ».
async function listenInLagos(user) {
  await vi.waitFor(() => expect(within(placeMenu()).getByRole('option', { name: 'Nigeria — Lagos' })).toBeInTheDocument())
  await user.selectOptions(placeMenu(), 'Nigeria — Lagos')
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Écouter' })).toBeEnabled())
  await user.click(screen.getByRole('button', { name: 'Écouter' }))
  fireEvent(theAudio(), new Event('playing'))
}

afterEach(() => {
  sessionStorage.clear()
})

describe('Ordinateur : plus de page Thèmes (ELS-87)', () => {
  it('plus d’onglet Thèmes sur ordinateur (plus d’onglets du tout, ELS-97), mais le téléphone le garde', async () => {
    openDesktop('/lieux')
    await screen.findByRole('heading', { level: 2, name: 'Lieux en direct' })
    expect(screen.queryByRole('navigation', { name: 'Navigation principale' })).not.toBeInTheDocument()
    cleanup()

    stubMedia({ desktop: false })
    stubApi(API)
    renderApp('/lieux')
    await screen.findByRole('list', { name: 'Lieux en direct' })
    expect(navLinks()).toEqual(['Lieux', 'Thèmes', 'Passeport', 'Compte'])
  })

  it('/themes ramène à la page Lieux, filtre sur « Tous les thèmes »', async () => {
    openDesktop('/themes')

    expect(await screen.findByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
    await within(themeMenu()).findByRole('option', { name: 'Jazz' })
    expect(themeMenu()).toHaveDisplayValue('Tous les thèmes')
    expect(document.querySelectorAll('a[href^="/themes"]')).toHaveLength(0)
  })

  it('/themes/jazz ramène à la page Lieux avec Jazz choisi dans le filtre', async () => {
    const fetchMock = openDesktop('/themes/jazz')

    await screen.findByRole('heading', { level: 2, name: 'Lieux en direct' })
    await vi.waitFor(() => expect(themeMenu()).toHaveDisplayValue('Jazz'))
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/places?theme=jazz')).toHaveLength(1))
    // La page du thème n'est jamais lue.
    expect(callsTo(fetchMock, 'GET', '/themes/jazz/stations')).toHaveLength(0)
  })

  it('/themes/:slug d’un thème inconnu, mal formé ou trop long : « Tous les thèmes », sans page blanche', async () => {
    // 65 caractères : un de plus que la limite de themeSlugSchema (API).
    for (const path of ['/themes/polka', '/themes/..%2Fauth', `/themes/${'a'.repeat(65)}`]) {
      const fetchMock = openDesktop(path)
      await screen.findByRole('heading', { level: 2, name: 'Lieux en direct' })
      await within(themeMenu()).findByRole('option', { name: 'Jazz' })
      expect(themeMenu()).toHaveDisplayValue('Tous les thèmes')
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

    expect(await screen.findByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
    await vi.waitFor(() => expect(themeMenu()).toHaveDisplayValue('Jazz'))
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
    await listenInLagos(user)

    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    await within(bar()).findByText('Moment tamponné : Cool FM, Lagos.')
    expect(sentMoment(fetchMock)).toEqual({ stationId: 21, themeSlug: 'jazz', seenTitle: null })
  })

  it('sans thème choisi : themeSlug reste vide, comme avant', async () => {
    stubAudio()
    const user = userEvent.setup()
    const fetchMock = openDesktop('/lieux', MEMBER_ROUTES)
    await listenInLagos(user)

    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    await within(bar()).findByText('Moment tamponné : Cool FM, Lagos.')
    expect(sentMoment(fetchMock)).toEqual({ stationId: 21, themeSlug: null, seenTitle: null })
  })

  it('le thème retenu est celui du lancement de la radio, même si le filtre change ensuite', async () => {
    stubAudio()
    const user = userEvent.setup()
    const fetchMock = openDesktop('/lieux', MEMBER_ROUTES)
    await chooseTheme(user, 'Jazz')
    await listenInLagos(user)

    // Le filtre change après le lancement : la radio qui joue vient de Jazz.
    await user.selectOptions(themeMenu(), 'Rock')
    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    await within(bar()).findByText('Moment tamponné : Cool FM, Lagos.')
    expect(sentMoment(fetchMock).themeSlug).toBe('jazz')
  })

  it('« Surprends-moi » avec un thème : le moment garde aussi ce thème', async () => {
    stubAudio()
    const user = userEvent.setup()
    const fetchMock = openDesktop('/lieux', MEMBER_ROUTES)
    await chooseTheme(user, 'Jazz')
    const surprise = screen.getByRole('button', { name: 'Surprends-moi' })
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/places/random?theme=jazz')).toHaveLength(1))
    await vi.waitFor(() => expect(surprise).not.toHaveAttribute('aria-disabled'))

    fireEvent.click(surprise)
    fireEvent(theAudio(), new Event('playing'))
    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    await within(bar()).findByText('Moment tamponné : Cool FM, Lagos.')
    expect(sentMoment(fetchMock).themeSlug).toBe('jazz')
  })
})
