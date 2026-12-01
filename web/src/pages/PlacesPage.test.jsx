// Tests de l'écran des lieux (maquette 01) : lieux avec heure locale et
// nombre de radios, sans compte ; chargement, erreur et nouvel essai ;
// recherche d'un lieu par son nom ou son pays, sur téléphone (ELS-92).
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { callsTo, flagOf, renderApp, stubApi, stubMedia } from '../test-utils.jsx'

const DAKAR = { id: 1, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar', stationCount: 7 }
const LAGOS = { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos', stationCount: 1 }
const SERVER_ERROR = { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } }

afterEach(() => {
  vi.useRealTimers()
})

describe('Écran des lieux', () => {
  it("les lieux : chaque lieu avec son pays, son heure locale et son nombre de radios", async () => {
    // Horloge fixée : 21 h 58 à Dakar, 22 h 58 à Lagos. shouldAdvanceTime
    // laisse le temps avancer, pour que les promesses de l'écran se règlent.
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-28T21:58:00Z') })
    stubApi({ 'GET /places': { status: 200, body: { places: [DAKAR, LAGOS] } } })
    renderApp('/lieux')

    const list = await screen.findByRole('list', { name: 'Lieux en direct' })
    const dakar = within(list).getByRole('link', { name: /Dakar, Sénégal/ })
    expect(dakar).toHaveAttribute('href', '/lieux/1')
    expect(dakar).toHaveTextContent('21 h 58 · 7 radios en direct')
    expect(within(list).getByRole('link', { name: /Lagos, Nigeria/ })).toHaveTextContent('22 h 58 · 1 radio en direct')
    // Chaque lieu porte le drapeau en pixels de son pays (ELS-78).
    expect(flagOf(dakar)).toBe('SN')
    expect(flagOf(within(list).getByRole('link', { name: /Lagos, Nigeria/ }))).toBe('NG')
    const tabs = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(within(tabs).getByRole('link', { name: 'Lieux' })).toHaveAttribute('aria-current', 'page')
  })

  it('avec environ 200 lieux (ELS-70) : la liste les montre tous, dans l’ordre de l’API (par pays), drapeau ou antenne de repli', async () => {
    const ABUJA = { ...LAGOS, id: 3, name: 'Abuja' }
    // L'API trie par pays en français, puis par nom : la page ne retrie pas.
    const capitals = Array.from({ length: 197 }, (_, index) => ({
      id: 100 + index,
      name: `Capitale ${index}`,
      countryCode: 'ZZ',
      countryName: `Pays ${String(index).padStart(3, '0')}`,
      timezone: 'UTC',
      stationCount: 2,
    }))
    stubApi({ 'GET /places': { status: 200, body: { places: [ABUJA, LAGOS, DAKAR, ...capitals] } } })
    renderApp('/lieux')

    const list = await screen.findByRole('list', { name: 'Lieux en direct' })
    const links = within(list).getAllByRole('link')
    expect(links).toHaveLength(200)
    expect(links.slice(0, 3).map((link) => link.getAttribute('href'))).toEqual(['/lieux/3', '/lieux/2', '/lieux/1'])
    // Un pays sans drapeau en pixels garde l'antenne de repli : jamais de
    // faux drapeau.
    expect(flagOf(links[0])).toBe('NG')
    expect(flagOf(links[3])).toBeNull()
  })

  it("met l'heure locale à jour chaque minute", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-28T21:58:30Z') })
    stubApi({ 'GET /places': { status: 200, body: { places: [DAKAR] } } })
    renderApp('/lieux')

    const dakar = await screen.findByRole('link', { name: /Dakar, Sénégal/ })
    expect(dakar).toHaveTextContent('21 h 58')

    // Asynchrone : on laisse d'abord React lancer ses effets en attente,
    // dont celui qui programme le passage à la minute suivante.
    await act(async () => {})
    // 30 secondes plus tard, la minute change : l'écran suit sans recharger.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(dakar).toHaveTextContent('21 h 59')
  })

  it('annonce le chargement, puis une erreur avec un bouton pour réessayer', async () => {
    const fetchMock = stubApi({ 'GET /places': SERVER_ERROR })
    const user = userEvent.setup()
    renderApp('/lieux')

    expect(screen.getByRole('status')).toHaveTextContent('Chargement…')
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')

    // L'API répond de nouveau : « Réessayer » relance la demande.
    stubApi({ 'GET /places': { status: 200, body: { places: [DAKAR] } } })
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByRole('link', { name: /Dakar, Sénégal/ })).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/places')).toHaveLength(1)
  })

  it('ELS-119 : lieux lents à venir, le message de réveil du serveur après 3 s, qui disparaît à leur arrivée', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let answer
    const places = new Promise((resolve) => {
      answer = resolve
    })
    stubApi({ 'GET /places': () => places })
    renderApp('/lieux')

    expect(screen.getByRole('status')).toHaveTextContent('Chargement…')
    act(() => vi.advanceTimersByTime(3000))
    expect(screen.getByRole('status')).toHaveTextContent('Le serveur se réveille, ça peut prendre jusqu’à une minute…')

    await act(async () => answer({ status: 200, body: { places: [DAKAR] } }))
    expect(await screen.findByRole('link', { name: /Dakar, Sénégal/ })).toBeInTheDocument()
    expect(screen.queryByText(/Le serveur se réveille/)).not.toBeInTheDocument()
  })

  it('ELS-119 : après le message de réveil, une vraie erreur garde son message et « Réessayer »', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let answer
    const places = new Promise((resolve) => {
      answer = resolve
    })
    stubApi({ 'GET /places': () => places })
    renderApp('/lieux')
    act(() => vi.advanceTimersByTime(3000))

    await act(async () => answer(SERVER_ERROR))
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    expect(screen.queryByText(/Le serveur se réveille/)).not.toBeInTheDocument()
  })

  it("dit honnêtement qu'aucun lieu n'est en direct", async () => {
    stubApi({ 'GET /places': { status: 200, body: { places: [] } } })
    renderApp('/lieux')

    expect(await screen.findByText("Aucun lieu n'a de radio en direct pour l'instant.")).toBeInTheDocument()
  })
})

describe('Écran des lieux : chercher un lieu (ELS-92)', () => {
  const BOGOTA = { id: 3, name: 'Bogotá', countryCode: 'CO', countryName: 'Colombie', timezone: 'America/Bogota', stationCount: 4 }
  const ALL = [BOGOTA, LAGOS, DAKAR]

  // Ouvre la page des lieux sur téléphone et attend la liste. Renvoie
  // l'utilisateur simulé, le champ de recherche et la liste.
  async function openPlaces() {
    stubApi({ 'GET /places': { status: 200, body: { places: ALL } } })
    const user = userEvent.setup()
    renderApp('/lieux')
    const list = await screen.findByRole('list', { name: 'Lieux en direct' })
    const search = screen.getByRole('searchbox', { name: 'Chercher un lieu' })
    return { user, search, list }
  }

  // Les noms des lieux affichés, dans l'ordre.
  function shownPlaces() {
    const list = screen.queryByRole('list', { name: 'Lieux en direct' })
    return list ? within(list).getAllByRole('link').map((link) => link.textContent) : []
  }

  it('champ vide : la liste complète, sans bouton d’effacement', async () => {
    const { search } = await openPlaces()
    expect(search).toHaveValue('')
    expect(shownPlaces()).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'Effacer la recherche' })).not.toBeInTheDocument()
  })

  it('filtre à chaque lettre, sur le nom du lieu, sans majuscules ni accents', async () => {
    const { user, search } = await openPlaces()

    await user.type(search, 'DAK')
    expect(shownPlaces()).toEqual([expect.stringMatching(/^Dakar, Sénégal/)])

    await user.clear(search)
    await user.type(search, 'bogota')
    expect(shownPlaces()).toEqual([expect.stringMatching(/^Bogotá, Colombie/)])
  })

  it('trouve un lieu par le nom de son pays en français', async () => {
    const { user, search } = await openPlaces()
    await user.type(search, 'senegal')
    const dakar = screen.getByRole('link', { name: /Dakar, Sénégal/ })
    expect(dakar).toHaveAttribute('href', '/lieux/1')
    expect(shownPlaces()).toHaveLength(1)
  })

  it('annonce le nombre de résultats aux lecteurs d’écran', async () => {
    const { user, search } = await openPlaces()
    const count = screen.getByRole('status')
    // Zone annoncée poliment : le lecteur d'écran finit sa phrase d'abord.
    expect(count).toHaveAttribute('aria-live', 'polite')

    await user.type(search, 'a')
    expect(count).toHaveTextContent('3 lieux trouvés')
    await user.type(search, 'gos')
    expect(count).toHaveTextContent('1 lieu trouvé')
    await user.type(search, 'x')
    expect(count).toHaveTextContent('Aucun lieu trouvé')
  })

  it('aucun résultat : un message clair et un bouton qui vide le champ', async () => {
    const { user, search } = await openPlaces()
    await user.type(search, 'tokyo')

    expect(screen.queryByRole('list', { name: 'Lieux en direct' })).not.toBeInTheDocument()
    expect(screen.getByText('Aucun lieu ne correspond à « tokyo ».')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Voir tous les lieux' }))
    expect(search).toHaveValue('')
    expect(search).toHaveFocus()
    expect(shownPlaces()).toHaveLength(3)
  })

  it('le bouton d’effacement vide le champ et rend le focus au champ', async () => {
    const { user, search } = await openPlaces()
    await user.type(search, 'lag')
    expect(shownPlaces()).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Effacer la recherche' }))
    expect(search).toHaveValue('')
    expect(search).toHaveFocus()
    expect(shownPlaces()).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'Effacer la recherche' })).not.toBeInTheDocument()
  })

  it('aucune nouvelle demande à l’API pendant la recherche', async () => {
    const fetchMock = stubApi({ 'GET /places': { status: 200, body: { places: ALL } } })
    const user = userEvent.setup()
    renderApp('/lieux')
    await screen.findByRole('list', { name: 'Lieux en direct' })

    await user.type(screen.getByRole('searchbox', { name: 'Chercher un lieu' }), 'dakar')
    expect(callsTo(fetchMock, 'GET', '/places')).toHaveLength(1)
  })

  it('pas de champ quand aucun lieu n’est en direct', async () => {
    stubApi({ 'GET /places': { status: 200, body: { places: [] } } })
    renderApp('/lieux')
    await screen.findByText("Aucun lieu n'a de radio en direct pour l'instant.")
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })

  it('sur ordinateur, pas ce champ : la recherche au-dessus de la carte le remplace (ELS-99)', async () => {
    stubMedia({ desktop: true })
    stubApi({ 'GET /places': { status: 200, body: { places: ALL } } })
    renderApp('/lieux')
    expect(await screen.findByRole('combobox', { name: 'Chercher une ville ou une radio' })).toBeInTheDocument()
    expect(screen.queryByRole('searchbox', { name: 'Chercher un lieu' })).not.toBeInTheDocument()
  })
})
