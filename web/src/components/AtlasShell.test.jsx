// Tests de la coquille d'ordinateur de la refonte Atlas (ELS-97) : la carte
// à gauche, la colonne passeport à droite avec son en-tête, ses cinq vues
// (une seule à la fois, choisie par l'adresse) et son mini-lecteur. Le son
// continue d'une vue à l'autre et d'une largeur de fenêtre à l'autre : le
// même élément audio, sans nouveau play(). Sur téléphone, rien ne change
// (voir Layout.test.jsx et MiniPlayer.test.jsx, inchangés).
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MEMBER, renderApp, renderAppInBrowser, stubApi, stubAudio, stubMedia, theAudio,
} from '../test-utils.jsx'

const LAGOS = {
  id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  latitude: 6.45, longitude: 3.39, stationCount: 2,
}
const LAGOS_PLACE = { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos' }
const COOL_FM = { id: 21, name: 'Cool FM', streamUrl: 'https://flux.example/cool', homepageUrl: null, title: null }
const BEAT_FM = { id: 22, name: 'Beat FM', streamUrl: 'https://flux.example/beat', homepageUrl: null, title: null }

const API = {
  'GET /themes': { status: 200, body: { themes: [] } },
  'GET /places': { status: 200, body: { places: [LAGOS] } },
  'GET /places/2/stations': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM, BEAT_FM] } },
  'GET /places/random': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM, BEAT_FM], stationId: 22 } },
  'GET /stations/21/now-playing': { status: 200, body: { stationId: 21, title: null, readAt: null } },
  'GET /stations/22/now-playing': { status: 200, body: { stationId: 22, title: null, readAt: null } },
  'GET /passport': { status: 200, body: { countries: [] } },
  'GET /moments': { status: 200, body: { moments: [] } },
}
const CONNECTED = { 'GET /auth/me': { status: 200, body: { user: MEMBER } } }

// Ouvre une adresse en version ordinateur. Reçoit l'adresse et les
// réponses de l'API à changer.
function openDesktop(path, overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  stubApi({ ...API, ...overrides })
  renderApp(path)
}

const column = () => screen.getByRole('region', { name: 'Passeport' })
const map = () => screen.getByRole('region', { name: 'Carte des lieux' })

// Lance Cool FM depuis la recherche au-dessus de la carte (ELS-99) : le nom
// de la ville fait lire ses radios d'avance, puis le clic sur la radio la
// lance pendant le geste. Puis le son arrive.
async function listenToCoolFm(user) {
  await user.type(await screen.findByRole('combobox', { name: 'Chercher une ville ou une radio' }), 'lagos')
  await user.click(await screen.findByRole('option', { name: 'Cool FM — Lagos, Nigeria' }))
  fireEvent(theAudio(), new Event('playing'))
}

// Les boutons lecture/pause de la radio en cours visibles dans la page :
// celui de la vue Écoute ou celui du mini-lecteur, jamais les deux.
function playToggles() {
  return screen.queryAllByRole('button', { name: /^(Écouter|Mettre en pause) Cool FM$/ })
}

afterEach(() => {
  vi.useRealTimers()
  sessionStorage.clear()
})

describe('Ordinateur : la carte à gauche, une colonne passeport à droite', () => {
  it('ni menu à gauche ni barre de lecture en bas : la carte, puis la colonne', async () => {
    openDesktop('/lieux')

    expect(await within(map()).findByRole('button', { name: /^Lagos, Nigeria/ })).toBeInTheDocument()
    expect(within(column()).getByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Navigation principale' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Bandeau de lecture' })).not.toBeInTheDocument()
    // Ordre de lecture : la carte, puis la colonne.
    expect(map().compareDocumentPosition(column()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('chaque adresse ouvre sa vue dans la colonne, une seule à la fois', async () => {
    const cases = [
      ['/lieux', null, () => within(column()).getByRole('region', { name: 'En écoute' })],
      ['/passeport', CONNECTED, () => within(column()).getByRole('heading', { level: 1, name: 'Passeport' })],
      ['/moments', CONNECTED, () => within(column()).getByRole('heading', { level: 1, name: 'Mes moments' })],
      ['/compte', CONNECTED, () => within(column()).getByRole('heading', { level: 1, name: 'Mon compte' })],
      ['/compte', null, () => within(column()).getByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })],
    ]
    for (const [path, overrides, view] of cases) {
      openDesktop(path, overrides ?? {})
      await vi.waitFor(() => expect(view()).toBeInTheDocument())
      // La carte reste là, quelle que soit la vue.
      expect(await within(map()).findByRole('combobox', { name: 'Chercher une ville ou une radio' })).toBeInTheDocument()
      if (path !== '/lieux') {
        expect(within(column()).queryByRole('region', { name: 'En écoute' })).not.toBeInTheDocument()
      }
      cleanup()
    }
  })

  it('un seul titre de niveau 1 dans la page : celui de la vue ; « Elsewhere » est une marque', async () => {
    openDesktop('/passeport', {
      ...CONNECTED,
      'GET /moments': { status: 200, body: { moments: [] } },
      'GET /passport': { status: 200, body: { countries: [] } },
    })
    // La vue chargée (ELS-103) : son titre remplace celui de l'attente.
    await within(column()).findByRole('heading', { level: 2, name: 'Cette semaine, aucune ville' })
    const title = within(column()).getByRole('heading', { level: 1, name: 'Passeport' })
    expect(screen.getAllByRole('heading', { level: 1 })).toEqual([title])
    expect(within(map()).getByText('Elsewhere')).toBeInTheDocument()
  })

  it('la vue Écoute a aussi son titre de niveau 1, lu par le lecteur d’écran : « En écoute »', async () => {
    openDesktop('/lieux')
    const title = await within(column()).findByRole('heading', { level: 1, name: 'En écoute' })
    expect(screen.getAllByRole('heading', { level: 1 })).toEqual([title])
  })

  it('une adresse sans vue : la page introuvable dans la colonne, avec « Retour à l’écoute » et le mini-lecteur', async () => {
    stubAudio()
    stubMedia({ desktop: true, finePointer: true })
    stubApi(API)
    renderAppInBrowser('/lieux')
    const user = userEvent.setup()
    await listenToCoolFm(user)

    // Une adresse inconnue, ouverte sans recharger : le son continue.
    act(() => {
      window.history.pushState({}, '', '/nulle-part')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })

    expect(await within(column()).findByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument()
    expect(within(column()).getByRole('link', { name: 'Retour à l’écoute' })).toHaveAttribute('href', '/lieux')
    expect(within(column()).queryByRole('region', { name: 'En écoute' })).not.toBeInTheDocument()
    const mini = within(column()).getByRole('region', { name: 'Mini-lecteur' })
    expect(within(mini).getByRole('button', { name: 'Mettre en pause Cool FM' })).toBeInTheDocument()
    // La carte reste là.
    expect(within(map()).getByRole('combobox', { name: 'Chercher une ville ou une radio' })).toBeInTheDocument()
  })

  it('sans radio, la vue Écoute invite à choisir une ville sur la carte', async () => {
    openDesktop('/lieux')
    const listen = await within(column()).findByRole('region', { name: 'En écoute' })
    expect(within(listen).getByText('Choisis une ville sur la carte pour l’écouter.')).toBeInTheDocument()
  })
})

describe('Ordinateur : l’en-tête de la colonne', () => {
  it('sans compte : « Passeport » et un bouton rond avec la silhouette, qui mène à la connexion', async () => {
    openDesktop('/lieux')
    const link = await within(column()).findByRole('link', { name: 'Me connecter' })
    expect(within(column()).getByText('Passeport', { selector: '.passport-column__title' })).toBeInTheDocument()
    expect(link).toHaveAttribute('href', '/connexion')
    expect(link.querySelector('svg')).not.toBeNull()
  })

  it('connecté : l’initiale de l’e-mail en majuscule, qui mène au compte ; pas de prénom inventé', async () => {
    openDesktop('/lieux', CONNECTED)
    const link = await within(column()).findByRole('link', { name: 'Mon compte' })
    expect(link).toHaveAttribute('href', '/compte')
    expect(link).toHaveTextContent(/^J$/)
    // L'API ne connaît pas de prénom : le titre reste « Passeport ».
    expect(within(column()).getByText('Passeport', { selector: '.passport-column__title' })).toBeInTheDocument()
  })

  // ELS-105 : la vue Compte a son propre lien, « Retour au passeport ».
  it('le bouton rond ouvre la vue Compte, puis « Retour au passeport » ramène à la vue Passeport', async () => {
    const user = userEvent.setup()
    openDesktop('/lieux', CONNECTED)
    await user.click(await within(column()).findByRole('link', { name: 'Mon compte' }))
    expect(await within(column()).findByRole('heading', { level: 1, name: 'Mon compte' })).toBeInTheDocument()

    await user.click(within(column()).getByRole('link', { name: 'Retour au passeport' }))
    expect(await within(column()).findByRole('heading', { level: 1, name: 'Passeport' })).toBeInTheDocument()
  })
})

describe('Ordinateur : la lecture ne s’arrête jamais', () => {
  it('le son continue en changeant de vue : même élément audio, aucun nouveau play()', async () => {
    const { play, pause } = stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux', CONNECTED)
    await listenToCoolFm(user)
    const audio = theAudio()
    expect(play).toHaveBeenCalledTimes(1)

    await user.click(within(column()).getByRole('link', { name: 'Tout le passeport' }))
    await within(column()).findByRole('heading', { level: 1, name: 'Passeport' })
    await user.click(within(column()).getByRole('link', { name: 'Mon compte' }))
    await within(column()).findByRole('heading', { level: 1, name: 'Mon compte' })

    expect(theAudio()).toBe(audio)
    expect(audio).toHaveAttribute('src', 'https://flux.example/cool')
    expect(play).toHaveBeenCalledTimes(1)
    expect(pause).not.toHaveBeenCalled()
  })

  it('hors de la vue Écoute, le mini-lecteur montre la ville, l’heure locale et la radio, et met en pause', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-28T21:58:00Z') })
    const { pause } = stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux', CONNECTED)
    await listenToCoolFm(user)
    // Dans la vue Écoute, pas de mini-lecteur : un seul bouton lecture.
    expect(within(column()).queryByRole('region', { name: 'Mini-lecteur' })).not.toBeInTheDocument()
    expect(playToggles()).toHaveLength(1)

    await user.click(within(column()).getByRole('link', { name: 'Tout le passeport' }))
    const mini = await within(column()).findByRole('region', { name: 'Mini-lecteur' })
    expect(within(mini).getByText('Lagos, 22 h 58')).toBeInTheDocument()
    expect(within(mini).getByText('Cool FM')).toBeInTheDocument()
    expect(playToggles()).toHaveLength(1)

    await user.click(within(mini).getByRole('button', { name: 'Mettre en pause Cool FM' }))
    expect(pause).toHaveBeenCalled()
    expect(within(mini).getByRole('button', { name: 'Écouter Cool FM' })).toBeInTheDocument()
  })

  it('le son continue quand la fenêtre passe d’ordinateur à téléphone et revient', async () => {
    const { play, pause } = stubAudio()
    const setMedia = stubMedia({ desktop: true, finePointer: true })
    stubApi(API)
    renderApp('/lieux')
    const user = userEvent.setup()
    await listenToCoolFm(user)
    const audio = theAudio()

    act(() => setMedia({ desktop: false }))
    expect(await screen.findByRole('region', { name: 'Mini-lecteur' })).toBeInTheDocument()
    expect(theAudio()).toBe(audio)

    act(() => setMedia({ desktop: true }))
    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(theAudio()).toBe(audio)
    expect(audio).toHaveAttribute('src', 'https://flux.example/cool')
    expect(play).toHaveBeenCalledTimes(1)
    expect(pause).not.toHaveBeenCalled()
  })

  it('le bouton retour du navigateur revient à la vue précédente, sans couper le son', async () => {
    const { play } = stubAudio()
    stubMedia({ desktop: true, finePointer: true })
    stubApi({ ...API, ...CONNECTED })
    renderAppInBrowser('/lieux')
    const user = userEvent.setup()
    await listenToCoolFm(user)

    await user.click(within(column()).getByRole('link', { name: 'Tout le passeport' }))
    await within(column()).findByRole('heading', { level: 1, name: 'Passeport' })
    expect(window.location.pathname).toBe('/passeport')

    // Le vrai bouton retour : l'historique du navigateur (popstate).
    await act(async () => {
      window.history.back()
      await new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
    })
    expect(window.location.pathname).toBe('/lieux')
    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(play).toHaveBeenCalledTimes(1)
  })

  it('une radio choisie dans la recherche depuis une autre vue la lance et ouvre la vue Écoute', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    openDesktop('/moments', CONNECTED)
    await within(column()).findByRole('heading', { level: 1, name: 'Mes moments' })

    await listenToCoolFm(user)

    expect(play).toHaveBeenCalledTimes(1)
    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(playToggles()).toHaveLength(1)
  })
})

// ELS-107 : la vérification au clavier de la refonte Atlas. Un lien de la
// vue (« Tout le passeport », « Tous mes moments ») disparaît avec elle :
// sans règle, le focus retombait sur <body>, invisible, et le lecteur
// d'écran ne disait rien du changement de vue.
describe('Ordinateur : un changement de vue ne perd pas le focus et s’annonce', () => {
  // La zone annoncée de la colonne (aria-live), qui dit le nom de la vue.
  const announcer = () => within(column()).getByTestId('view-announcer')

  it('un lien de la vue qui disparaît : le focus va à la zone de la vue, et la vue est annoncée', async () => {
    const user = userEvent.setup()
    openDesktop('/lieux', CONNECTED)
    const link = await within(column()).findByRole('link', { name: 'Tout le passeport' })
    expect(announcer()).toHaveAttribute('aria-live', 'polite')
    expect(announcer()).toHaveTextContent('')

    link.focus()
    await user.keyboard('{Enter}')

    await within(column()).findByRole('heading', { level: 1, name: 'Passeport' })
    expect(document.activeElement).toBe(screen.getByRole('main'))
    expect(announcer()).toHaveTextContent('Passeport')

    await user.click(await within(column()).findByRole('link', { name: 'Tous mes moments' }))
    await within(column()).findByRole('heading', { level: 1, name: 'Mes moments' })
    expect(document.activeElement).toBe(screen.getByRole('main'))
    expect(announcer()).toHaveTextContent('Mes moments')
  })

  it('focus sur <body> (un clic de souris sans focus, comme sur Safari) : la vue change sans prendre le focus', async () => {
    stubMedia({ desktop: true, finePointer: true })
    stubApi({ ...API, ...CONNECTED })
    renderAppInBrowser('/passeport')
    await within(column()).findByRole('heading', { level: 1, name: 'Passeport' })
    document.activeElement.blur()
    const focusView = vi.spyOn(screen.getByRole('main'), 'focus')

    // Un changement de vue qui ne vient pas d'un élément de la colonne (la
    // carte, cliquée à la souris, choisit une ville et ouvre l'Écoute).
    act(() => {
      window.history.pushState({}, '', '/lieux')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })

    await within(column()).findByRole('region', { name: 'En écoute' })
    expect(announcer()).toHaveTextContent('Écoute')
    // La page ne défile pas vers la colonne : le focus reste où il était.
    expect(focusView).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(document.body)
  })

  it('le bouton rond reste là : il garde le focus, et la vue Compte est annoncée', async () => {
    const user = userEvent.setup()
    openDesktop('/lieux', CONNECTED)
    const avatar = await within(column()).findByRole('link', { name: 'Mon compte' })
    await user.click(avatar)

    await within(column()).findByRole('heading', { level: 1, name: 'Mon compte' })
    expect(document.activeElement).toBe(avatar)
    expect(announcer()).toHaveTextContent('Mon compte')
  })

  it('une radio choisie dans la recherche depuis une autre vue : le focus reste dans la recherche', async () => {
    stubAudio()
    const user = userEvent.setup()
    openDesktop('/moments', CONNECTED)
    await within(column()).findByRole('heading', { level: 1, name: 'Mes moments' })

    await listenToCoolFm(user)

    await within(column()).findByRole('region', { name: 'En écoute' })
    expect(document.activeElement).toBe(within(map()).getByRole('combobox', { name: 'Chercher une ville ou une radio' }))
    expect(announcer()).toHaveTextContent('Écoute')
  })
})
