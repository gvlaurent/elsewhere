// Tests de la version ordinateur où la page Lieux est l'écran unique
// (ELS-86, ADR-0021) : le bandeau de lecture porte tout le lecteur (titre,
// commandes, état, « Garder ce moment », problèmes du flux), aucun lien ne
// mène plus à /lecteur ni à /lieux/:id, et ces deux adresses ramènent à
// /lieux. Sur téléphone, rien ne change (voir aussi MiniPlayer.test.jsx et
// PlayerPage.test.jsx, inchangés).
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MEMBER, callsTo, flagOf, renderApp, stubApi, stubAudio, stubMedia, theAudio } from '../test-utils.jsx'

const LAGOS = {
  id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  latitude: 6.45, longitude: 3.39, stationCount: 2,
}
const LAGOS_PLACE = { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos' }
const COOL_FM = { id: 21, name: 'Cool FM', streamUrl: 'https://flux.example/cool', homepageUrl: null, title: 'Fela Kuti - Zombie' }
const BEAT_FM = { id: 22, name: 'Beat FM', streamUrl: 'https://flux.example/beat', homepageUrl: null, title: null }
const ZOMBIE = 'Fela Kuti - Zombie'

const HIGHLIFE = {
  theme: { slug: 'highlife', name: 'Highlife', stationCount: 1 },
  stations: [
    {
      id: 9, name: 'Joy FM', streamUrl: 'https://joy.example/live', homepageUrl: null,
      placeName: 'Accra', countryCode: 'GH', countryName: 'Ghana', timezone: 'Africa/Accra', title: null,
    },
  ],
  neighbor: null,
}

// Réponse de la route du titre en cours. Reçoit la station et le titre
// (null : aucun titre lisible) ; le titre a été relevé il y a 2 minutes.
function nowPlaying(stationId, title) {
  return {
    status: 200,
    body: { stationId, title, readAt: title ? new Date(Date.now() - 2 * 60_000).toISOString() : null },
  }
}

const API = {
  'GET /themes': { status: 200, body: { themes: [{ slug: 'jazz', name: 'Jazz', stationCount: 1 }] } },
  'GET /places': { status: 200, body: { places: [LAGOS] } },
  'GET /places/2/stations': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM, BEAT_FM] } },
  'GET /places/random': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM, BEAT_FM], stationId: 22 } },
  'GET /stations/21/now-playing': nowPlaying(21, ZOMBIE),
  'GET /stations/22/now-playing': nowPlaying(22, null),
}

// Ouvre une adresse en version ordinateur. Reçoit l'adresse et les
// réponses de l'API à changer ; renvoie le faux fetch.
function openDesktop(path, overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi({ ...API, ...overrides })
  renderApp(path)
  return fetchMock
}

const placeMenu = () => screen.getByRole('combobox', { name: 'Lieu' })
const bar = () => screen.getByRole('region', { name: 'Bandeau de lecture' })

// Choisit Lagos et lance Cool FM avec « Écouter », puis le son arrive.
async function listenToCoolFm(user) {
  await user.selectOptions(await screen.findByRole('combobox', { name: 'Lieu' }), 'Nigeria — Lagos')
  await within(screen.getByRole('combobox', { name: 'Radio' })).findByRole('option', { name: /Cool FM/ })
  await user.click(screen.getByRole('button', { name: 'Écouter' }))
  fireEvent(theAudio(), new Event('playing'))
}

// Les liens de la page qui mènent à l'écran Lecteur ou au tableau d'un lieu.
function linksToPlayerOrBoard() {
  return [...document.querySelectorAll('a[href]')].filter((link) =>
    /^\/(lecteur$|lieux\/)/.test(link.getAttribute('href')),
  )
}

afterEach(() => {
  vi.useRealTimers()
  sessionStorage.clear()
})

describe('Bandeau de lecture sur ordinateur : tout le lecteur', () => {
  it('drapeau, nom, lieu et heure locale, titre récent et son âge, commandes et état annoncé', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-28T21:58:00Z') })
    stubAudio()
    const user = userEvent.setup()
    // Le titre relevé à 21 h 56 (UTC), deux minutes avant l'heure simulée.
    openDesktop('/lieux', {
      'GET /stations/21/now-playing': {
        status: 200, body: { stationId: 21, title: ZOMBIE, readAt: '2026-11-28T21:56:00.000Z' },
      },
    })

    await listenToCoolFm(user)

    expect(flagOf(bar())).toBe('NG')
    expect(within(bar()).getByText('Cool FM')).toBeInTheDocument()
    expect(within(bar()).getByText('Lagos, Nigeria · 22 h 58 heure locale')).toBeInTheDocument()
    expect(await within(bar()).findByText(ZOMBIE)).toBeInTheDocument()
    expect(within(bar()).getByText('Titre relevé il y a 2 minutes')).toBeInTheDocument()
    expect(within(bar()).getByRole('button', { name: 'Mettre en pause Cool FM' })).toBeInTheDocument()
    // L'état, écrit et annoncé : un seul role="status" le porte.
    const states = within(bar()).getAllByRole('status').filter((zone) => zone.textContent === 'En direct')
    expect(states).toHaveLength(1)
    // Pas de lien vers l'écran Lecteur : le bandeau est le lecteur.
    expect(within(bar()).queryAllByRole('link')).toHaveLength(0)
  })

  it('pause et reprise ; « Radio suivante » reste dans le lieu ; sans titre lisible, « Titre indisponible »', async () => {
    const { play, pause } = stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux')
    await listenToCoolFm(user)

    await user.click(within(bar()).getByRole('button', { name: 'Mettre en pause Cool FM' }))
    expect(pause).toHaveBeenCalled()
    expect(within(bar()).getByText('En pause')).toBeInTheDocument()
    await user.click(within(bar()).getByRole('button', { name: 'Écouter Cool FM' }))
    expect(play).toHaveBeenCalledTimes(2)

    await user.click(within(bar()).getByRole('button', { name: 'Radio suivante' }))
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/beat')
    fireEvent(theAudio(), new Event('playing'))
    expect(await within(bar()).findByText('Beat FM')).toBeInTheDocument()
    // Jamais l'ancien titre, jamais un faux : « Titre indisponible ».
    expect(await within(bar()).findByText('Titre indisponible')).toBeInTheDocument()
    expect(within(bar()).queryByText(ZOMBIE)).not.toBeInTheDocument()
  })

  it('flux en panne : la cause, « Réessayer » et la radio suivante, dans le bandeau', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux')
    await listenToCoolFm(user)

    // L'élément audio signale qu'il ne sait pas lire ce flux (MediaError 4).
    Object.defineProperty(theAudio(), 'error', { value: { code: 4 }, configurable: true })
    fireEvent(theAudio(), new Event('error'))

    const alert = await within(bar()).findByRole('alert')
    expect(within(alert).getByText('Cette radio ne répond pas')).toBeInTheDocument()
    // Pas de « Fermer » sur un problème du flux (ADR-0021) : la bulle s'en
    // va d'elle-même quand le son revient.
    expect(within(alert).queryByRole('button', { name: 'Fermer' })).not.toBeInTheDocument()
    expect(within(bar()).getByText('Radio en panne')).toBeInTheDocument()
    await user.click(within(alert).getByRole('button', { name: 'Réessayer' }))
    expect(play).toHaveBeenCalledTimes(2)
    expect(within(bar()).queryByRole('alert')).not.toBeInTheDocument()

    fireEvent(theAudio(), new Event('error'))
    await user.click(await within(bar()).findByRole('button', { name: 'Radio suivante de Lagos' }))
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/beat')
  })

  it('son bloqué par le navigateur : le message et « Relancer le son », dans le bandeau', async () => {
    const blocked = Object.assign(new Error('play() refusé'), { name: 'NotAllowedError' })
    const { play } = stubAudio({ playError: blocked })
    const user = userEvent.setup()
    openDesktop('/lieux')
    await listenToCoolFm(user)

    const alert = await within(bar()).findByRole('alert')
    expect(within(alert).getByText('Votre navigateur a bloqué le son')).toBeInTheDocument()
    expect(within(alert).queryByRole('button', { name: 'Fermer' })).not.toBeInTheDocument()
    play.mockImplementation(() => Promise.resolve())
    await user.click(within(alert).getByRole('button', { name: 'Relancer le son' }))

    expect(play).toHaveBeenCalledTimes(2)
    expect(within(bar()).queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('Bandeau de lecture sur ordinateur : « Garder ce moment »', () => {
  it('membre connecté : envoie la radio et le titre vu, puis confirme, sans quitter la page Lieux', async () => {
    stubAudio()
    const fetchMock = openDesktop('/lieux', {
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': { status: 201, body: { moment: { id: 1, stationId: 21, trackTitle: ZOMBIE } } },
    })
    const user = userEvent.setup()
    await listenToCoolFm(user)
    await within(bar()).findByText(ZOMBIE)

    await user.click(within(bar()).getByRole('button', { name: 'Garder ce moment' }))

    expect(await within(bar()).findByText('Moment gardé : Cool FM, Lagos.')).toHaveAttribute('role', 'status')
    expect(JSON.parse(callsTo(fetchMock, 'POST', '/moments')[0][1].body)).toEqual({
      stationId: 21, themeSlug: null, seenTitle: ZOMBIE,
    })
    expect(screen.getByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
  })

  it('visiteur : le moment attend, et le bandeau invite à créer un compte ou à se connecter', async () => {
    stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux')
    await listenToCoolFm(user)

    await user.click(within(bar()).getByRole('button', { name: 'Garder ce moment' }))

    const proposal = within(bar()).getByRole('region', { name: 'Créez un compte pour garder ce moment' })
    expect(within(proposal).getByRole('link', { name: 'Créer un compte' })).toHaveAttribute('href', '/inscription')
    expect(within(proposal).getByRole('link', { name: 'J’ai déjà un compte' })).toHaveAttribute('href', '/connexion')
    expect(JSON.parse(sessionStorage.getItem('elsewhere.pendingMoment'))).toMatchObject({ stationId: 21 })

    // La bulle couvre une partie de la page : « Fermer » la retire, rend le
    // focus à « Garder ce moment », et le moment attend toujours.
    await user.click(within(proposal).getByRole('button', { name: 'Fermer' }))
    expect(within(bar()).queryByRole('region', { name: 'Créez un compte pour garder ce moment' })).not.toBeInTheDocument()
    expect(within(bar()).getByRole('button', { name: 'Garder ce moment' })).toHaveFocus()
    expect(JSON.parse(sessionStorage.getItem('elsewhere.pendingMoment'))).toMatchObject({ stationId: 21 })
  })

  it('erreur d’enregistrement : la bulle d’erreur, « Réessayer », puis « Fermer » qui rend le focus', async () => {
    stubAudio()
    const fetchMock = openDesktop('/lieux', {
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': { status: 503, body: { error: { message: 'Service indisponible', details: [] } } },
    })
    const user = userEvent.setup()
    await listenToCoolFm(user)

    await user.click(within(bar()).getByRole('button', { name: 'Garder ce moment' }))
    const alert = await within(bar()).findByText(/Le moment n’a pas pu être gardé : Service indisponible/)
    const bubble = alert.closest('[role="alert"]')
    expect(within(bubble).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()

    await user.click(within(bubble).getByRole('button', { name: 'Fermer' }))
    expect(within(bar()).queryByText(/Le moment n’a pas pu être gardé/)).not.toBeInTheDocument()
    expect(within(bar()).getByRole('button', { name: 'Garder ce moment' })).toHaveFocus()
    // Fermer n'envoie rien de plus.
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)
  })

  it('visiteur → connexion → retour sur la page Lieux, le moment est gardé sans ressaisie', async () => {
    stubAudio()
    const fetchMock = openDesktop('/lieux', {
      'POST /auth/login': { status: 200, body: { user: MEMBER } },
      'POST /moments': { status: 201, body: { moment: { id: 1, stationId: 21, trackTitle: null } } },
    })
    const user = userEvent.setup()
    await listenToCoolFm(user)
    await user.click(within(bar()).getByRole('button', { name: 'Garder ce moment' }))
    await user.click(within(bar()).getByRole('link', { name: 'J’ai déjà un compte' }))

    await user.type(await screen.findByLabelText('E-mail'), 'julien@exemple.fr')
    await user.type(screen.getByLabelText('Mot de passe'), 'un mot de passe solide')
    await user.click(screen.getByRole('button', { name: 'Se connecter' }))

    // La connexion mène au lecteur, qui ramène à la page Lieux.
    expect(await screen.findByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
    expect(await within(bar()).findByText('Moment gardé : Cool FM, Lagos.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)
  })

  it('après un rechargement, sans radio en cours : le moment en attente est envoyé et confirmé', async () => {
    sessionStorage.setItem(
      'elsewhere.pendingMoment',
      JSON.stringify({ stationId: 9, stationName: 'Joy FM', placeName: 'Accra', themeSlug: 'highlife', seenTitle: null }),
    )
    const fetchMock = openDesktop('/lieux', {
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': { status: 201, body: { moment: { id: 1, stationId: 9, trackTitle: null } } },
    })

    expect(await within(await screen.findByRole('region', { name: 'Bandeau de lecture' })).findByText(
      'Moment gardé : Joy FM, Accra.',
    )).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)
  })
})

describe('Ordinateur : plus de page Lecteur ni de page de lieu', () => {
  it('aucun lien vers /lecteur ni /lieux/:id, ni sur la page Lieux, ni sur un thème', async () => {
    stubAudio()
    const user = userEvent.setup()
    const jazz = { ...HIGHLIFE, theme: { slug: 'jazz', name: 'Jazz', stationCount: 1 } }
    openDesktop('/lieux', { 'GET /themes/jazz/stations': { status: 200, body: jazz } })
    await listenToCoolFm(user)
    expect(linksToPlayerOrBoard()).toEqual([])
    expect(screen.queryByRole('link', { name: /Voir tout le direct/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Thèmes' }))
    await user.click(await screen.findByRole('link', { name: /Jazz/ }))
    await screen.findByRole('button', { name: 'Écouter Joy FM' })
    expect(linksToPlayerOrBoard()).toEqual([])
  })

  it('écouter depuis la page d’un thème lance la radio dans le bandeau, sans quitter l’écran', async () => {
    stubAudio()
    const user = userEvent.setup()
    openDesktop('/themes/highlife', { 'GET /themes/highlife/stations': { status: 200, body: HIGHLIFE } })

    await user.click(await screen.findByRole('button', { name: 'Écouter Joy FM' }))

    expect(within(bar()).getByText('Joy FM')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Highlife' })).toBeInTheDocument()
  })

  it('/lecteur ramène à la page Lieux, sans page blanche', async () => {
    openDesktop('/lecteur')

    expect(await screen.findByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Lecteur' })).not.toBeInTheDocument()
  })

  it('/lieux/:id ramène à la page Lieux avec ce lieu choisi ; un lieu inconnu, sans lieu choisi', async () => {
    openDesktop('/lieux/2')
    await screen.findByRole('heading', { level: 2, name: 'Lieux en direct' })
    await vi.waitFor(() => expect(placeMenu()).toHaveDisplayValue('Nigeria — Lagos'))
    expect(await within(screen.getByRole('combobox', { name: 'Radio' })).findByRole('option', { name: 'Beat FM' })).toBeInTheDocument()
  })

  it('/lieux/:id d’un lieu absent de la liste, ou mal formé : la page Lieux, sans lieu choisi', async () => {
    for (const path of ['/lieux/99', '/lieux/abc']) {
      openDesktop(path)
      await screen.findByRole('button', { name: /^Choisir Lagos/ })
      expect(placeMenu()).toHaveDisplayValue('Choisir un lieu')
      expect(screen.getByRole('combobox', { name: 'Radio' })).toBeDisabled()
      cleanup()
    }
  })

  it('une fenêtre qui passe de téléphone à ordinateur sur /lecteur ou /lieux/:id suit le même renvoi', async () => {
    const setMedia = stubMedia({ desktop: false })
    stubApi(API)
    renderApp('/lieux/2')
    expect(await screen.findByRole('heading', { level: 1, name: 'Lagos' })).toBeInTheDocument()

    act(() => setMedia({ desktop: true }))

    expect(await screen.findByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
    await vi.waitFor(() => expect(placeMenu()).toHaveDisplayValue('Nigeria — Lagos'))
  })

  it('sur téléphone, /lecteur et /lieux/:id gardent leur écran', async () => {
    stubMedia({ desktop: false })
    stubApi(API)
    renderApp('/lecteur')
    expect(await screen.findByRole('heading', { name: 'Lecteur' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Bandeau de lecture' })).not.toBeInTheDocument()
  })
})
