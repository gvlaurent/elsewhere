// Tests de la page des lieux sur ordinateur (ELS-80, ADR-0017) : la carte
// du monde avec une antenne par lieu, et la barre « Lieux en direct » sous
// elle (menu « Lieu », menu « Radio », « Écouter », « Surprends-moi » et le
// lien vers le tableau du direct). Changer d'option ne lance jamais le son :
// seuls « Écouter » et « Surprends-moi » le lancent, au clic.
// Sur téléphone, la page ne change pas (voir aussi PlacesPage.test.jsx).
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MiniPlayer } from '../components/MiniPlayer.jsx'
import { PlayerProvider } from '../player/PlayerProvider.jsx'
import { renderApp, stubApi, stubAudio, stubMedia, theAudio } from '../test-utils.jsx'
import { PlacesDesktop } from './PlacesDesktop.jsx'

const DAKAR = {
  id: 1, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar',
  latitude: 14.69, longitude: -17.44, stationCount: 1,
}
const LAGOS = {
  id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  latitude: 6.45, longitude: 3.39, stationCount: 2,
}
// Un lieu sans position : il est dans le menu, mais n'a pas d'antenne.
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

const API = {
  'GET /places': { status: 200, body: { places: [DAKAR, LAGOS, MEXICO] } },
  'GET /places/1/stations': { status: 200, body: { place: boardPlace(DAKAR), stations: [SABAR_FM] } },
  'GET /places/2/stations': { status: 200, body: { place: boardPlace(LAGOS), stations: [COOL_FM, BEAT_FM] } },
  'GET /places/3/stations': { status: 200, body: { place: boardPlace(MEXICO), stations: [] } },
}

// Ouvre la page des lieux en version ordinateur (64rem de large, souris).
// Reçoit les réponses de l'API à changer ; renvoie le faux fetch.
async function openDesktopPlaces(overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi({ ...API, ...overrides })
  renderApp('/lieux')
  await screen.findByRole('button', { name: 'Choisir Lagos, Nigeria' })
  return fetchMock
}

const placeMenu = () => screen.getByRole('combobox', { name: 'Lieu' })
const radioMenu = () => screen.getByRole('combobox', { name: 'Radio' })

afterEach(() => {
  vi.useRealTimers()
})

describe('Page des lieux sur ordinateur : la carte et ses antennes', () => {
  it('une antenne-bouton par lieu qui a une position ; la liste en cartes laisse place aux menus', async () => {
    await openDesktopPlaces()

    const antennas = screen.getByRole('list', { name: 'Lieux sur la carte' })
    expect(within(antennas).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Choisir Dakar, Sénégal',
      'Choisir Lagos, Nigeria',
    ])
    // Mexico n'a pas de position : pas d'antenne, mais il reste dans le menu.
    expect(screen.queryByRole('button', { name: /Mexico/ })).not.toBeInTheDocument()
    expect(within(placeMenu()).getByRole('option', { name: 'Mexico, Mexique' })).toBeInTheDocument()
    // La liste en cartes du téléphone n'est pas là.
    expect(screen.queryByRole('link', { name: /Dakar, Sénégal/ })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
    // Le titre de la page reste « Elsewhere » pour un lecteur d'écran.
    expect(screen.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeInTheDocument()
  })

  it('la bulle du lieu (nom, heure locale) s’ouvre au focus clavier et au survol, et se ferme avec Échap', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-28T21:58:00Z') })
    const user = userEvent.setup()
    await openDesktopPlaces()
    const lagos = screen.getByRole('button', { name: 'Choisir Lagos, Nigeria' })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    // Au clavier : le focus arrive sur l'antenne.
    act(() => lagos.focus())
    const tip = screen.getByRole('tooltip')
    expect(tip).toHaveTextContent('Lagos, Nigeria')
    expect(tip).toHaveTextContent('22 h 58 · 2 radios en direct')
    // L'heure et le nombre de radios sont aussi lus avec le bouton.
    expect(lagos).toHaveAccessibleDescription('22 h 58 · 2 radios en direct')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    // À la souris.
    await user.hover(screen.getByRole('button', { name: 'Choisir Dakar, Sénégal' }))
    expect(screen.getByRole('tooltip')).toHaveTextContent('Dakar, Sénégal')
    await user.unhover(screen.getByRole('button', { name: 'Choisir Dakar, Sénégal' }))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('cliquer sur une antenne choisit le lieu dans le menu, le met en valeur et donne le focus au menu « Radio »', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces()
    const lagos = screen.getByRole('button', { name: 'Choisir Lagos, Nigeria' })
    expect(lagos).toHaveAttribute('aria-pressed', 'false')

    await user.click(lagos)

    expect(placeMenu()).toHaveDisplayValue('Lagos, Nigeria')
    expect(lagos).toHaveAttribute('aria-pressed', 'true')
    expect(radioMenu()).toHaveFocus()
    // La page n'a pas changé d'adresse : on est toujours sur les lieux.
    expect(screen.getByRole('heading', { level: 2, name: 'Lieux en direct' })).toBeInTheDocument()
    expect(await within(radioMenu()).findByRole('option', { name: 'Cool FM — Fela Kuti - Zombie' })).toBeInTheDocument()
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

    await user.selectOptions(placeMenu(), 'Lagos, Nigeria')

    const options = await within(radioMenu()).findAllByRole('option')
    // Cool FM a un titre récent ; Beat FM n'en a pas : son nom seul.
    expect(options.map((option) => option.textContent)).toEqual(['Cool FM — Fela Kuti - Zombie', 'Beat FM'])
    expect(radioMenu()).toBeEnabled()
    expect(radioMenu()).toHaveDisplayValue('Cool FM — Fela Kuti - Zombie')
    expect(screen.getByRole('link', { name: 'Voir tout le direct de Lagos' })).toHaveAttribute('href', '/lieux/2')
  })

  it('annonce le chargement des radios du lieu', async () => {
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    const user = userEvent.setup()
    await openDesktopPlaces({ 'GET /places/2/stations': () => pending })

    await user.selectOptions(placeMenu(), 'Lagos, Nigeria')

    expect(radioMenu()).toHaveDisplayValue('Chargement des radios…')
    expect(screen.getByRole('button', { name: 'Écouter' })).toBeDisabled()
    await act(async () => answer(API['GET /places/2/stations']))
    expect(radioMenu()).toHaveDisplayValue('Cool FM — Fela Kuti - Zombie')
  })

  it('en cas d’erreur : un message clair et « Réessayer »', async () => {
    const user = userEvent.setup()
    await openDesktopPlaces({ 'GET /places/2/stations': SERVER_ERROR })

    await user.selectOptions(placeMenu(), 'Lagos, Nigeria')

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

    await user.selectOptions(placeMenu(), 'Mexico, Mexique')

    expect(await within(radioMenu()).findByRole('option', { name: 'Aucune radio en direct ici' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Écouter' })).toBeDisabled()
  })

  it('changer d’option ne lance pas le son ; « Écouter » lance la radio choisie dans le lecteur commun', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    await openDesktopPlaces()

    // Au clavier, les flèches changent l'option une à une : aucun son.
    await user.selectOptions(placeMenu(), 'Lagos, Nigeria')
    await within(radioMenu()).findByRole('option', { name: 'Beat FM' })
    await user.selectOptions(radioMenu(), 'Beat FM')
    fireEvent.keyDown(radioMenu(), { key: 'ArrowUp' })
    expect(play).not.toHaveBeenCalled()
    expect(screen.queryByRole('region', { name: 'Mini-lecteur' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Écouter' }))

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/beat')
    // La barre de lecture, avec la radio suivante du lieu (Cool FM).
    const bar = screen.getByRole('region', { name: 'Mini-lecteur' })
    expect(bar).toHaveTextContent('Beat FM')
    expect(within(bar).getByRole('button', { name: 'Radio suivante' })).toBeInTheDocument()
  })
})

// Affiche la page des lieux d'ordinateur seule, avec le lecteur commun et
// sa barre de lecture, et une fonction de tirage choisie par le test (le
// paramètre random du composant). Reçoit les lieux et les nombres que le
// tirage doit renvoyer, dans l'ordre ; renvoie la fonction de tirage
// simulée, pour vérifier ses appels.
function renderPlacesDesktop(places, draws) {
  const random = vi.fn()
  draws.forEach((value) => random.mockReturnValueOnce(value))
  render(
    <MemoryRouter initialEntries={['/lieux']}>
      <PlayerProvider>
        <PlacesDesktop status="success" places={places} error={null} retry={() => {}} random={random} />
        <MiniPlayer />
      </PlayerProvider>
    </MemoryRouter>,
  )
  return random
}

const surpriseButton = () => screen.getByRole('button', { name: 'Surprends-moi' })

describe('Page des lieux sur ordinateur : « Surprends-moi »', () => {
  it('lit d’avance les radios des lieux : le bouton attend, avec la raison écrite', async () => {
    let answer
    const pending = new Promise((resolve) => {
      answer = resolve
    })
    stubApi({ ...API, 'GET /places/2/stations': () => pending })
    renderPlacesDesktop([DAKAR, LAGOS], [])

    expect(surpriseButton()).toHaveAttribute('aria-disabled', 'true')
    expect(surpriseButton()).toHaveAccessibleDescription('Préparation du tirage…')

    await act(async () => answer(API['GET /places/2/stations']))
    expect(surpriseButton()).not.toHaveAttribute('aria-disabled')
  })

  it('tire un lieu, puis une radio, et lance l’écoute pendant le clic même, sans attente', async () => {
    const { play } = stubAudio()
    stubApi(API)
    // Tirage simulé : 0,5 parmi [Dakar, Lagos] donne Lagos (le deuxième),
    // puis 0,9 parmi [Cool FM, Beat FM] donne Beat FM.
    const random = renderPlacesDesktop([DAKAR, LAGOS], [0.5, 0.9])
    await vi.waitFor(() => expect(surpriseButton()).not.toHaveAttribute('aria-disabled'))

    // fireEvent est synchrone : aucune promesse ne se règle entre le clic
    // et la vérification. Safari exige que play() parte dans le geste.
    fireEvent.click(surpriseButton())
    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/beat')
    expect(random).toHaveBeenCalledTimes(2)

    expect(placeMenu()).toHaveDisplayValue('Lagos, Nigeria')
    expect(await screen.findByRole('region', { name: 'Mini-lecteur' })).toHaveTextContent('Beat FM')
    await within(radioMenu()).findByRole('option', { name: 'Beat FM' })
    expect(radioMenu()).toHaveDisplayValue('Beat FM')
  })

  it('sans aucune radio en direct, le dit au lieu de lancer quoi que ce soit', async () => {
    const { play } = stubAudio()
    stubApi(API)
    renderPlacesDesktop([], [0.3])

    fireEvent.click(surpriseButton())

    expect(screen.getByRole('status')).toHaveTextContent('Aucune radio n’est en direct pour l’instant.')
    expect(play).not.toHaveBeenCalled()
  })

  it('si les radios des lieux n’ont pas pu être lues, le bouton reste en attente et le dit', async () => {
    const { play } = stubAudio()
    stubApi({ ...API, 'GET /places/1/stations': SERVER_ERROR, 'GET /places/2/stations': SERVER_ERROR })
    renderPlacesDesktop([DAKAR, LAGOS], [0.5, 0.5])

    expect(await screen.findByText('Impossible de lire les radios des lieux. Rechargez la page pour réessayer.')).toBeInTheDocument()
    expect(surpriseButton()).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(surpriseButton())
    expect(play).not.toHaveBeenCalled()
  })

  it('n’existe pas sur téléphone, où la page ne change pas', async () => {
    stubApi(API)
    renderApp('/lieux')

    expect(await screen.findByRole('list', { name: 'Lieux en direct' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Surprends-moi' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Choisir/ })).not.toBeInTheDocument()
  })
})
