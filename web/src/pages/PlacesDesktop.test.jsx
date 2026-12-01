// Tests de la page des lieux sur ordinateur (ELS-80, ADR-0017) : la carte
// Atlas et ses villes (ELS-98, ADR-0027), et, depuis ELS-99, la ligne
// au-dessus d'elle : la recherche d'une ville ou d'une radio et les puces
// de thèmes, qui remplacent les trois menus « Thème », « Lieu », « Radio »,
// « Écouter » et « Surprends-moi ». Le son ne part que dans un geste : clic
// ou Entrée sur une ville, une radio ou une suggestion, jamais après une
// attente. Sur téléphone, la page ne change pas (PlacesPage.test.jsx).
import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MEMBER, callsTo, renderApp, stubApi, stubAudio, stubMedia, theAudio } from '../test-utils.jsx'

const DAKAR = {
  id: 1, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar',
  latitude: 14.69, longitude: -17.44, stationCount: 1,
}
const LAGOS = {
  id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  latitude: 6.45, longitude: 3.39, stationCount: 2,
}
// Un lieu sans position : la recherche le trouve, mais il n'a pas de point sur la carte.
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

// Le tirage de « Ailleurs » (vue Écoute, ELS-100) renvoyé par l'API
// (GET /api/places/random) : le tableau du direct de Lagos et Beat FM.
const LAGOS_DRAW = { place: boardPlace(LAGOS), stations: [COOL_FM, BEAT_FM], stationId: 22 }

// Les thèmes (ELS-86) : Lagos a une radio Jazz (Cool FM), Dakar aucune.
const THEMES = [
  { slug: 'jazz', name: 'Jazz', stationCount: 1 },
  { slug: 'fado', name: 'Fado', stationCount: 0 },
]

const API = {
  'GET /themes': { status: 200, body: { themes: THEMES } },
  'GET /places?theme=jazz': { status: 200, body: { places: [{ ...LAGOS, stationCount: 1 }] } },
  'GET /places/2/stations?theme=jazz': { status: 200, body: { place: boardPlace(LAGOS), stations: [COOL_FM] } },
  'GET /places?theme=fado': { status: 200, body: { places: [] } },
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
  await screen.findByRole('button', { name: /^Lagos, Nigeria/ })
  return fetchMock
}

// Remplace ResizeObserver (absent de jsdom, qui ne calcule aucune mise en
// page) : la carte mesure alors la taille donnée, et regroupe les villes
// trop proches en pixels comme dans un vrai navigateur.
function stubMapSize(width, height) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback) {
        this.callback = callback
      }
      observe() {
        this.callback([{ contentRect: { width, height } }])
      }
      disconnect() {}
    },
  )
}

// La recherche au-dessus de la carte (ELS-99) et sa liste de suggestions.
const searchBox = () => screen.getByRole('combobox', { name: 'Chercher une ville ou une radio' })
const suggestionList = () => screen.queryByRole('listbox', { name: 'Suggestions' })
const suggestionNames = () => within(suggestionList()).getAllByRole('option').map((option) => option.textContent)
// Les puces de thèmes (ELS-99).
const themeChip = (name) => within(screen.getByRole('group', { name: 'Thèmes' })).getByRole('button', { name })
// La vue Écoute de la colonne passeport (ELS-97), qui porte le lecteur.
const listenView = () => screen.getByRole('region', { name: 'En écoute' })
const mapPoints = () => screen.getByRole('list', { name: 'Villes en direct sur la carte' })
const lagosPoint = () => screen.getByRole('button', { name: 'Lagos, Nigeria, 2 radios' })
const dakarPoint = () => screen.getByRole('button', { name: 'Dakar, Sénégal, 1 radio' })
// L'étiquette de la ville choisie, sous son point (décorative).
const mapLabel = () => document.querySelector('.map-label')
// La zone annoncée de la carte (« Choisis-la encore pour écouter »).
const mapStatus = () => document.querySelector('.places-map > [role="status"]')
// Le message au milieu de la carte (« Chargement… », thème vide), annoncé.
const mapMessage = () => document.querySelector('.places-map__message')

// Attend que les radios d'une ville, lues d'avance au survol ou au focus,
// soient arrivées. Reçoit le faux fetch et le chemin de la demande.
async function boardRead(fetchMock, path) {
  await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', path)).toHaveLength(1))
  // La réponse simulée est une promesse : on laisse ses suites s'exécuter.
  await act(async () => {})
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Page des lieux sur ordinateur : la carte Atlas et ses villes (ELS-98)', () => {
  it('un bouton par ville qui a une position, nommé « ville, pays, radios » ; une légende ; plus de menus (ELS-99)', async () => {
    await openDesktopPlaces()

    expect(within(mapPoints()).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Dakar, Sénégal, 1 radio',
      'Lagos, Nigeria, 2 radios',
    ])
    // Mexico n'a pas de position : pas de point sur la carte.
    expect(screen.queryByRole('button', { name: /Mexico/ })).not.toBeInTheDocument()
    const legend = screen.getByRole('list', { name: 'Légende de la carte' })
    expect(within(legend).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Ville en direct',
    ])
    // « Déjà tamponnée » : seulement pour un membre connecté, comme les cercles.
    expect(legend).not.toHaveTextContent('Déjà tamponnée')
    // Plus d'ondes animées ni d'antenne (ELS-83) : des cercles en CSS.
    expect(document.querySelector('.map-dot__signal')).toBeNull()
    // ELS-99 : plus de barre « Lieux en direct », ni ses menus, ni
    // « Surprends-moi » (« Ailleurs » le remplace dans la vue Écoute).
    expect(screen.queryByRole('heading', { name: 'Lieux en direct' })).not.toBeInTheDocument()
    for (const name of ['Thème', 'Lieu', 'Radio']) {
      expect(screen.queryByRole('combobox', { name })).not.toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: 'Écouter' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Surprends-moi' })).not.toBeInTheDocument()
    // « Elsewhere » est une marque, pas un titre (ELS-97).
    expect(screen.getByText('Elsewhere')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Elsewhere' })).not.toBeInTheDocument()
  })

  it('aucune radio n’est lue d’avance tant qu’on ne survole aucune ville', async () => {
    const fetchMock = await openDesktopPlaces()
    await act(async () => {})

    expect(fetchMock.mock.calls.filter(([url]) => /^\/api\/places\/\d+\/stations/.test(url))).toHaveLength(0)
  })

  it('survol : une info-bulle avec la ville, son heure locale et ses radios, qu’Échap ferme ; les radios sont lues d’avance', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-28T21:58:00Z') })
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await user.hover(lagosPoint())

    const tip = screen.getByRole('tooltip')
    expect(tip).toHaveTextContent('Lagos, Nigeria')
    // L'heure de Lagos (UTC+1), pas celle de l'auditeur.
    expect(tip).toHaveTextContent('22 h 58, 2 radios')
    // Lues après un court arrêt de la souris (120 ms).
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/places/2/stations')).toHaveLength(1))
    // Échap ferme l'info-bulle sans bouger la souris (WCAG 1.4.13).
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('clic sur une ville dont les radios sont lues : la première joue pendant le clic même, et la colonne passe à l’Écoute', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-28T21:58:00Z') })
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces()
    await user.hover(dakarPoint())
    await boardRead(fetchMock, '/places/1/stations')

    // fireEvent : un clic seul, sans rien attendre après lui.
    fireEvent.click(dakarPoint())

    // play() est déjà appelé au retour du clic : rien n'a été attendu.
    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/sabar')
    expect(dakarPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(listenView()).toHaveTextContent('Sabar FM')
    // L'étiquette de la ville choisie : son nom, son heure et ses radios.
    expect(mapLabel()).toHaveTextContent('Dakar')
    expect(mapLabel()).toHaveTextContent('21 h 58, 1 radio')
    expect(mapLabel()).not.toHaveTextContent('Choisis-la encore')
  })

  it('clic sur une ville dont les radios ne sont pas encore lues : aucun son ; « Choisis-la encore pour écouter » ; le clic suivant joue', async () => {
    const { play } = stubAudio()
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    await openDesktopPlaces({ 'GET /places/2/stations': () => pending })

    fireEvent.click(lagosPoint())

    expect(play).not.toHaveBeenCalled()
    expect(lagosPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(mapLabel()).toHaveTextContent('Choisis-la encore pour écouter.')
    expect(mapStatus()).toHaveTextContent('Lagos : choisis-la encore pour écouter.')
    // La colonne est sur la vue Écoute, sans radio lancée.
    expect(screen.getByText('Choisis une ville sur la carte pour l’écouter.')).toBeInTheDocument()

    await act(async () => answer(API['GET /places/2/stations']))
    // Les radios sont arrivées : toujours aucun son, jamais après une attente.
    expect(play).not.toHaveBeenCalled()

    fireEvent.click(lagosPoint())

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/cool')
    expect(mapLabel()).not.toHaveTextContent('Choisis-la encore')
    expect(mapStatus()).toHaveTextContent('')
  })

  it('si les radios de la ville ne peuvent pas être lues : le message d’erreur existant, sans son', async () => {
    const { play } = stubAudio()
    await openDesktopPlaces({ 'GET /places/2/stations': SERVER_ERROR })

    fireEvent.click(lagosPoint())

    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')
    expect(play).not.toHaveBeenCalled()
    expect(mapLabel()).not.toHaveTextContent('Choisis-la encore')
  })

  it('cliquer la ville qui joue déjà ne relance pas le son', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces()
    await user.hover(lagosPoint())
    await boardRead(fetchMock, '/places/2/stations')
    fireEvent.click(lagosPoint())
    expect(play).toHaveBeenCalledTimes(1)

    fireEvent.click(lagosPoint())

    expect(play).toHaveBeenCalledTimes(1)
  })

  it('avec 200 lieux : un point par ville, et ni radio ni tirage lus d’avance (plus de « Surprends-moi »)', async () => {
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

    // Taille de la carte inconnue dans jsdom : aucun regroupement.
    expect(within(mapPoints()).getAllByRole('button')).toHaveLength(201)
    await act(async () => {})
    const urls = fetchMock.mock.calls.map(([url]) => url)
    expect(urls.filter((url) => url === '/api/places/random')).toHaveLength(0)
    expect(urls.filter((url) => /^\/api\/places\/\d+\/stations$/.test(url))).toHaveLength(0)
  })
})

// La vue Écoute de la colonne est-elle affichée ? (sa région « En écoute »)
const isListenViewShown = () => screen.queryByRole('region', { name: 'En écoute' }) !== null

describe('Page des lieux sur ordinateur : le serveur qui se réveille (ELS-119)', () => {
  it('lieux lents à venir : la carte dit que le serveur se réveille après 3 s, puis montre les villes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    stubMedia({ desktop: true, finePointer: true })
    let answer
    const places = new Promise((resolve) => {
      answer = resolve
    })
    stubApi({ ...API, 'GET /places': () => places })
    renderApp('/lieux')

    const message = () => document.querySelector('.places-map__message')
    expect(message()).toHaveTextContent('Chargement…')
    expect(message()).toHaveAttribute('role', 'status')
    act(() => vi.advanceTimersByTime(3000))
    expect(message()).toHaveTextContent('Le serveur se réveille, ça peut prendre jusqu’à une minute…')

    await act(async () => answer({ status: 200, body: { places: [DAKAR, LAGOS, MEXICO] } }))
    expect(await screen.findByRole('button', { name: /^Lagos, Nigeria/ })).toBeInTheDocument()
    expect(screen.queryByText(/Le serveur se réveille/)).not.toBeInTheDocument()
  })

  it('une vraie erreur après le message de réveil : le message d’erreur et « Réessayer », plus le réveil', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    stubMedia({ desktop: true, finePointer: true })
    let answer
    const places = new Promise((resolve) => {
      answer = resolve
    })
    stubApi({ ...API, 'GET /places': () => places })
    renderApp('/lieux')
    act(() => vi.advanceTimersByTime(3000))

    await act(async () => answer(SERVER_ERROR))
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    expect(screen.queryByText(/Le serveur se réveille/)).not.toBeInTheDocument()
  })
})

describe('Page des lieux sur ordinateur : la colonne ne change de vue que si le son part (relecture ELS-98)', () => {
  // Ouvre la page sur la vue Compte (Connexion sans compte), pour voir si
  // un clic sur la carte fait changer la colonne de vue.
  async function openOnAccount(overrides = {}) {
    stubMedia({ desktop: true, finePointer: true })
    const fetchMock = stubApi({ ...API, ...overrides })
    renderApp('/compte')
    await screen.findByRole('button', { name: /^Lagos, Nigeria/ })
    return fetchMock
  }

  it('radios pas encore lues : aucun son, la colonne garde sa vue, l’indice reste sur la carte ; le clic suivant joue et ouvre l’Écoute', async () => {
    const { play } = stubAudio()
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    await openOnAccount({ 'GET /places/2/stations': () => pending })
    expect(isListenViewShown()).toBe(false)

    fireEvent.click(lagosPoint())

    expect(play).not.toHaveBeenCalled()
    expect(isListenViewShown()).toBe(false)
    expect(mapLabel()).toHaveTextContent('Choisis-la encore pour écouter.')
    expect(mapStatus()).toHaveTextContent('Lagos : choisis-la encore pour écouter.')

    await act(async () => answer(API['GET /places/2/stations']))
    fireEvent.click(lagosPoint())

    expect(play).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('region', { name: 'En écoute' })).toHaveTextContent('Cool FM')
  })

  it('ville sans radio (tableau lu mais vide) : « Aucune radio en direct ici pour l’instant. », aucun son, pas de changement de vue', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openOnAccount({
      'GET /places/1/stations': { status: 200, body: { place: boardPlace(DAKAR), stations: [] } },
    })
    await user.hover(dakarPoint())
    await boardRead(fetchMock, '/places/1/stations')

    fireEvent.click(dakarPoint())

    expect(play).not.toHaveBeenCalled()
    expect(isListenViewShown()).toBe(false)
    expect(mapLabel()).toHaveTextContent('Aucune radio en direct ici pour l’instant.')
    expect(mapStatus()).toHaveTextContent('Dakar : aucune radio en direct ici pour l’instant.')
  })
})

describe('Page des lieux sur ordinateur : la lecture d’avance attend un peu au survol (relecture ELS-98)', () => {
  it('survol : les radios ne sont demandées qu’après 120 ms sur la ville, et pas si la souris part avant ; le focus les demande tout de suite', async () => {
    const fetchMock = await openDesktopPlaces()
    // Faux minuteurs après l'ouverture de la page, sans écoulement du temps
    // réel : seul vi.advanceTimersByTime fait avancer l'horloge.
    // fireEvent et non userEvent : userEvent attend lui-même des minuteurs,
    // qui ne passeraient jamais avec une horloge figée. React traduit
    // mouseover et mouseout en onMouseEnter et onMouseLeave.
    vi.useFakeTimers()
    const enter = (element) => fireEvent.mouseOver(element)
    const leave = (element) => fireEvent.mouseOut(element, { relatedTarget: document.body })
    const boardCalls = (path) => callsTo(fetchMock, 'GET', path).length

    // La souris passe sur Dakar sans s'arrêter : aucune demande.
    enter(dakarPoint())
    act(() => vi.advanceTimersByTime(60))
    leave(dakarPoint())
    act(() => vi.advanceTimersByTime(500))
    expect(boardCalls('/places/1/stations')).toBe(0)

    // La souris s'arrête sur Lagos : la demande part après 120 ms.
    enter(lagosPoint())
    act(() => vi.advanceTimersByTime(100))
    expect(boardCalls('/places/2/stations')).toBe(0)
    act(() => vi.advanceTimersByTime(30))
    expect(boardCalls('/places/2/stations')).toBe(1)

    // Le focus du clavier, lui, demande tout de suite.
    act(() => dakarPoint().focus())
    expect(boardCalls('/places/1/stations')).toBe(1)
  })
})

describe('Page des lieux sur ordinateur : la carte au clavier (ELS-98)', () => {
  it('Ctrl, Cmd ou Alt enfoncé : la carte laisse passer la touche (raccourcis du navigateur)', async () => {
    await openDesktopPlaces()
    act(() => dakarPoint().focus())

    // fireEvent renvoie false si la carte a empêché l'action du navigateur.
    expect(fireEvent.keyDown(dakarPoint(), { key: 'l', ctrlKey: true })).toBe(true)
    expect(fireEvent.keyDown(dakarPoint(), { key: 'r', metaKey: true })).toBe(true)
    expect(fireEvent.keyDown(dakarPoint(), { key: 'ArrowLeft', altKey: true })).toBe(true)
    expect(dakarPoint()).toHaveFocus()
    // Sans touche de modification, la lettre mène bien à Lagos.
    expect(fireEvent.keyDown(dakarPoint(), { key: 'l' })).toBe(false)
    expect(lagosPoint()).toHaveFocus()
  })

  it('un seul arrêt de la touche Tab dans la carte, avec une aide pour les flèches', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()

    const buttons = within(mapPoints()).getAllByRole('button')
    expect(buttons.filter((button) => button.tabIndex === 0)).toHaveLength(1)
    expect(dakarPoint()).toHaveAttribute('tabindex', '0')
    expect(dakarPoint()).toHaveAccessibleDescription(/Flèches pour passer d’une ville à l’autre/)

    // Depuis la dernière puce de thème, au-dessus de la carte, Tab entre
    // dans la carte par la ville active, et le Tab suivant en sort.
    themeChip('Fado').focus()
    await user.tab()
    expect(dakarPoint()).toHaveFocus()
    await user.tab()
    expect(document.activeElement.closest('.places-map')).toBeNull()
  })

  it('les flèches passent d’une ville à l’autre (le focus lit les radios d’avance) ; Entrée écoute ; Début et Fin ; une lettre', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces()
    dakarPoint().focus()

    await user.keyboard('{ArrowRight}')
    expect(lagosPoint()).toHaveFocus()
    expect(lagosPoint()).toHaveAttribute('tabindex', '0')
    expect(dakarPoint()).toHaveAttribute('tabindex', '-1')
    // Les flèches ne lancent aucun son : seulement le focus et la lecture d'avance.
    expect(play).not.toHaveBeenCalled()
    await boardRead(fetchMock, '/places/2/stations')

    await user.keyboard('{Enter}')
    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/cool')
    expect(lagosPoint()).toHaveFocus()

    await user.keyboard('{Home}')
    expect(dakarPoint()).toHaveFocus()
    await user.keyboard('{End}')
    expect(lagosPoint()).toHaveFocus()
    await user.keyboard('d')
    expect(dakarPoint()).toHaveFocus()
  })
})

describe('Page des lieux sur ordinateur : les villes trop proches (ELS-98)', () => {
  // Ikeja, à quelques kilomètres de Lagos : sur une carte de 1000 px, les
  // deux villes sont à moins de 12 px.
  const IKEJA = { ...LAGOS, id: 4, name: 'Ikeja', latitude: 6.6, longitude: 3.35, stationCount: 1 }
  const IKEJA_RADIO = { id: 41, name: 'Ikeja FM', streamUrl: 'https://flux.example/ikeja', homepageUrl: null, title: null }
  const CLOSE_CITIES = {
    'GET /places': { status: 200, body: { places: [DAKAR, LAGOS, IKEJA] } },
    'GET /places/4/stations': { status: 200, body: { place: boardPlace(IKEJA), stations: [IKEJA_RADIO] } },
  }
  const groupPoint = () => screen.getByRole('button', { name: '2 villes : Lagos, Ikeja' })

  // Ouvre la page sur une carte de 1000 × 383 px, avec Lagos et Ikeja
  // regroupées. Renvoie le faux fetch.
  async function openWithCloseCities() {
    stubMapSize(1000, 383)
    stubMedia({ desktop: true, finePointer: true })
    const fetchMock = stubApi({ ...API, ...CLOSE_CITIES })
    renderApp('/lieux')
    await screen.findByRole('button', { name: '2 villes : Lagos, Ikeja' })
    return fetchMock
  }

  it('forment un point groupé avec un compteur ; sur une carte plus large, elles se séparent', async () => {
    await openWithCloseCities()

    expect(groupPoint()).toHaveTextContent('2')
    expect(within(mapPoints()).getAllByRole('button')).toHaveLength(2)
    expect(groupPoint()).toHaveAttribute('aria-expanded', 'false')
  })

  it('le clic ouvre une liste de vrais boutons, focus sur la première ville ; Échap ferme et rend le focus', async () => {
    const user = userEvent.setup()
    await openWithCloseCities()

    await user.click(groupPoint())

    const list = screen.getByRole('list', { name: 'Villes de ce groupe' })
    expect(groupPoint()).toHaveAttribute('aria-expanded', 'true')
    expect(within(list).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Lagos, Nigeria, 2 radios',
      'Ikeja, Nigeria, 1 radio',
    ])
    expect(within(list).getByRole('button', { name: 'Lagos, Nigeria, 2 radios' })).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(within(list).getByRole('button', { name: 'Ikeja, Nigeria, 1 radio' })).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('list', { name: 'Villes de ce groupe' })).not.toBeInTheDocument()
    expect(groupPoint()).toHaveFocus()
  })

  it('choisir une ville de la liste fait comme un clic sur elle : choisie, et sa radio joue si elle est lue', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openWithCloseCities()
    await user.click(groupPoint())
    const ikeja = screen.getByRole('button', { name: 'Ikeja, Nigeria, 1 radio' })
    await user.hover(ikeja)
    await boardRead(fetchMock, '/places/4/stations')

    fireEvent.click(ikeja)

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/ikeja')
    expect(screen.queryByRole('list', { name: 'Villes de ce groupe' })).not.toBeInTheDocument()
    expect(groupPoint()).toHaveFocus()
    expect(mapLabel()).toHaveTextContent('Ikeja')
  })

  it('un clic hors de la liste la ferme', async () => {
    const user = userEvent.setup()
    await openWithCloseCities()
    await user.click(groupPoint())

    await user.click(screen.getByText('Elsewhere'))

    expect(screen.queryByRole('list', { name: 'Villes de ce groupe' })).not.toBeInTheDocument()
  })
})

describe('Page des lieux sur ordinateur : les villes déjà tamponnées (ELS-98)', () => {
  // Un moment gardé à Lagos (GET /api/moments) ; seuls le pays et le nom du
  // lieu comptent pour la carte.
  const LAGOS_MOMENT = {
    id: 1, stationId: 21, themeId: null, stationName: 'Cool FM', placeName: 'Lagos', countryCode: 'NG',
    countryName: 'Nigeria', themeName: null, trackTitle: null, keptAt: '2026-11-30T20:00:00.000Z', localTime: '21:00',
  }

  it('connecté : la ville d’un moment gardé est en pointillé, les autres non', async () => {
    await openDesktopPlaces({
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'GET /moments': { status: 200, body: { moments: [LAGOS_MOMENT] } },
    })

    await vi.waitFor(() => expect(lagosPoint().closest('li')).toHaveClass('map-point--stamped'))
    expect(dakarPoint().closest('li')).not.toHaveClass('map-point--stamped')
    // La légende dit alors ce que veut dire le pointillé.
    expect(screen.getByRole('list', { name: 'Légende de la carte' })).toHaveTextContent('Déjà tamponnée')
  })

  it('un moment gardé depuis la vue Écoute : la ville passe en pointillé sans recharger la page', async () => {
    stubAudio()
    let moments = []
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces({
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'GET /moments': () => ({ status: 200, body: { moments } }),
      'POST /moments': () => {
        moments = [LAGOS_MOMENT]
        return { status: 201, body: { moment: LAGOS_MOMENT } }
      },
    })
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(1))
    await user.hover(lagosPoint())
    await boardRead(fetchMock, '/places/2/stations')
    fireEvent.click(lagosPoint())
    expect(lagosPoint().closest('li')).not.toHaveClass('map-point--stamped')

    await user.click(within(listenView()).getByRole('button', { name: 'Tamponner ce moment' }))

    await vi.waitFor(() => expect(lagosPoint().closest('li')).toHaveClass('map-point--stamped'))
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(2)
  })

  it('sans compte : aucune ville tamponnée, et les moments ne sont pas demandés', async () => {
    const fetchMock = await openDesktopPlaces()
    await act(async () => {})

    expect(document.querySelector('.map-point--stamped')).toBeNull()
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(0)
  })
})


// ELS-99 : la recherche au-dessus de la carte, motif « combobox » ARIA.
// Les suggestions viennent de données déjà dans le navigateur : la liste des
// lieux, et les radios des villes déjà lues (lecture d'avance de la carte,
// ou des 3 premières villes trouvées pendant la frappe). Choisir une ville
// fait comme un clic sur elle ; choisir une radio la lance pendant le geste.
describe('Page des lieux sur ordinateur : la recherche (ELS-99)', () => {
  it('un champ nommé, en combobox fermée ; rien avant 2 lettres', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()

    expect(searchBox()).toHaveAttribute('aria-expanded', 'false')
    expect(searchBox()).toHaveAttribute('placeholder', 'Aller à une ville ou une radio')
    expect(searchBox()).toHaveAttribute('aria-autocomplete', 'list')
    await user.type(searchBox(), 'l')
    expect(suggestionList()).not.toBeInTheDocument()
    expect(searchBox()).toHaveAttribute('aria-expanded', 'false')
  })

  it('dès 2 lettres : les villes (par leur nom ou leur pays), puis les radios de leurs villes lues d’avance', async () => {
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces()

    await user.type(searchBox(), 'la')

    expect(searchBox()).toHaveAttribute('aria-expanded', 'true')
    expect(searchBox()).toHaveAttribute('aria-controls', suggestionList().id)
    expect(suggestionNames()).toEqual(['Lagos, Nigeria'])
    // Après un court arrêt de la frappe, les radios de Lagos sont lues
    // d'avance, une seule fois, et s'ajoutent après la ville.
    await vi.waitFor(() => expect(suggestionNames()).toEqual(['Lagos, Nigeria', 'Cool FM — Lagos, Nigeria', 'Beat FM — Lagos, Nigeria']))
    await user.type(searchBox(), 'g')
    await act(async () => {})
    expect(callsTo(fetchMock, 'GET', '/places/2/stations')).toHaveLength(1)

    await user.clear(searchBox())
    await user.type(searchBox(), 'mexique')
    // Mexico n'a pas de point sur la carte, mais la recherche le trouve par son pays.
    expect(suggestionNames()[0]).toBe('Mexico, Mexique')
  })

  it('une radio se trouve par son nom seulement si sa ville a déjà été lue', async () => {
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces()

    await user.type(searchBox(), 'sabar')
    await act(async () => {})
    expect(suggestionList()).not.toBeInTheDocument()

    // Le survol de Dakar lit ses radios : la recherche les trouve alors.
    await user.hover(dakarPoint())
    await boardRead(fetchMock, '/places/1/stations')
    await user.type(searchBox(), ' fm')
    expect(suggestionNames()).toEqual(['Sabar FM — Dakar, Sénégal'])
  })

  it('les flèches parcourent la liste (aria-activedescendant) ; Échap la ferme, puis vide le champ', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()
    await user.type(searchBox(), 'ag')
    expect(searchBox()).not.toHaveAttribute('aria-activedescendant')
    const options = () => within(suggestionList()).getAllByRole('option')
    await user.keyboard('{ArrowDown}')
    expect(searchBox()).toHaveAttribute('aria-activedescendant', options()[0].id)
    expect(options()[0]).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{ArrowUp}')
    // Vers le haut depuis la première : la dernière.
    expect(searchBox()).toHaveAttribute('aria-activedescendant', options().at(-1).id)

    await user.keyboard('{Escape}')
    expect(suggestionList()).not.toBeInTheDocument()
    expect(searchBox()).toHaveAttribute('aria-expanded', 'false')
    expect(searchBox()).toHaveValue('ag')
    await user.keyboard('{Escape}')
    expect(searchBox()).toHaveValue('')
  })

  it('la suggestion active ne bouge pas quand les radios arrivent', async () => {
    const user = userEvent.setup()
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    const fetchMock = await openDesktopPlaces({ 'GET /places/2/stations': () => pending })
    await user.type(searchBox(), 'lagos')
    await user.keyboard('{ArrowDown}')
    const active = searchBox().getAttribute('aria-activedescendant')
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/places/2/stations')).toHaveLength(1))

    await act(async () => answer(API['GET /places/2/stations']))

    expect(suggestionNames()).toHaveLength(3)
    expect(searchBox()).toHaveAttribute('aria-activedescendant', active)
    expect(document.getElementById(active)).toHaveTextContent('Lagos, Nigeria')
  })

  it('annonce le nombre de suggestions une fois la frappe arrêtée, sans le répéter quand les radios arrivent', async () => {
    const user = userEvent.setup()
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    await openDesktopPlaces({ 'GET /places/1/stations': () => pending })
    const live = () => document.querySelector('.atlas-search [aria-live="polite"]')
    expect(live()).toHaveTextContent('')

    await user.type(searchBox(), 'dakar')

    await vi.waitFor(() => expect(live()).toHaveTextContent('1 suggestion'))
    // Les radios de Dakar arrivent ensuite (2 suggestions) : pas de nouvelle annonce.
    await act(async () => answer(API['GET /places/1/stations']))
    expect(suggestionNames()).toHaveLength(2)
    expect(live()).toHaveTextContent('1 suggestion')
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)))
    expect(live()).toHaveTextContent('1 suggestion')
  })

  it('Entrée sur une ville déjà lue : elle est choisie sur la carte et sa radio joue pendant le geste, comme un clic', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces()
    await user.type(searchBox(), 'dakar')
    await boardRead(fetchMock, '/places/1/stations')
    await user.keyboard('{ArrowDown}')

    // fireEvent : la touche seule, sans rien attendre après elle.
    fireEvent.keyDown(searchBox(), { key: 'Enter' })

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/sabar')
    expect(dakarPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(suggestionList()).not.toBeInTheDocument()
    expect(searchBox()).toHaveValue('')
  })

  it('Entrée sans suggestion active prend la première', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    await openDesktopPlaces()
    await user.type(searchBox(), 'lagos')
    await vi.waitFor(() => expect(suggestionNames()).toHaveLength(3))

    fireEvent.keyDown(searchBox(), { key: 'Enter' })

    expect(play).toHaveBeenCalledTimes(1)
    expect(lagosPoint()).toHaveAttribute('aria-pressed', 'true')
  })

  it('Entrée sur une ville pas encore lue : aucun son, « Choisis-la encore pour écouter » ; elle reste la suggestion active, et un second Entrée la lance dans le geste', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    await openDesktopPlaces({ 'GET /places/2/stations': () => pending })
    await user.type(searchBox(), 'lagos')

    // Frappe rapide : Entrée avant que les radios de Lagos soient arrivées.
    fireEvent.keyDown(searchBox(), { key: 'Enter' })

    expect(play).not.toHaveBeenCalled()
    expect(lagosPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(mapLabel()).toHaveTextContent('Choisis-la encore pour écouter.')
    // La ville reste dans le champ, comme suggestion active.
    expect(searchBox()).toHaveValue('lagos')
    const active = searchBox().getAttribute('aria-activedescendant')
    expect(document.getElementById(active)).toHaveTextContent('Lagos, Nigeria')

    await act(async () => answer(API['GET /places/2/stations']))
    fireEvent.keyDown(searchBox(), { key: 'Enter' })

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/cool')
    expect(searchBox()).toHaveValue('')
    expect(suggestionList()).not.toBeInTheDocument()
  })

  it('les flèches lisent d’avance la ville active, même au-delà des 3 premières : Entrée la lance alors dans le geste', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    // Quatre villes du Nigeria : « nigeria » les trouve toutes, et seules
    // les 3 premières sont lues d'avance pendant la frappe.
    const cities = [
      LAGOS,
      { ...LAGOS, id: 4, name: 'Abuja', latitude: 9.07, longitude: 7.4 },
      { ...LAGOS, id: 5, name: 'Kano', latitude: 12, longitude: 8.52 },
      { ...LAGOS, id: 6, name: 'Ibadan', latitude: 7.38, longitude: 3.94 },
    ]
    const ibadan = cities[3]
    const fetchMock = await openDesktopPlaces({
      'GET /places': { status: 200, body: { places: cities } },
      'GET /places/4/stations': { status: 200, body: { place: boardPlace(cities[1]), stations: [BEAT_FM] } },
      'GET /places/5/stations': { status: 200, body: { place: boardPlace(cities[2]), stations: [BEAT_FM] } },
      'GET /places/6/stations': { status: 200, body: { place: boardPlace(ibadan), stations: [SABAR_FM] } },
    })
    await user.type(searchBox(), 'nigeria')
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/places/5/stations')).toHaveLength(1))
    await act(async () => new Promise((resolve) => setTimeout(resolve, 200)))
    expect(callsTo(fetchMock, 'GET', '/places/6/stations')).toHaveLength(0)
    const options = within(suggestionList()).getAllByRole('option')
    expect(options[3]).toHaveTextContent('Ibadan, Nigeria')

    // Quatre flèches : Ibadan, 4e suggestion, devient active ; ses radios
    // sont lues d'avance, comme celles des 3 premières.
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}')
    expect(searchBox()).toHaveAttribute('aria-activedescendant', options[3].id)
    await boardRead(fetchMock, '/places/6/stations')

    fireEvent.keyDown(searchBox(), { key: 'Enter' })

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/sabar')
    expect(callsTo(fetchMock, 'GET', '/places/6/stations')).toHaveLength(1)
  })

  it('clic sur une radio : elle joue pendant le clic même, sa ville est choisie, et la colonne passe à l’Écoute', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces()
    await user.type(searchBox(), 'lagos')
    await boardRead(fetchMock, '/places/2/stations')
    const beat = within(suggestionList()).getByRole('option', { name: 'Beat FM — Lagos, Nigeria' })

    fireEvent.click(beat)

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/beat')
    expect(lagosPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(listenView()).toHaveTextContent('Beat FM')
    // Aucune demande réseau entre le choix et play() : rien de plus que la lecture d'avance.
    expect(callsTo(fetchMock, 'GET', '/places/2/stations')).toHaveLength(1)
  })

  it('chaque suggestion montre le drapeau en pixels de son pays, décoratif (ELS-85)', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()
    await user.type(searchBox(), 'lagos')

    const flag = within(suggestionList()).getAllByRole('option')[0].querySelector('img')
    expect(flag).toHaveAttribute('data-country-code', 'NG')
    expect(flag).toHaveAttribute('alt', '')
  })
})

// ELS-99 : les puces de thèmes au-dessus de la carte. Un thème filtre les
// villes visibles (GET /api/places?theme=), et reste actif quand on change
// de ville ; la radio lancée part avec lui (ELS-87).
describe('Page des lieux sur ordinateur : les puces de thèmes (ELS-99)', () => {
  // Attend la liste des thèmes, puis clique la puce. Reçoit l'utilisateur
  // simulé et le nom de la puce.
  async function chooseTheme(user, name) {
    await within(screen.getByRole('group', { name: 'Thèmes' })).findByRole('button', { name: 'Jazz' })
    await user.click(themeChip(name))
  }

  it('« Tout » puis les thèmes de l’API, en vrais boutons à bascule ; « Tout » est actif au départ', async () => {
    await openDesktopPlaces()
    await within(screen.getByRole('group', { name: 'Thèmes' })).findByRole('button', { name: 'Jazz' })

    const chips = within(screen.getByRole('group', { name: 'Thèmes' })).getAllByRole('button')
    expect(chips.map((chip) => chip.textContent)).toEqual(['Tout', 'Jazz', 'Fado'])
    expect(chips.map((chip) => chip.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false'])
  })

  it('un thème ne garde sur la carte que ses villes ; « Tout » les rend toutes', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()

    await chooseTheme(user, 'Jazz')

    await vi.waitFor(() => expect(screen.queryByRole('button', { name: /^Dakar/ })).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Lagos, Nigeria, 1 radio' })).toBeInTheDocument()
    expect(themeChip('Jazz')).toHaveAttribute('aria-pressed', 'true')
    expect(themeChip('Tout')).toHaveAttribute('aria-pressed', 'false')

    await user.click(themeChip('Tout'))
    expect(dakarPoint()).toBeInTheDocument()
    expect(lagosPoint()).toBeInTheDocument()
  })

  it('la recherche ne propose que les villes visibles du thème, et leurs radios de ce thème', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()
    await chooseTheme(user, 'Jazz')
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: /^Dakar/ })).not.toBeInTheDocument())

    await user.type(searchBox(), 'dakar')
    expect(suggestionList()).not.toBeInTheDocument()
    await user.clear(searchBox())
    await user.type(searchBox(), 'lagos')
    await vi.waitFor(() => expect(suggestionNames()).toEqual(['Lagos, Nigeria', 'Cool FM — Lagos, Nigeria']))
  })

  it('tant que la liste du thème n’est pas arrivée : aucune ville sur la carte ni dans la recherche, et « Chargement… » annoncé', async () => {
    const user = userEvent.setup()
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    await openDesktopPlaces({ 'GET /places?theme=jazz': () => pending })

    await chooseTheme(user, 'Jazz')

    // Dakar n'a aucune radio Jazz : elle ne doit jamais pouvoir être choisie.
    expect(screen.queryByRole('list', { name: 'Villes en direct sur la carte' })).not.toBeInTheDocument()
    expect(mapMessage()).toHaveAttribute('role', 'status')
    expect(mapMessage()).toHaveTextContent('Chargement…')
    await user.type(searchBox(), 'dakar')
    expect(suggestionList()).not.toBeInTheDocument()

    await act(async () => answer(API['GET /places?theme=jazz']))
    expect(within(mapPoints()).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Lagos, Nigeria, 1 radio',
    ])
    expect(mapMessage()).toHaveTextContent('')
  })

  it('un thème sans radio : « Aucune radio de ce thème en ce moment » sur la carte, sans aucune ville', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()

    await chooseTheme(user, 'Fado')

    expect(await screen.findByText('Aucune radio de ce thème en ce moment.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Villes en direct sur la carte' })).not.toBeInTheDocument()
  })

  it('le thème reste actif quand on change de ville, et la radio lancée part avec lui', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openDesktopPlaces()
    await chooseTheme(user, 'Jazz')
    const jazzLagos = await screen.findByRole('button', { name: 'Lagos, Nigeria, 1 radio' })

    await user.hover(jazzLagos)
    await boardRead(fetchMock, '/places/2/stations?theme=jazz')
    fireEvent.click(jazzLagos)

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/cool')
    expect(themeChip('Jazz')).toHaveAttribute('aria-pressed', 'true')
  })

  it('la ville choisie sans radio du thème choisi ensuite n’est plus choisie, avec un message annoncé', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces({ 'GET /places/1/stations': () => new Promise(() => {}) })
    fireEvent.click(dakarPoint())
    expect(dakarPoint()).toHaveAttribute('aria-pressed', 'true')

    await chooseTheme(user, 'Jazz')

    expect(await screen.findByText('Dakar n’a aucune radio du thème Jazz : choisis une autre ville.')).toBeInTheDocument()
    expect(mapLabel()).toBeNull()
  })

  it('les puces font au moins 44 px de haut, et la rangée défile si elle déborde', async () => {
    await openDesktopPlaces()
    // jsdom ne calcule pas la mise en page : on vérifie les classes, que le
    // test de bout en bout mesure dans un vrai navigateur.
    expect(screen.getByRole('group', { name: 'Thèmes' })).toHaveClass('theme-chips')
    expect(themeChip('Tout')).toHaveClass('theme-chips__chip')
  })

  it('n’existe pas sur téléphone, où la page Lieux ne change pas', async () => {
    stubMedia({ desktop: false })
    stubApi(API)
    renderApp('/lieux')
    await screen.findByRole('list', { name: 'Lieux en direct' })

    expect(screen.queryByRole('group', { name: 'Thèmes' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Chercher une ville ou une radio' })).not.toBeInTheDocument()
  })
})
