// Tests du passeport fermé de l'ordinateur (ELS-101) : à l'ouverture par
// « / », la carte est déjà là, avec la ville suggérée sélectionnée, et la
// colonne montre la couverture du passeport. Le premier clic, sur le
// bouton « Écouter <Ville>, <heure> » ou sur une ville de la carte, lance
// une radio pendant le geste, ferme la couverture et montre la vue Écoute.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.jsx'
import { AuthProvider } from '../auth/AuthProvider.jsx'
import { SECOND_CLICK_HINT } from '../map/map-text.js'
import {
  callsTo, MEMBER, renderApp, renderAppInBrowser, stubApi, stubAudio, stubMedia, theAudio,
} from '../test-utils.jsx'

// 1er décembre 2026, 09 h 24 à Greenwich : 18 h 24 à Séoul (le soir),
// 10 h 24 à Lagos (pas le soir).
const NOW = new Date('2026-12-01T09:24:00Z')

const SEOUL = {
  id: 1, name: 'Séoul', countryCode: 'KR', countryName: 'Corée du Sud', timezone: 'Asia/Seoul',
  latitude: 37.57, longitude: 126.98, stationCount: 2,
}
const LAGOS = {
  id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  latitude: 6.45, longitude: 3.39, stationCount: 1,
}
const placeOf = ({ id, name, countryCode, countryName, timezone }) => ({ id, name, countryCode, countryName, timezone })
// Séoul : la première radio ne transmet pas ses titres, la seconde oui.
const ARIRANG = { id: 11, name: 'Arirang', streamUrl: 'https://flux.example/arirang', homepageUrl: null, givesTitles: false, title: null }
const TBS = { id: 12, name: 'TBS eFM', streamUrl: 'https://flux.example/tbs', homepageUrl: null, givesTitles: true, title: null }
const COOL_FM = { id: 21, name: 'Cool FM', streamUrl: 'https://flux.example/cool', homepageUrl: null, givesTitles: null, title: null }

const API = {
  'GET /themes': { status: 200, body: { themes: [] } },
  'GET /places': { status: 200, body: { places: [SEOUL, LAGOS] } },
  'GET /places/1/stations': { status: 200, body: { place: placeOf(SEOUL), stations: [ARIRANG, TBS] } },
  'GET /places/2/stations': { status: 200, body: { place: placeOf(LAGOS), stations: [COOL_FM] } },
  'GET /places/random': { status: 200, body: { place: placeOf(LAGOS), stations: [COOL_FM], stationId: 21 } },
  'GET /stations/11/now-playing': { status: 200, body: { stationId: 11, title: null, readAt: null } },
  'GET /stations/12/now-playing': { status: 200, body: { stationId: 12, title: null, readAt: null } },
  'GET /stations/21/now-playing': { status: 200, body: { stationId: 21, title: null, readAt: null } },
  'GET /passport': { status: 200, body: { countries: [] } },
  'GET /moments': { status: 200, body: { moments: [] } },
}
const CONNECTED = { 'GET /auth/me': { status: 200, body: { user: MEMBER } } }

const LISTEN_SEOUL = { name: 'Écouter Séoul, 18 h 24' }

// Ouvre une adresse en version ordinateur. Reçoit l'adresse et les
// réponses de l'API à changer ; renvoie le faux fetch.
function openDesktop(path, overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi({ ...API, ...overrides })
  renderApp(path)
  return fetchMock
}

const column = () => screen.getByRole('region', { name: 'Passeport' })
const map = () => screen.getByRole('region', { name: 'Carte des lieux' })
const cityOnMap = (name) => within(map()).findByRole('button', { name: new RegExp(`^${name},`) })

beforeEach(() => {
  // Seule l'horloge (Date) est figée : les minuteries restent réelles, pour
  // que les attentes de Testing Library marchent.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
  sessionStorage.clear()
})

describe('Ordinateur : le passeport fermé à l’entrée', () => {
  it('montre la couverture dans la colonne, la carte à côté, sans aucun son', async () => {
    const { play } = stubAudio()
    openDesktop('/')

    const cover = column()
    expect(within(cover).getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeInTheDocument()
    expect(within(cover).getByText('Écoute ce qui passe ailleurs, maintenant. Sans compte.')).toBeInTheDocument()
    expect(within(cover).getByText('ou touche une ville sur la carte')).toBeInTheDocument()
    // La carte est déjà là, avec sa recherche.
    expect(await cityOnMap('Lagos')).toBeInTheDocument()
    expect(within(map()).getByRole('combobox', { name: 'Chercher une ville ou une radio' })).toBeInTheDocument()
    // Pas encore la vue Écoute ni l'en-tête de la colonne.
    expect(within(cover).queryByRole('region', { name: 'En écoute' })).not.toBeInTheDocument()
    expect(within(cover).queryByRole('link', { name: 'Me connecter' })).not.toBeInTheDocument()
    expect(await within(cover).findByRole('button', LISTEN_SEOUL)).toBeInTheDocument()
    expect(play).not.toHaveBeenCalled()
  })

  it('un seul titre de niveau 1 : « Elsewhere », dans la couverture ; l’emblème est décoratif', async () => {
    stubAudio()
    openDesktop('/')
    await within(column()).findByRole('button', LISTEN_SEOUL)

    const title = within(column()).getByRole('heading', { level: 1, name: 'Elsewhere' })
    expect(screen.getAllByRole('heading', { level: 1 })).toEqual([title])
    expect(column().querySelector('svg.closed-passport__emblem')).toHaveAttribute('aria-hidden', 'true')
  })

  it('pendant la recherche de la ville, un message annoncé, sans bouton ni texte inventé', async () => {
    stubAudio()
    let answerSeoul
    openDesktop('/', {
      'GET /places/1/stations': () => new Promise((resolve) => (answerSeoul = resolve)),
    })

    const status = await within(column()).findByText('On cherche une ville où c’est le soir…')
    // La lecture de Séoul est partie, sans réponse encore.
    await waitFor(() => expect(answerSeoul).toBeTypeOf('function'))
    expect(status.closest('[aria-live="polite"]')).not.toBeNull()
    expect(within(column()).queryByRole('button', { name: /^Écouter/ })).not.toBeInTheDocument()

    answerSeoul(API['GET /places/1/stations'])
    expect(await within(column()).findByRole('button', LISTEN_SEOUL)).toBeInTheDocument()
    expect(within(column()).queryByText('On cherche une ville où c’est le soir…')).not.toBeInTheDocument()
  })

  it('la ville suggérée est sélectionnée sur la carte, par le même état que la carte', async () => {
    stubAudio()
    openDesktop('/')
    await within(column()).findByRole('button', LISTEN_SEOUL)

    expect(await cityOnMap('Séoul')).toHaveAttribute('aria-pressed', 'true')
    expect(await cityOnMap('Lagos')).toHaveAttribute('aria-pressed', 'false')
  })

  it('la recherche ne tourne qu’une fois : la ville du bouton est celle sélectionnée sur la carte', async () => {
    stubAudio()
    // Deux villes du soir : Séoul et Tokyo. Les tirages alternent : si la
    // recherche repartait à un nouvel affichage, elle choisirait l'autre.
    const TOKYO = { ...SEOUL, id: 3, name: 'Tokyo', countryCode: 'JP', countryName: 'Japon', timezone: 'Asia/Tokyo', latitude: 35.68, longitude: 139.69 }
    const draws = [0, 0.9999]
    let call = 0
    vi.spyOn(Math, 'random').mockImplementation(() => draws[call++ % 2])
    const fetchMock = openDesktop('/', {
      'GET /places': { status: 200, body: { places: [SEOUL, LAGOS, TOKYO] } },
      'GET /places/3/stations': { status: 200, body: { place: placeOf(TOKYO), stations: [{ ...TBS, id: 31 }] } },
    })

    const button = await within(column()).findByRole('button', { name: /^Écouter (Séoul|Tokyo), 18 h 24$/ })
    const city = button.textContent.includes('Séoul') ? 'Séoul' : 'Tokyo'
    const other = city === 'Séoul' ? 'Tokyo' : 'Séoul'
    expect(await cityOnMap(city)).toHaveAttribute('aria-pressed', 'true')
    expect(await cityOnMap(other)).toHaveAttribute('aria-pressed', 'false')
    // Une seule ville du soir lue : la première du tirage avait une radio à titres.
    const reads = callsTo(fetchMock, 'GET', '/places/1/stations').length + callsTo(fetchMock, 'GET', '/places/3/stations').length
    expect(reads).toBe(1)
  })

  it('le bouton lance, en un seul clic, la radio de Séoul qui transmet ses titres, puis montre la vue Écoute', async () => {
    const { play } = stubAudio()
    const fetchMock = openDesktop('/')
    const user = userEvent.setup()

    await user.click(await within(column()).findByRole('button', LISTEN_SEOUL))

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio().src).toBe(TBS.streamUrl)
    // La couverture est fermée : la colonne montre la vue Écoute, avec son
    // en-tête, et le focus est sur son premier contrôle visible, le bouton
    // lecture/pause (le titre « En écoute » est masqué à l'écran : un
    // contour posé sur lui ne se verrait pas).
    const listen = await within(column()).findByRole('region', { name: 'En écoute' })
    await waitFor(() => expect(within(listen).getByRole('button', { name: /^(Écouter|Mettre en pause) TBS eFM$/ })).toHaveFocus())
    expect(within(column()).getByRole('link', { name: 'Me connecter' })).toBeInTheDocument()
    expect(within(column()).queryByRole('heading', { name: 'Elsewhere' })).not.toBeInTheDocument()
    // Le tableau de Séoul n'a été lu qu'une fois : par le cache commun.
    expect(callsTo(fetchMock, 'GET', '/places/1/stations')).toHaveLength(1)
  })

  it('cliquer une ville de la carte la lance aussi et ferme la couverture', async () => {
    const { play } = stubAudio()
    openDesktop('/')
    const user = userEvent.setup()
    await within(column()).findByRole('button', LISTEN_SEOUL)

    // Lagos n'est pas encore lue : le premier clic la choisit sans son
    // (règle d'ELS-98), la couverture reste ; le second joue.
    await user.click(await cityOnMap('Lagos'))
    expect(play).not.toHaveBeenCalled()
    expect(within(column()).getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeInTheDocument()
    await waitFor(() => expect(within(map()).getByText(SECOND_CLICK_HINT)).toBeInTheDocument())
    await waitFor(async () => {
      await user.click(await cityOnMap('Lagos'))
      expect(play).toHaveBeenCalledTimes(1)
    })

    expect(theAudio().src).toBe(COOL_FM.streamUrl)
    const listen = await within(column()).findByRole('region', { name: 'En écoute' })
    await waitFor(() => expect(within(listen).getByRole('button', { name: /^(Écouter|Mettre en pause) Cool FM$/ })).toHaveFocus())
  })

  it('si l’API ne répond pas, pas de bouton, mais une ville de la carte marche toujours', async () => {
    const { play } = stubAudio()
    const broken = { status: 500, body: { error: { message: 'Erreur interne', details: [] } } }
    // Le tirage de secours prend la première ville avec une radio : Séoul,
    // illisible elle aussi.
    vi.spyOn(Math, 'random').mockReturnValue(0)
    openDesktop('/', { 'GET /places/1/stations': broken })
    const user = userEvent.setup()

    await waitFor(() =>
      expect(within(column()).queryByText('On cherche une ville où c’est le soir…')).not.toBeInTheDocument(),
    )
    expect(within(column()).queryByRole('button', { name: /^Écouter/ })).not.toBeInTheDocument()
    expect(within(column()).getByText('ou touche une ville sur la carte')).toBeInTheDocument()

    await waitFor(async () => {
      await user.click(await cityOnMap('Lagos'))
      expect(play).toHaveBeenCalledTimes(1)
    })
    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
  })

  it('si le tableau de la ville trouvée ne revient pas, ni bouton ni « On cherche… » : la consigne reste', async () => {
    stubAudio()
    // Séoul est lue une fois (la recherche la trouve), puis sa relecture
    // échoue : le cache a expiré, couverture restée ouverte plus de 5 minutes.
    let seoulReads = 0
    const broken = { status: 500, body: { error: { message: 'Erreur interne', details: [] } } }
    openDesktop('/', {
      'GET /places/1/stations': () => (seoulReads++ === 0 ? API['GET /places/1/stations'] : broken),
    })
    const user = userEvent.setup()
    await within(column()).findByRole('button', LISTEN_SEOUL)

    // Six minutes plus tard, un geste redessine la couverture (un clic sur
    // Lagos, pas encore lue : sans son) : le tableau de Séoul a expiré.
    vi.setSystemTime(new Date(NOW.getTime() + 6 * 60_000))
    await user.click(await cityOnMap('Lagos'))

    await waitFor(() => expect(seoulReads).toBe(2))
    await waitFor(() => expect(within(column()).queryByRole('button', { name: /^Écouter/ })).not.toBeInTheDocument())
    expect(within(column()).queryByText('On cherche une ville où c’est le soir…')).not.toBeInTheDocument()
    expect(within(column()).getByText('ou touche une ville sur la carte')).toBeInTheDocument()
  })

  it('aucune ville du soir : une ville avec une radio, au hasard', async () => {
    stubAudio()
    // 15 h 00 à Greenwich : minuit à Séoul, 16 h 00 à Lagos.
    vi.setSystemTime(new Date('2026-12-01T15:00:00Z'))
    vi.spyOn(Math, 'random').mockReturnValue(0.9)
    openDesktop('/')

    // 0,9 × 2 villes → la seconde, Lagos ; sa seule radio.
    expect(await within(column()).findByRole('button', { name: 'Écouter Lagos, 16 h 00' })).toBeInTheDocument()
  })

  it('l’adresse reste « / » tant qu’aucune radio n’a joué : un rechargement remontre la couverture', async () => {
    stubAudio()
    stubMedia({ desktop: true, finePointer: true })
    stubApi(API)
    const first = renderAppInBrowser('/')
    await within(column()).findByRole('button', LISTEN_SEOUL)
    expect(window.location.pathname).toBe('/')
    first.unmount()

    // Rechargement de la page sur « / » : nouvelle ouverture, la couverture revient.
    renderAppInBrowser(window.location.pathname)
    expect(await within(column()).findByRole('button', LISTEN_SEOUL)).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
  })

  it('au premier son, l’adresse passe à /lieux en remplaçant « / » : le retour ne ramène pas à la couverture', async () => {
    stubAudio()
    stubMedia({ desktop: true, finePointer: true })
    stubApi(API)
    renderAppInBrowser('/')
    const user = userEvent.setup()
    const entries = window.history.length

    await user.click(await within(column()).findByRole('button', LISTEN_SEOUL))

    await waitFor(() => expect(window.location.pathname).toBe('/lieux'))
    // replace : aucune entrée ajoutée, « / » n'est plus dans l'historique.
    expect(window.history.length).toBe(entries)
    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
  })

  it('au premier son par la carte aussi, /lieux remplace « / »', async () => {
    const { play } = stubAudio()
    stubMedia({ desktop: true, finePointer: true })
    stubApi(API)
    renderAppInBrowser('/')
    const user = userEvent.setup()
    const entries = window.history.length
    await within(column()).findByRole('button', LISTEN_SEOUL)

    // Séoul est déjà lue : un seul clic sur la carte joue.
    await user.click(await cityOnMap('Séoul'))
    expect(play).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(window.location.pathname).toBe('/lieux'))
    expect(window.history.length).toBe(entries)
  })

  it('ELS-80 : la couverture revient à chaque ouverture par « / », même déjà vue dans la séance', async () => {
    stubAudio()
    stubMedia({ desktop: true, finePointer: true })
    stubApi(API)
    const first = renderApp('/')
    await within(column()).findByRole('heading', { level: 1, name: 'Elsewhere' })
    first.unmount()

    // Notée vue : une fenêtre rétrécie en téléphone ne remontre pas l'antenne.
    expect(sessionStorage.getItem('elsewhere.entrySeen')).toBe('1')
    renderApp('/')
    expect(await within(column()).findByRole('heading', { level: 1, name: 'Elsewhere' })).toBeInTheDocument()
  })

  it.each([
    ['/lieux', () => within(column()).getByRole('region', { name: 'En écoute' }), null],
    ['/passeport', () => within(column()).getByRole('heading', { level: 1, name: 'Passeport' }), CONNECTED],
    ['/moments', () => within(column()).getByRole('heading', { level: 1, name: 'Mes moments' }), CONNECTED],
    ['/compte', () => within(column()).getByRole('heading', { level: 1, name: 'Mon compte' }), CONNECTED],
    ['/lieux/2', () => within(column()).getByRole('region', { name: 'En écoute' }), null],
  ])('une adresse directe (%s) ouvre sa vue, jamais la couverture', async (path, view, overrides) => {
    stubAudio()
    const fetchMock = openDesktop(path, overrides ?? {})

    // La vue peut passer par un état de chargement : on attend la sienne.
    await waitFor(() => expect(view()).toBeInTheDocument())
    expect(within(column()).queryByRole('heading', { name: 'Elsewhere' })).not.toBeInTheDocument()
    expect(within(column()).queryByText('ou touche une ville sur la carte')).not.toBeInTheDocument()
    // Aucune ville n'est cherchée : pas de lecture de Séoul pour rien.
    expect(callsTo(fetchMock, 'GET', '/places/1/stations')).toHaveLength(0)
  })

  it('pas de couverture au retour à « / » depuis un autre écran (retour d’une connexion)', async () => {
    stubAudio()
    stubMedia({ desktop: true, finePointer: true })
    stubApi(API)
    render(
      <MemoryRouter initialEntries={['/connexion', '/']} initialIndex={1}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(within(column()).queryByRole('heading', { name: 'Elsewhere' })).not.toBeInTheDocument()
  })
})
