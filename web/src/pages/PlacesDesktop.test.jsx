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
import { PlayerProvider } from '../player/PlayerProvider.jsx'
import { MEMBER, callsTo, renderApp, stubApi, stubAudio, stubMedia, theAudio } from '../test-utils.jsx'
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

const themeMenu = () => screen.getByRole('combobox', { name: 'Thème' })
// La vue Écoute de la colonne passeport (ELS-97), qui porte le lecteur.
const listenView = () => screen.getByRole('region', { name: 'En écoute' })
const placeMenu = () => screen.getByRole('combobox', { name: 'Lieu' })
const radioMenu = () => screen.getByRole('combobox', { name: 'Radio' })
const mapPoints = () => screen.getByRole('list', { name: 'Villes en direct sur la carte' })
const lagosPoint = () => screen.getByRole('button', { name: 'Lagos, Nigeria, 2 radios' })
const dakarPoint = () => screen.getByRole('button', { name: 'Dakar, Sénégal, 1 radio' })
// L'étiquette de la ville choisie, sous son point (décorative).
const mapLabel = () => document.querySelector('.map-label')
// La zone annoncée de la carte (« Clique encore pour écouter »).
const mapStatus = () => document.querySelector('.places-map > [role="status"]')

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
  it('un bouton par ville qui a une position, nommé « ville, pays, radios » ; une légende ; les menus restent', async () => {
    await openDesktopPlaces()

    expect(within(mapPoints()).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Dakar, Sénégal, 1 radio',
      'Lagos, Nigeria, 2 radios',
    ])
    // Mexico n'a pas de position : pas de point, mais il reste dans le menu.
    expect(screen.queryByRole('button', { name: /Mexico/ })).not.toBeInTheDocument()
    expect(within(placeMenu()).getByRole('option', { name: 'Mexique — Mexico' })).toBeInTheDocument()
    const legend = screen.getByRole('list', { name: 'Légende de la carte' })
    expect(within(legend).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Ville en direct',
    ])
    // « Déjà tamponnée » : seulement pour un membre connecté, comme les cercles.
    expect(legend).not.toHaveTextContent('Déjà tamponnée')
    // Plus d'ondes animées ni d'antenne (ELS-83) : des cercles en CSS.
    expect(document.querySelector('.map-dot__signal')).toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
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
    expect(placeMenu()).toHaveDisplayValue('Sénégal — Dakar')
    expect(listenView()).toHaveTextContent('Sabar FM')
    // L'étiquette de la ville choisie : son nom, son heure et ses radios.
    expect(mapLabel()).toHaveTextContent('Dakar')
    expect(mapLabel()).toHaveTextContent('21 h 58, 1 radio')
    expect(mapLabel()).not.toHaveTextContent('Clique encore')
  })

  it('clic sur une ville dont les radios ne sont pas encore lues : aucun son ; « Clique encore pour écouter » ; le clic suivant joue', async () => {
    const { play } = stubAudio()
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    await openDesktopPlaces({ 'GET /places/2/stations': () => pending })

    fireEvent.click(lagosPoint())

    expect(play).not.toHaveBeenCalled()
    expect(lagosPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(placeMenu()).toHaveDisplayValue('Nigeria — Lagos')
    expect(mapLabel()).toHaveTextContent('Clique encore pour écouter.')
    expect(mapStatus()).toHaveTextContent('Lagos : clique encore pour écouter.')
    // La colonne est sur la vue Écoute, sans radio lancée.
    expect(screen.getByText('Choisis une ville sur la carte pour l’écouter.')).toBeInTheDocument()

    await act(async () => answer(API['GET /places/2/stations']))
    // Les radios sont arrivées : toujours aucun son, jamais après une attente.
    expect(play).not.toHaveBeenCalled()

    fireEvent.click(lagosPoint())

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/cool')
    expect(mapLabel()).not.toHaveTextContent('Clique encore')
    expect(mapStatus()).toHaveTextContent('')
  })

  it('si les radios de la ville ne peuvent pas être lues : le message d’erreur existant, sans son', async () => {
    const { play } = stubAudio()
    await openDesktopPlaces({ 'GET /places/2/stations': SERVER_ERROR })

    fireEvent.click(lagosPoint())

    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')
    expect(play).not.toHaveBeenCalled()
    expect(mapLabel()).not.toHaveTextContent('Clique encore')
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

  it('choisir un lieu dans le menu le montre choisi sur la carte, sans lancer de son', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    await openDesktopPlaces()

    await user.selectOptions(placeMenu(), 'Sénégal — Dakar')

    expect(dakarPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(mapLabel()).toHaveTextContent('Dakar')
    expect(play).not.toHaveBeenCalled()
  })

  it('avec 200 lieux : 200 options dans le menu, un point par ville, et un seul tirage lu d’avance', async () => {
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
    // Taille de la carte inconnue dans jsdom : aucun regroupement.
    expect(within(mapPoints()).getAllByRole('button')).toHaveLength(201)
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Surprends-moi' })).not.toHaveAttribute('aria-disabled'))
    const urls = fetchMock.mock.calls.map(([url]) => url)
    expect(urls.filter((url) => url === '/api/places/random')).toHaveLength(1)
    expect(urls.filter((url) => /^\/api\/places\/\d+\/stations$/.test(url))).toHaveLength(0)
  })
})

// La vue Écoute de la colonne est-elle affichée ? (sa région « En écoute »)
const isListenViewShown = () => screen.queryByRole('region', { name: 'En écoute' }) !== null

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
    expect(mapLabel()).toHaveTextContent('Clique encore pour écouter.')
    expect(mapStatus()).toHaveTextContent('Lagos : clique encore pour écouter.')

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

    // Depuis le menu « Lieu », Maj+Tab remonte : le premier élément de la
    // carte atteint est la ville active, puis la page sort de la carte.
    placeMenu().focus()
    await user.tab({ shift: true })
    await user.tab({ shift: true })
    expect(document.activeElement.closest('.places-map')).not.toBeNull()
    expect(dakarPoint()).toHaveFocus()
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
    expect(placeMenu()).toHaveDisplayValue('Nigeria — Ikeja')
    expect(screen.queryByRole('list', { name: 'Villes de ce groupe' })).not.toBeInTheDocument()
    expect(groupPoint()).toHaveFocus()
    expect(mapLabel()).toHaveTextContent('Ikeja')
  })

  it('un clic hors de la liste la ferme', async () => {
    const user = userEvent.setup()
    await openWithCloseCities()
    await user.click(groupPoint())

    await user.click(screen.getByRole('heading', { level: 2, name: 'Lieux en direct' }))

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
    expect(within(listenView()).queryByText('Beat FM')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Écouter' }))

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/beat')
    // La vue Écoute de la colonne, avec la radio suivante du lieu (Cool FM).
    expect(listenView()).toHaveTextContent('Beat FM')
    expect(within(listenView()).getByRole('button', { name: 'Radio suivante' })).toBeInTheDocument()
  })
})

// Affiche la carte des lieux d'ordinateur seule, avec le lecteur commun.
// Reçoit les lieux.
function renderPlacesDesktop(places) {
  render(
    <MemoryRouter initialEntries={['/lieux']}>
      <PlayerProvider>
        <PlacesDesktop status="success" places={places} error={null} retry={() => {}} />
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
    // (La vue Écoute qui montre Beat FM et « Radio suivante » est testée
    // avec toute l'application, dans ListenView.test.jsx.)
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

    expect(screen.getByText('Aucune radio n’est en direct pour l’instant.')).toHaveAttribute('role', 'status')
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
    expect(screen.queryByRole('list', { name: 'Villes en direct sur la carte' })).not.toBeInTheDocument()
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
    const dots = within(mapPoints()).getAllByRole('button')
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

    await user.click(dakarPoint())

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

    await user.click(lagosPoint())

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
    await user.click(dakarPoint())
    expect(placeMenuFlag()).toHaveAttribute('data-country-code', 'SN')
  })

  it('l’info-bulle d’un point groupé montre le drapeau de chaque ville devant son nom', async () => {
    const ikeja = { ...LAGOS, id: 4, name: 'Ikeja', latitude: 6.6, longitude: 3.35, stationCount: 1 }
    const accra = {
      ...LAGOS, id: 5, name: 'Accra', countryCode: 'GH', countryName: 'Ghana', latitude: 6.5, longitude: 3.4,
    }
    stubMapSize(1000, 383)
    const user = userEvent.setup()
    stubMedia({ desktop: true, finePointer: true })
    stubApi({ ...API, 'GET /places': { status: 200, body: { places: [DAKAR, LAGOS, ikeja, accra] } } })
    renderApp('/lieux')

    await user.hover(await screen.findByRole('button', { name: '3 villes : Lagos, Ikeja, Accra' }))
    const places = screen.getByRole('tooltip').querySelectorAll('.map-city')
    expect([...places].map((place) => place.querySelector('.map-city__name').textContent)).toEqual([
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
