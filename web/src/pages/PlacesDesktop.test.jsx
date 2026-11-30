// Tests de la page des lieux sur ordinateur (ELS-80, ADR-0017 ; carte
// dense et tirage par l'API, ELS-70, ADR-0019) : la carte du monde avec un
// point par case qui a des lieux, et la barre « Lieux en direct » sous
// elle (menus « Thème », « Lieu » et « Radio », « Écouter » et
// « Surprends-moi » ; plus de lien vers le tableau du direct depuis
// ELS-86, ADR-0021). Changer d'option ne lance jamais le son : seuls
// « Écouter » et « Surprends-moi » le lancent, au clic.
// Sur téléphone, la page ne change pas (voir aussi PlacesPage.test.jsx).
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MiniPlayer } from '../components/MiniPlayer.jsx'
import { PlayerProvider } from '../player/PlayerProvider.jsx'
import { callsTo, renderApp, stubApi, stubAudio, stubMedia, theAudio } from '../test-utils.jsx'
import { PlacesDesktop } from './PlacesDesktop.jsx'

const DAKAR = {
  id: 1, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar',
  latitude: 14.69, longitude: -17.44, stationCount: 1,
}
const LAGOS = {
  id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  latitude: 6.45, longitude: 3.39, stationCount: 2,
}
// Un lieu sans position : il est dans le menu, mais n'a pas de point sur la carte.
const MEXICO = {
  id: 3, name: 'Mexico', countryCode: 'MX', countryName: 'Mexique', timezone: 'America/Mexico_City',
  latitude: null, longitude: null, stationCount: 1,
}

// Le lieu tel que le renvoie le tableau du direct (sans position ni compte).
function boardPlace({ id, name, countryCode, countryName, timezone }) {
  return { id, name, countryCode, countryName, timezone }
}

const COOL_FM = { id: 21, name: 'Cool FM', streamUrl: 'https://flux.example/cool', homepageUrl: null, title: 'Fela Kuti - Zombie' }
const BEAT_FM = { id: 22, name: 'Beat FM', streamUrl: 'https://flux.example/beat', homepageUrl: null, title: null }
const SABAR_FM = { id: 11, name: 'Sabar FM', streamUrl: 'https://flux.example/sabar', homepageUrl: null, title: null }

const SERVER_ERROR = { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } }

// Le tirage de « Surprends-moi » renvoyé par l'API (GET /api/places/random) :
// le tableau du direct de Lagos et Beat FM, la radio tirée.
const LAGOS_DRAW = { place: boardPlace(LAGOS), stations: [COOL_FM, BEAT_FM], stationId: 22 }
const DAKAR_DRAW = { place: boardPlace(DAKAR), stations: [SABAR_FM], stationId: 11 }

// Les thèmes (ELS-86) : Lagos a une radio Jazz (Cool FM), Dakar aucune.
const THEMES = [
  { slug: 'jazz', name: 'Jazz', stationCount: 1 },
  { slug: 'fado', name: 'Fado', stationCount: 0 },
]
const LAGOS_JAZZ_DRAW = { place: boardPlace(LAGOS), stations: [COOL_FM], stationId: 21 }

const API = {
  'GET /themes': { status: 200, body: { themes: THEMES } },
  'GET /places?theme=jazz': { status: 200, body: { places: [{ ...LAGOS, stationCount: 1 }] } },
  'GET /places/2/stations?theme=jazz': { status: 200, body: { place: boardPlace(LAGOS), stations: [COOL_FM] } },
  'GET /places/random?theme=jazz': { status: 200, body: LAGOS_JAZZ_DRAW },
  'GET /places?theme=fado': { status: 200, body: { places: [] } },
  'GET /places/random?theme=fado': { status: 404, body: { error: { message: 'Aucune radio en direct pour l’instant', details: [] } } },
  'GET /places': { status: 200, body: { places: [DAKAR, LAGOS, MEXICO] } },
  'GET /places/1/stations': { status: 200, body: { place: boardPlace(DAKAR), stations: [SABAR_FM] } },
  'GET /places/2/stations': { status: 200, body: { place: boardPlace(LAGOS), stations: [COOL_FM, BEAT_FM] } },
  'GET /places/3/stations': { status: 200, body: { place: boardPlace(MEXICO), stations: [] } },
  'GET /places/random': { status: 200, body: LAGOS_DRAW },
}

// Ouvre la page des lieux en version ordinateur (64rem de large, souris).
// Reçoit les réponses de l'API à changer ; renvoie le faux fetch.
async function openDesktopPlaces(overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi({ ...API, ...overrides })
  renderApp('/lieux')
  await screen.findByRole('button', { name: /^Choisir Lagos, Nigeria/ })
  return fetchMock
}

const themeMenu = () => screen.getByRole('combobox', { name: 'Thème' })
const placeMenu = () => screen.getByRole('combobox', { name: 'Lieu' })
const radioMenu = () => screen.getByRole('combobox', { name: 'Radio' })
// Les animations de point affichées sur la carte (ondes autour du point
// choisi ou survolé, décoratives, sans rôle). Depuis ELS-83, plus de mât :
// aucune image dans le bouton d'un point (la bulle, elle, montre les
// drapeaux, ELS-85).
const signals = () => document.querySelectorAll('.map-dot__signal')
const dotImages = () => document.querySelectorAll('.map-dot__button img')

afterEach(() => {
  vi.useRealTimers()
})

describe('Page des lieux sur ordinateur : la carte et ses points', () => {
  it('un point-bouton par lieu qui a une position ; la liste en cartes laisse place aux menus', async () => {
    await openDesktopPlaces()

    const dots = screen.getByRole('list', { name: 'Lieux sur la carte' })
    expect(within(dots).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Choisir Dakar, Sénégal',
      'Choisir Lagos, Nigeria',
    ])
    // Mexico n'a pas de position : pas de point, mais il reste dans le menu.
    expect(screen.queryByRole('button', { name: /Mexico/ })).not.toBeInTheDocument()
    expect(within(placeMenu()).getByRole('option', { name: 'Mexique — Mexico' })).toBeInTheDocument()
    // La liste en cartes du téléphone n'est pas là.
    expect(screen.queryByRole('link', { name: /Dakar, Sénégal/ })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
    // Le titre de la page reste « Elsewhere » pour un lecteur d'écran.
    expect(screen.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeInTheDocument()
  })

  it('les points sortent de l’ordre de tabulation : au clavier, le menu « Lieu » offre le même choix', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()

    for (const dot of within(screen.getByRole('list', { name: 'Lieux sur la carte' })).getAllByRole('button')) {
      expect(dot).toHaveAttribute('tabindex', '-1')
    }
    // Le premier arrêt de la touche Tab dans la page des lieux est le menu.
    placeMenu().focus()
    await user.tab({ shift: true })
    expect(document.activeElement.closest('.places-map')).toBeNull()
  })

  it('aucune animation tant que rien n’est choisi ni survolé ; la bulle s’ouvre au survol et se ferme avec Échap', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-28T21:58:00Z') })
    const user = userEvent.setup()
    await openDesktopPlaces()
    const lagos = screen.getByRole('button', { name: 'Choisir Lagos, Nigeria' })
    expect(signals()).toHaveLength(0)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await user.hover(lagos)
    const tip = screen.getByRole('tooltip')
    expect(tip).toHaveTextContent('Lagos, Nigeria')
    expect(tip).toHaveTextContent('22 h 58 · 2 radios en direct')
    // Au survol, l'animation du point apparaît, et elle seule, sans mât.
    expect(signals()).toHaveLength(1)
    expect(dotImages()).toHaveLength(0)

    // Échap ferme la bulle sans bouger la souris (WCAG 1.4.13).
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await user.unhover(lagos)
    expect(signals()).toHaveLength(0)
  })

  it('cliquer sur un point choisit le lieu dans le menu, montre son animation et donne le focus au menu « Radio »', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()
    const lagos = screen.getByRole('button', { name: 'Choisir Lagos, Nigeria' })
    expect(lagos).toHaveAttribute('aria-pressed', 'false')

    await user.click(lagos)
    await user.unhover(lagos)

    expect(placeMenu()).toHaveDisplayValue('Nigeria — Lagos')
    expect(lagos).toHaveAttribute('aria-pressed', 'true')
    // L'animation reste sur le lieu choisi, même sans survol, sans mât.
    expect(signals()).toHaveLength(1)
    expect(dotImages()).toHaveLength(0)
    expect(lagos.closest('li')).toContainElement(signals()[0])
    expect(radioMenu()).toHaveFocus()
    // La page n'a pas changé d'adresse : on est toujours sur les lieux.
    expect(screen.getByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
    expect(await within(radioMenu()).findByRole('option', { name: 'Cool FM — Fela Kuti - Zombie' })).toBeInTheDocument()
  })

  it('choisir un lieu dans le menu montre son animation sur la carte', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()

    await user.selectOptions(placeMenu(), 'Sénégal — Dakar')

    expect(screen.getByRole('button', { name: 'Choisir Dakar, Sénégal' })).toHaveAttribute('aria-pressed', 'true')
    expect(signals()).toHaveLength(1)
  })

  it('deux lieux dans la même case forment un seul point : sa bulle les nomme, un clic choisit le premier', async () => {
    // Ikeja, à quelques kilomètres de Lagos, tombe dans la même case.
    const ikeja = { ...LAGOS, id: 4, name: 'Ikeja', latitude: 6.6, longitude: 3.35, stationCount: 1 }
    const user = userEvent.setup()
    await openDesktopPlaces({
      'GET /places': { status: 200, body: { places: [DAKAR, LAGOS, ikeja] } },
      'GET /places/4/stations': { status: 200, body: { place: boardPlace(ikeja), stations: [] } },
    })

    const dot = screen.getByRole('button', { name: 'Choisir Lagos, Nigeria (et 1 autre lieu ici)' })
    expect(within(screen.getByRole('list', { name: 'Lieux sur la carte' })).getAllByRole('button')).toHaveLength(2)

    await user.hover(dot)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Lagos, Nigeria')
    expect(screen.getByRole('tooltip')).toHaveTextContent('Ikeja, Nigeria')

    await user.click(dot)
    expect(placeMenu()).toHaveDisplayValue('Nigeria — Lagos')
    // Le second lieu de la case se choisit dans le menu.
    await user.selectOptions(placeMenu(), 'Nigeria — Ikeja')
    expect(dot).toHaveAttribute('aria-pressed', 'true')
  })

  it('avec 200 lieux : 200 options dans le menu, un point par case, et un seul tirage lu d’avance', async () => {
    const many = Array.from({ length: 200 }, (_, index) => ({
      id: 100 + index,
      name: `Ville ${index}`,
      countryCode: 'ZZ',
      countryName: `Pays ${String(index).padStart(3, '0')}`,
      timezone: 'UTC',
      latitude: -50 + ((index * 7) % 120),
      longitude: -170 + ((index * 13) % 340),
      stationCount: 1,
    }))
    const fetchMock = await openDesktopPlaces({ 'GET /places': { status: 200, body: { places: [LAGOS, ...many] } } })

    // 201 lieux, plus l'option « Choisir un lieu ».
    expect(within(placeMenu()).getAllByRole('option')).toHaveLength(202)
    const dots = within(screen.getByRole('list', { name: 'Lieux sur la carte' })).getAllByRole('button')
    expect(dots.length).toBeGreaterThan(100)
    expect(dots.length).toBeLessThanOrEqual(201)
    // « Surprends-moi » ne lit plus les radios de chaque lieu : une seule
    // demande, le tirage de l'API.
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Surprends-moi' })).not.toHaveAttribute('aria-disabled'))
    const urls = fetchMock.mock.calls.map(([url]) => url)
    expect(urls.filter((url) => url === '/api/places/random')).toHaveLength(1)
    expect(urls.filter((url) => /^\/api\/places\/\d+\/stations$/.test(url))).toHaveLength(0)
  })
})

describe('Page des lieux sur ordinateur : les menus « Lieu » et « Radio »', () => {
  it('le menu « Radio » est désactivé tant qu’aucun lieu n’est choisi, comme « Écouter »', async () => {
    await openDesktopPlaces()

    expect(placeMenu()).toHaveDisplayValue('Choisir un lieu')
    expect(radioMenu()).toBeDisabled()
    expect(radioMenu()).toHaveDisplayValue('Choisissez d’abord un lieu')
    expect(screen.getByRole('button', { name: 'Écouter' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: /Voir tout le direct/ })).not.toBeInTheDocument()
  })

  it('les radios du lieu choisi : nom et titre récent seulement, jamais de faux titre ; la première est choisie', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()

    await user.selectOptions(placeMenu(), 'Nigeria — Lagos')

    const options = await within(radioMenu()).findAllByRole('option')
    // Cool FM a un titre récent ; Beat FM n'en a pas : son nom seul.
    expect(options.map((option) => option.textContent)).toEqual(['Cool FM — Fela Kuti - Zombie', 'Beat FM'])
    expect(radioMenu()).toBeEnabled()
    expect(radioMenu()).toHaveDisplayValue('Cool FM — Fela Kuti - Zombie')
    // Plus de lien vers le tableau du direct (ELS-86) : tout se fait ici.
    expect(screen.queryByRole('link', { name: /Voir tout le direct/ })).not.toBeInTheDocument()
  })

  it('dès le choix d’un lieu, le menu « Radio » montre le titre lu des radios qui donnent leurs titres, à leur place (ELS-90)', async () => {
    const user = userEvent.setup()
    const lagos = [
      { ...COOL_FM, title: null, givesTitles: true },
      { ...BEAT_FM, givesTitles: false },
    ]
    const fetchMock = await openDesktopPlaces({
      'GET /places/2/stations': { status: 200, body: { place: boardPlace(LAGOS), stations: lagos } },
      'GET /stations/21/now-playing': { status: 200, body: { stationId: 21, title: 'Fela Kuti – Zombie', readAt: '2026-11-30T20:00:00.000Z' } },
    })

    await user.selectOptions(placeMenu(), 'Nigeria — Lagos')

    expect(await within(radioMenu()).findByRole('option', { name: 'Cool FM — Fela Kuti – Zombie' })).toBeInTheDocument()
    const options = within(radioMenu()).getAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual(['Cool FM — Fela Kuti – Zombie', 'Beat FM'])
    expect(callsTo(fetchMock, 'GET', '/stations/22/now-playing')).toHaveLength(0)
    // Aucun nouvel élément à l'écran : le titre vit dans l'option du menu.
    expect(screen.queryByText('Fela Kuti – Zombie')).not.toBeInTheDocument()
  })

  it('annonce le chargement des radios du lieu', async () => {
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    const user = userEvent.setup()
    await openDesktopPlaces({ 'GET /places/2/stations': () => pending })

    await user.selectOptions(placeMenu(), 'Nigeria — Lagos')

    expect(radioMenu()).toHaveDisplayValue('Chargement des radios…')
    expect(screen.getByRole('button', { name: 'Écouter' })).toBeDisabled()
    await act(async () => answer(API['GET /places/2/stations']))
    expect(radioMenu()).toHaveDisplayValue('Cool FM — Fela Kuti - Zombie')
  })

  it('en cas d’erreur : un message clair et « Réessayer »', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces({ 'GET /places/2/stations': SERVER_ERROR })

    await user.selectOptions(placeMenu(), 'Nigeria — Lagos')

    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')
    expect(radioMenu()).toHaveDisplayValue('Radios indisponibles')
    expect(screen.getByRole('button', { name: 'Écouter' })).toBeDisabled()

    stubApi(API)
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await within(radioMenu()).findByRole('option', { name: 'Beat FM' })).toBeInTheDocument()
  })

  it('un lieu sans radio en direct le dit', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()

    await user.selectOptions(placeMenu(), 'Mexique — Mexico')

    expect(await within(radioMenu()).findByRole('option', { name: 'Aucune radio en direct ici' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Écouter' })).toBeDisabled()
  })

  it('changer d’option ne lance pas le son ; « Écouter » lance la radio choisie dans le lecteur commun', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    await openDesktopPlaces()

    // Au clavier, les flèches changent l'option une à une : aucun son.
    await user.selectOptions(placeMenu(), 'Nigeria — Lagos')
    await within(radioMenu()).findByRole('option', { name: 'Beat FM' })
    await user.selectOptions(radioMenu(), 'Beat FM')
    fireEvent.keyDown(radioMenu(), { key: 'ArrowUp' })
    expect(play).not.toHaveBeenCalled()
    expect(screen.queryByRole('region', { name: 'Bandeau de lecture' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Écouter' }))

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/beat')
    // Le bandeau de lecture, avec la radio suivante du lieu (Cool FM).
    const bar = screen.getByRole('region', { name: 'Bandeau de lecture' })
    expect(bar).toHaveTextContent('Beat FM')
    expect(within(bar).getByRole('button', { name: 'Radio suivante' })).toBeInTheDocument()
  })
})

// Affiche la page des lieux d'ordinateur seule, avec le lecteur commun et
// sa barre de lecture. Reçoit les lieux.
function renderPlacesDesktop(places) {
  render(
    <MemoryRouter initialEntries={['/lieux']}>
      <PlayerProvider>
        <PlacesDesktop status="success" places={places} error={null} retry={() => {}} />
        <MiniPlayer />
      </PlayerProvider>
    </MemoryRouter>,
  )
}

const surpriseButton = () => screen.getByRole('button', { name: 'Surprends-moi' })

// Les demandes de tirage envoyées à l'API depuis le début du test.
function drawRequests(fetchMock) {
  return fetchMock.mock.calls.filter(([url]) => url === '/api/places/random')
}

describe('Page des lieux sur ordinateur : « Surprends-moi »', () => {
  it('lit d’avance un tirage de l’API : le bouton attend, avec la raison écrite', async () => {
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    stubApi({ ...API, 'GET /places/random': () => pending })
    renderPlacesDesktop([DAKAR, LAGOS])

    expect(surpriseButton()).toHaveAttribute('aria-disabled', 'true')
    expect(surpriseButton()).toHaveAccessibleDescription('Préparation du tirage…')

    await act(async () => answer(API['GET /places/random']))
    expect(surpriseButton()).not.toHaveAttribute('aria-disabled')
  })

  it('lance la radio tirée pendant le clic même, sans attente, et remplit les deux menus', async () => {
    const { play } = stubAudio()
    stubApi(API)
    renderPlacesDesktop([DAKAR, LAGOS])
    await vi.waitFor(() => expect(surpriseButton()).not.toHaveAttribute('aria-disabled'))

    // fireEvent est synchrone : aucune promesse ne se règle entre le clic
    // et la vérification. Safari exige que play() parte dans le geste.
    fireEvent.click(surpriseButton())
    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/beat')

    expect(placeMenu()).toHaveDisplayValue('Nigeria — Lagos')
    const bar = await screen.findByRole('region', { name: 'Mini-lecteur' })
    expect(bar).toHaveTextContent('Beat FM')
    // « Radio suivante » reste dans le lieu tiré.
    expect(within(bar).getByRole('button', { name: 'Radio suivante' })).toBeInTheDocument()
    await within(radioMenu()).findByRole('option', { name: 'Beat FM' })
    expect(radioMenu()).toHaveDisplayValue('Beat FM')
  })

  it('après chaque tirage, un nouveau est lu d’avance pour le clic suivant', async () => {
    const { play } = stubAudio()
    const draws = [LAGOS_DRAW, DAKAR_DRAW]
    const fetchMock = stubApi({ ...API, 'GET /places/random': () => ({ status: 200, body: draws.shift() }) })
    renderPlacesDesktop([DAKAR, LAGOS])
    await vi.waitFor(() => expect(surpriseButton()).not.toHaveAttribute('aria-disabled'))

    fireEvent.click(surpriseButton())
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/beat')
    await vi.waitFor(() => expect(drawRequests(fetchMock)).toHaveLength(2))
    await vi.waitFor(() => expect(surpriseButton()).not.toHaveAttribute('aria-disabled'))

    fireEvent.click(surpriseButton())
    expect(play).toHaveBeenCalledTimes(2)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/sabar')
    expect(placeMenu()).toHaveDisplayValue('Sénégal — Dakar')
  })

  it('sans aucune radio en direct (404), le dit au lieu de lancer quoi que ce soit', async () => {
    const { play } = stubAudio()
    stubApi({ ...API, 'GET /places/random': { status: 404, body: { error: { message: 'Aucune radio en direct pour l’instant', details: [] } } } })
    renderPlacesDesktop([])
    await vi.waitFor(() => expect(surpriseButton()).not.toHaveAttribute('aria-disabled'))

    fireEvent.click(surpriseButton())

    expect(screen.getByRole('status')).toHaveTextContent('Aucune radio n’est en direct pour l’instant.')
    expect(play).not.toHaveBeenCalled()
  })

  it('si le tirage n’a pas pu être lu, le bouton le dit et permet de réessayer sans recharger, sans aucun son', async () => {
    const { play } = stubAudio()
    let failing = true
    const fetchMock = stubApi({ ...API, 'GET /places/random': () => (failing ? SERVER_ERROR : API['GET /places/random']) })
    renderPlacesDesktop([DAKAR, LAGOS])

    const retryButton = await screen.findByRole('button', { name: 'Réessayer le tirage' })
    expect(retryButton).not.toHaveAttribute('aria-disabled')
    expect(retryButton).toHaveAccessibleDescription('Le tirage n’a pas pu être préparé.')

    failing = false
    fireEvent.click(retryButton)
    // Réessayer relit un tirage, sans rien jouer.
    expect(play).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(drawRequests(fetchMock)).toHaveLength(2))
    await vi.waitFor(() => expect(surpriseButton()).not.toHaveAttribute('aria-disabled'))

    fireEvent.click(surpriseButton())
    expect(play).toHaveBeenCalledTimes(1)
  })

  it('un lieu tiré absent de la liste chargée : la radio joue, et le menu « Lieu » montre ce lieu', async () => {
    const { play } = stubAudio()
    stubApi(API)
    // La liste a été lue avant l'importation : Lagos n'y est pas.
    renderPlacesDesktop([DAKAR])
    await vi.waitFor(() => expect(surpriseButton()).not.toHaveAttribute('aria-disabled'))

    fireEvent.click(surpriseButton())

    expect(play).toHaveBeenCalledTimes(1)
    expect(placeMenu()).toHaveDisplayValue('Nigeria — Lagos')
  })

  it('n’existe pas sur téléphone, où la page ne change pas', async () => {
    const fetchMock = stubApi(API)
    renderApp('/lieux')

    expect(await screen.findByRole('list', { name: 'Lieux en direct' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Surprends-moi' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Choisir/ })).not.toBeInTheDocument()
    expect(drawRequests(fetchMock)).toHaveLength(0)
  })
})

describe('Page des lieux sur ordinateur : le filtre « Thème » (ELS-86)', () => {
  it('un menu « Thème » avant « Lieu » : « Tous les thèmes » par défaut, puis les thèmes de l’API', async () => {
    await openDesktopPlaces()

    const options = await within(themeMenu()).findAllByRole('option', { name: /Jazz|Fado|Tous/ })
    expect(options.map((option) => option.textContent)).toEqual(['Tous les thèmes', 'Jazz', 'Fado'])
    expect(themeMenu()).toHaveDisplayValue('Tous les thèmes')
    expect(themeMenu().compareDocumentPosition(placeMenu()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('un thème choisi ne garde que les lieux et les radios de ce thème ; la carte garde tous ses points', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()
    await within(themeMenu()).findByRole('option', { name: 'Jazz' })

    await user.selectOptions(themeMenu(), 'Jazz')

    await vi.waitFor(() =>
      expect(within(placeMenu()).getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Choisir un lieu',
        'Nigeria — Lagos',
      ]),
    )
    const dots = within(screen.getByRole('list', { name: 'Lieux sur la carte' })).getAllByRole('button')
    expect(dots).toHaveLength(2)

    await user.selectOptions(placeMenu(), 'Nigeria — Lagos')
    const radios = await within(radioMenu()).findAllByRole('option')
    expect(radios.map((option) => option.textContent)).toEqual(['Cool FM — Fela Kuti - Zombie'])
  })

  it('le lieu choisi sans radio de ce thème est remis à vide, avec un message annoncé', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()
    await user.selectOptions(placeMenu(), 'Sénégal — Dakar')
    await within(themeMenu()).findByRole('option', { name: 'Jazz' })

    await user.selectOptions(themeMenu(), 'Jazz')

    await vi.waitFor(() => expect(placeMenu()).toHaveDisplayValue('Choisir un lieu'))
    expect(radioMenu()).toBeDisabled()
    expect(screen.getByText('Dakar n’a aucune radio du thème Jazz : choisissez un autre lieu.')).toHaveAttribute('role', 'status')
  })

  it('cliquer sur le point d’un lieu sans radio de ce thème choisit le lieu et revient à « Tous les thèmes »', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()
    await within(themeMenu()).findByRole('option', { name: 'Jazz' })
    await user.selectOptions(themeMenu(), 'Jazz')
    await vi.waitFor(() => expect(within(placeMenu()).getAllByRole('option')).toHaveLength(2))

    await user.click(screen.getByRole('button', { name: 'Choisir Dakar, Sénégal' }))

    expect(themeMenu()).toHaveDisplayValue('Tous les thèmes')
    expect(placeMenu()).toHaveDisplayValue('Sénégal — Dakar')
    expect(screen.getByText('Dakar n’a aucune radio du thème Jazz : le filtre revient à « Tous les thèmes ».')).toHaveAttribute('role', 'status')
    expect(await within(radioMenu()).findByRole('option', { name: 'Sabar FM' })).toBeInTheDocument()
  })

  it('cliquer sur le point d’un lieu qui a une radio du thème garde le thème', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()
    await within(themeMenu()).findByRole('option', { name: 'Jazz' })
    await user.selectOptions(themeMenu(), 'Jazz')
    await vi.waitFor(() => expect(within(placeMenu()).getAllByRole('option')).toHaveLength(2))

    await user.click(screen.getByRole('button', { name: 'Choisir Lagos, Nigeria' }))

    expect(themeMenu()).toHaveDisplayValue('Jazz')
    expect(await within(radioMenu()).findAllByRole('option')).toHaveLength(1)
  })

  it('« Surprends-moi » tire dans le thème : le tirage est relu d’avance, et le son part pendant le clic', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces()
    await within(themeMenu()).findByRole('option', { name: 'Jazz' })

    await user.selectOptions(themeMenu(), 'Jazz')
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/places/random?theme=jazz')).toHaveLength(1))
    await vi.waitFor(() => expect(surpriseButton()).not.toHaveAttribute('aria-disabled'))

    // fireEvent est synchrone : play() doit partir dans le clic lui-même.
    fireEvent.click(surpriseButton())
    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/cool')
    expect(placeMenu()).toHaveDisplayValue('Nigeria — Lagos')
  })

  it('un thème sans radio en direct : aucun lieu, et « Surprends-moi » le dit sans rien lancer', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    await openDesktopPlaces()
    await within(themeMenu()).findByRole('option', { name: 'Fado' })

    await user.selectOptions(themeMenu(), 'Fado')
    await vi.waitFor(() => expect(within(placeMenu()).getAllByRole('option')).toHaveLength(1))
    expect(screen.getByText('Aucun lieu n’a de radio du thème Fado en direct pour l’instant.')).toBeInTheDocument()
    await vi.waitFor(() => expect(surpriseButton()).not.toHaveAttribute('aria-disabled'))

    fireEvent.click(surpriseButton())
    expect(play).not.toHaveBeenCalled()
    expect(screen.getByText('Aucune radio du thème Fado n’est en direct pour l’instant.')).toHaveAttribute('role', 'status')
  })

  it('« Écouter » et « Surprends-moi » sont seuls sur leur ligne', async () => {
    await openDesktopPlaces()

    const actions = document.querySelector('.place-picker__actions')
    expect(within(actions).getAllByRole('button').map((button) => button.textContent)).toEqual(['Écouter', 'Surprends-moi'])
    expect(within(actions).queryAllByRole('link')).toHaveLength(0)
  })
})

// ELS-85 (ADR-0020) : le drapeau en pixels devant les lieux, sur
// ordinateur. Un <select> ne peut pas montrer d'image : le drapeau du lieu
// choisi est posé juste devant le menu « Lieu ». La bulle d'un point montre
// un petit drapeau devant le nom de chaque lieu. Tous décoratifs (alt="") :
// le nom du pays est écrit à côté.
describe('Page des lieux sur ordinateur : les drapeaux', () => {
  // L'image posée devant le menu « Lieu ».
  const placeMenuFlag = () => placeMenu().closest('.place-picker__place').querySelector('img')

  it('le drapeau devant le menu « Lieu » suit le lieu choisi, et garde l’antenne tant qu’aucun n’est choisi', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()

    expect(placeMenuFlag()).toHaveClass('pixel-antenna')

    await user.selectOptions(placeMenu(), 'Nigeria — Lagos')
    expect(placeMenuFlag()).toHaveAttribute('data-country-code', 'NG')
    expect(placeMenuFlag()).toHaveAttribute('src', '/flags/ng.svg')
    expect(placeMenuFlag()).toHaveAttribute('alt', '')

    await user.selectOptions(placeMenu(), 'Mexique — Mexico')
    expect(placeMenuFlag()).toHaveAttribute('data-country-code', 'MX')

    // Le menu « Lieu » reste en texte, sans émoji.
    expect(within(placeMenu()).getByRole('option', { name: 'Sénégal — Dakar' })).toBeInTheDocument()

    // Un clic sur un point de la carte le met à jour aussi.
    await user.click(screen.getByRole('button', { name: 'Choisir Dakar, Sénégal' }))
    expect(placeMenuFlag()).toHaveAttribute('data-country-code', 'SN')
  })

  it('la bulle d’un point montre le drapeau de chaque lieu devant son nom', async () => {
    const ikeja = { ...LAGOS, id: 4, name: 'Ikeja', latitude: 6.6, longitude: 3.35, stationCount: 1 }
    const accra = {
      ...LAGOS, id: 5, name: 'Accra', countryCode: 'GH', countryName: 'Ghana', latitude: 6.5, longitude: 3.4,
    }
    const user = userEvent.setup()
    await openDesktopPlaces({ 'GET /places': { status: 200, body: { places: [DAKAR, LAGOS, ikeja, accra] } } })

    await user.hover(screen.getByRole('button', { name: /^Choisir Lagos, Nigeria/ }))
    const places = screen.getByRole('tooltip').querySelectorAll('.map-dot__tip-place')
    expect([...places].map((place) => place.querySelector('.map-dot__tip-name').textContent)).toEqual([
      'Lagos, Nigeria',
      'Ikeja, Nigeria',
      'Accra, Ghana',
    ])
    expect([...places].map((place) => place.querySelector('img').getAttribute('data-country-code'))).toEqual([
      'NG',
      'NG',
      'GH',
    ])
    for (const flag of screen.getByRole('tooltip').querySelectorAll('img')) expect(flag).toHaveAttribute('alt', '')
  })
})
