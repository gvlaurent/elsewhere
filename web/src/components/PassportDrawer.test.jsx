// Tests du tiroir du passeport sur téléphone (ELS-110, ADR-0030) : les
// trois hauteurs et les adresses qui les ouvrent, la poignée (bouton et
// glissement), la flèche retour et le bouton retour du téléphone, la page
// de derrière inerte en plein écran, le focus, le mouvement réduit, le
// mini-lecteur et son bouton tampon, et le son qui ne se coupe jamais.
// La règle pure des hauteurs est testée seule (drawer-heights.test.js).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MEMBER, callsTo, renderApp, renderAppInBrowser, stubApi, stubAudio, theAudio } from '../test-utils.jsx'
import { REDUCED_MOTION_QUERY } from './PassportDrawer.jsx'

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
  'GET /moments': { status: 200, body: { moments: [] } },
  'GET /passport': { status: 200, body: { countries: [] } },
}
const CONNECTED = { 'GET /auth/me': { status: 200, body: { user: MEMBER } } }

const drawer = () => screen.getByRole('region', { name: 'Passeport' })
const handle = () => within(drawer()).getByRole('button', { name: /^(Ouvrir l’écoute|Replier le passeport|Réduire le passeport)$/ })
// La page de derrière : la <div> qui porte le rôle de zone principale hors
// plein écran (PhoneShell.jsx), premier enfant de la coquille.
const page = () => document.querySelector('.phone-shell > .screen')

// La hauteur affichée, lue sur la classe du tiroir.
function height() {
  return ['collapsed', 'half', 'full'].find((name) => drawer().classList.contains(`drawer--${name}`))
}

// Recule d'une page avec le vrai bouton retour du navigateur (celui du
// téléphone fait de même).
async function browserBack() {
  await act(async () => {
    const moved = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
    window.history.back()
    await moved
  })
}

// Lance Cool FM depuis le tableau de Lagos (/lieux/2), au toucher.
async function listenToCoolFm(user) {
  await user.click(await screen.findByRole('button', { name: 'Écouter Cool FM' }))
  fireEvent(theAudio(), new Event('playing'))
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Téléphone : les hauteurs du tiroir selon l’adresse', () => {
  it('/lieux : tiroir replié, poignée fermée, et une invitation sans faux titre tant que rien ne joue', async () => {
    stubApi(API)
    renderApp('/lieux')

    expect(await screen.findByRole('heading', { level: 1, name: 'Elsewhere' })).toBeInTheDocument()
    expect(height()).toBe('collapsed')
    expect(handle()).toHaveAccessibleName('Ouvrir l’écoute')
    expect(handle()).toHaveAttribute('aria-expanded', 'false')
    expect(within(drawer()).getByText('Choisis un lieu pour l’écouter.')).toBeInTheDocument()
    expect(page()).not.toHaveAttribute('inert')
  })

  it('/lecteur : la vue Écoute à mi-hauteur, à l’adresse /lieux', async () => {
    stubApi(API)
    renderAppInBrowser('/lecteur')

    expect(await within(drawer()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(height()).toBe('half')
    expect(window.location.pathname).toBe('/lieux')
    // Derrière, la liste des lieux reste utilisable.
    expect(page()).not.toHaveAttribute('inert')
    expect(screen.getByRole('main')).toContainElement(screen.getByRole('heading', { level: 1, name: 'Elsewhere' }))
  })

  for (const [path, heading] of [
    ['/passeport', 'Passeport'],
    ['/moments', 'Mes moments'],
    ['/compte', 'Mon compte'],
    ['/connexion', 'Fais tamponner ton passeport'],
    ['/inscription', 'Fais tamponner ton passeport'],
  ]) {
    it(`${path} : plein écran sur la bonne vue, la page de derrière inerte`, async () => {
      stubApi({ ...API, ...(path === '/compte' ? CONNECTED : {}) })
      renderApp(path)

      const view = await within(drawer()).findByRole('main')
      expect(await within(view).findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
      expect(height()).toBe('full')
      expect(handle()).toHaveAttribute('aria-expanded', 'true')
      expect(within(drawer()).getByRole('button', { name: 'Retour' })).toBeInTheDocument()
      // Ni le clavier ni le lecteur d'écran ne vont derrière : la page est
      // inerte, et la seule zone principale est la vue du tiroir.
      expect(page()).toHaveAttribute('inert')
      expect(page()).not.toHaveAttribute('role')
      expect(document.querySelectorAll('main, [role="main"]')).toHaveLength(1)
    })
  }
})

describe('Téléphone : la poignée, les boutons et le bouton retour', () => {
  it('la poignée est un vrai bouton : replié → mi-hauteur → replié, l’adresse ne change pas', async () => {
    stubApi(API)
    const user = userEvent.setup()
    renderAppInBrowser('/lieux/2')
    await screen.findByRole('heading', { level: 1, name: 'Lagos' })

    await user.click(handle())
    expect(height()).toBe('half')
    expect(handle()).toHaveAccessibleName('Replier le passeport')
    expect(handle()).toHaveAttribute('aria-expanded', 'true')
    expect(window.location.pathname).toBe('/lieux/2')
    // À mi-hauteur, le tableau derrière reste utilisable.
    expect(page()).not.toHaveAttribute('inert')

    // Replier revient en arrière dans l'historique (comme le bouton retour
    // du téléphone) : asynchrone dans un vrai navigateur, on attend.
    await user.click(handle())
    await waitFor(() => expect(height()).toBe('collapsed'))
    expect(window.location.pathname).toBe('/lieux/2')
    // Le focus reste sur la poignée : le clavier ne perd pas sa place.
    expect(handle()).toHaveFocus()
  })

  it('le bouton retour du téléphone ramène à la hauteur d’avant, au lieu de quitter le site', async () => {
    stubApi({ ...API, ...CONNECTED })
    const user = userEvent.setup()
    renderAppInBrowser('/lieux')
    await screen.findByRole('heading', { level: 1, name: 'Elsewhere' })

    await user.click(handle())
    expect(height()).toBe('half')
    // Le titre « Passeport » de la mi-hauteur ouvre tout le passeport.
    await user.click(within(drawer()).getByRole('link', { name: 'Ouvrir tout le passeport' }))
    expect(height()).toBe('full')
    expect(window.location.pathname).toBe('/passeport')

    await browserBack()
    expect(height()).toBe('half')
    expect(window.location.pathname).toBe('/lieux')
    await browserBack()
    expect(height()).toBe('collapsed')
  })

  it('la flèche retour du plein écran fait comme le bouton retour', async () => {
    stubApi(API)
    const user = userEvent.setup()
    renderAppInBrowser('/lieux')
    await screen.findByRole('heading', { level: 1, name: 'Elsewhere' })

    await user.click(handle())
    await user.click(within(drawer()).getByRole('link', { name: 'Me connecter' }))
    expect(height()).toBe('full')

    await user.click(within(drawer()).getByRole('button', { name: 'Retour' }))
    await waitFor(() => expect(height()).toBe('half'))
    expect(window.location.pathname).toBe('/lieux')
  })

  it('ouvert directement en plein écran, la flèche retour mène aux lieux sans quitter le site', async () => {
    stubApi({ ...API, ...CONNECTED })
    const user = userEvent.setup()
    renderAppInBrowser('/moments')
    await within(drawer()).findByRole('heading', { level: 1, name: 'Mes moments' })
    // Derrière, la liste des lieux, la page d'accueil du téléphone.
    expect(page()).toHaveTextContent('Lieux en direct')

    await user.click(within(drawer()).getByRole('button', { name: 'Retour' }))

    expect(height()).toBe('collapsed')
    expect(window.location.pathname).toBe('/lieux')
    // Remplacée, pas ajoutée : « retour » ne rouvre pas Mes moments.
    expect(window.history.state.idx).toBe(0)
  })

  it('en plein écran, le focus va à la vue ; replié, il revient à la poignée', async () => {
    stubApi(API)
    const user = userEvent.setup()
    renderAppInBrowser('/lieux')
    await screen.findByRole('heading', { level: 1, name: 'Elsewhere' })

    await user.click(handle())
    await user.click(within(drawer()).getByRole('link', { name: 'Ouvrir tout le passeport' }))
    expect(within(drawer()).getByRole('main')).toHaveFocus()

    await user.click(handle())
    await waitFor(() => expect(height()).toBe('half'))
    await user.click(handle())
    await waitFor(() => expect(height()).toBe('collapsed'))
    expect(handle()).toHaveFocus()
  })

  it('la page de derrière garde son état sous le plein écran (le tableau du lieu n’est pas relu)', async () => {
    const fetchMock = stubApi(API)
    const user = userEvent.setup()
    renderAppInBrowser('/lieux/2')
    await screen.findByRole('heading', { level: 1, name: 'Lagos' })

    await user.click(handle())
    await user.click(within(drawer()).getByRole('link', { name: 'Ouvrir tout le passeport' }))
    // Sous le plein écran, le tableau est toujours là, inerte.
    expect(page()).toHaveAttribute('inert')
    expect(within(page()).getByRole('heading', { level: 1, name: 'Lagos' })).toBeInTheDocument()

    await browserBack()
    expect(page()).not.toHaveAttribute('inert')
    expect(callsTo(fetchMock, 'GET', '/places/2/stations')).toHaveLength(1)
  })
})

describe('Téléphone : glisser la poignée', () => {
  // Fait glisser la poignée de deltaY pixels (négatif vers le haut).
  function drag(deltaY) {
    fireEvent.pointerDown(handle(), { button: 0, clientY: 700, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 700 + deltaY / 2, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 700 + deltaY, pointerId: 1 })
    fireEvent.pointerUp(handle(), { clientY: 700 + deltaY, pointerId: 1 })
    // Le clic que le navigateur envoie au lâcher est ignoré : le
    // glissement a déjà agi.
    fireEvent.click(handle())
  }

  it('vers le haut : replié → mi-hauteur → plein écran ; vers le bas : retour', async () => {
    stubApi(API)
    renderAppInBrowser('/lieux')
    await screen.findByRole('heading', { level: 1, name: 'Elsewhere' })

    drag(-120)
    expect(height()).toBe('half')
    drag(-120)
    await waitFor(() => expect(height()).toBe('full'))
    expect(window.location.pathname).toBe('/passeport')
    drag(120)
    await waitFor(() => expect(height()).toBe('half'))
    drag(120)
    await waitFor(() => expect(height()).toBe('collapsed'))
  })

  it('une petite secousse ne change rien, et le tiroir suit le doigt pendant le geste', async () => {
    stubApi(API)
    renderApp('/lieux')
    await screen.findByRole('heading', { level: 1, name: 'Elsewhere' })

    fireEvent.pointerDown(handle(), { button: 0, clientY: 700, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 660, pointerId: 1 })
    expect(drawer().style.getPropertyValue('--drawer-drag')).toBe('40px')
    expect(drawer()).toHaveClass('drawer--dragging')
    fireEvent.pointerMove(handle(), { clientY: 696, pointerId: 1 })
    fireEvent.pointerUp(handle(), { clientY: 696, pointerId: 1 })

    expect(height()).toBe('collapsed')
    expect(drawer()).not.toHaveClass('drawer--dragging')
  })
})

describe('Téléphone : mouvement réduit', () => {
  // Simule la préférence « réduire les animations » du téléphone.
  function stubReducedMotion(reduced) {
    vi.stubGlobal('matchMedia', (media) => ({
      media,
      matches: media === REDUCED_MOTION_QUERY ? reduced : false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  }

  it('si le téléphone demande moins d’animations, la hauteur change d’un coup (drawer--still)', async () => {
    stubReducedMotion(true)
    stubApi(API)
    renderApp('/lieux')
    await screen.findByRole('heading', { level: 1, name: 'Elsewhere' })
    expect(drawer()).toHaveClass('drawer--still')
  })

  it('sinon, la hauteur s’anime', async () => {
    stubReducedMotion(false)
    stubApi(API)
    renderApp('/lieux')
    await screen.findByRole('heading', { level: 1, name: 'Elsewhere' })
    expect(drawer()).not.toHaveClass('drawer--still')
  })
})

describe('Téléphone : le mini-lecteur du tiroir et le son', () => {
  it('replié : pause, ville et heure, radio et bouton tampon ; le toucher de la ligne ouvre l’Écoute', async () => {
    stubAudio()
    stubApi(API)
    const user = userEvent.setup()
    renderAppInBrowser('/lieux/2')
    await listenToCoolFm(user)

    const mini = within(drawer()).getByRole('region', { name: 'Mini-lecteur' })
    expect(within(mini).getByRole('button', { name: 'Mettre en pause Cool FM' })).toBeInTheDocument()
    expect(mini).toHaveTextContent(/Lagos, \d{1,2} h \d{2}/)
    expect(mini).toHaveTextContent('Cool FM')
    expect(within(mini).getByRole('button', { name: 'Tamponner ce moment' })).toBeInTheDocument()
    // Jamais de faux titre.
    expect(mini).not.toHaveTextContent('Titre indisponible')

    await user.click(within(mini).getByRole('button', { name: /Ouvrir l’écoute.*Lagos/ }))
    expect(height()).toBe('half')
    expect(within(drawer()).getByRole('heading', { level: 2, name: 'Lagos' })).toBeInTheDocument()
    // À mi-hauteur, un seul bouton lecture : celui de la vue Écoute.
    expect(within(drawer()).queryByRole('region', { name: 'Mini-lecteur' })).not.toBeInTheDocument()
    // Retour : le tiroir se replie.
    await browserBack()
    expect(height()).toBe('collapsed')
  })

  it('le bouton tampon tamponne le moment et ouvre l’Écoute, où la confirmation s’affiche', async () => {
    stubAudio()
    const fetchMock = stubApi({
      ...API,
      ...CONNECTED,
      'POST /moments': { status: 201, body: { moment: { id: 1, stationId: 21, trackTitle: null } } },
    })
    const user = userEvent.setup()
    renderApp('/lieux/2')
    await listenToCoolFm(user)

    await user.click(within(drawer()).getByRole('button', { name: 'Tamponner ce moment' }))

    expect(height()).toBe('half')
    expect(await within(drawer()).findByRole('button', { name: 'Moment tamponné' })).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)
  })

  it('en plein écran, le mini-lecteur reste en bas et ouvre l’Écoute à mi-hauteur', async () => {
    stubAudio()
    stubApi(API)
    const user = userEvent.setup()
    renderAppInBrowser('/lieux/2')
    await listenToCoolFm(user)
    await user.click(handle())
    await user.click(within(drawer()).getByRole('link', { name: 'Me connecter' }))

    const mini = within(drawer()).getByRole('region', { name: 'Mini-lecteur' })
    expect(within(mini).queryByRole('button', { name: 'Tamponner ce moment' })).not.toBeInTheDocument()
    await user.click(within(mini).getByRole('button', { name: /Ouvrir l’écoute/ }))

    expect(height()).toBe('half')
    expect(window.location.pathname).toBe('/lieux')
  })

  it('le son ne se coupe jamais : même élément audio, un seul play(), aucune pause, après trois changements de hauteur', async () => {
    const { play, pause, load } = stubAudio()
    stubApi(API)
    const user = userEvent.setup()
    renderAppInBrowser('/lieux/2')
    await listenToCoolFm(user)
    const audio = theAudio()
    expect(play).toHaveBeenCalledOnce()
    load.mockClear()

    // Replié → mi-hauteur → plein écran → mi-hauteur → replié.
    await user.click(handle())
    await user.click(within(drawer()).getByRole('link', { name: 'Ouvrir tout le passeport' }))
    await user.click(within(drawer()).getByRole('button', { name: 'Retour' }))
    await waitFor(() => expect(height()).toBe('half'))
    await user.click(handle())
    await waitFor(() => expect(height()).toBe('collapsed'))

    expect(theAudio()).toBe(audio)
    expect(document.querySelectorAll('audio')).toHaveLength(1)
    expect(audio).toHaveAttribute('src', 'https://flux.example/cool')
    expect(play).toHaveBeenCalledOnce()
    expect(pause).not.toHaveBeenCalled()
    expect(load).not.toHaveBeenCalled()
  })
})
