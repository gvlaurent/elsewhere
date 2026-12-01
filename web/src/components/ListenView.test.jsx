// Tests de la vue Écoute de la colonne passeport, sur ordinateur (ELS-97,
// refonte Atlas). Elle reprend tout ce que portait le bandeau de lecture
// d'ELS-86 (ADR-0021) : ville, heure locale, radio, titre (jamais de faux
// titre), commandes, état annoncé, « Garder ce moment » et problèmes du
// flux. Aucun lien ne mène à /lecteur ni à /lieux/:id, et ces deux
// adresses ramènent à /lieux, vue Écoute. Sur téléphone, la même vue
// s'affiche dans le tiroir (ELS-110, voir PassportDrawer.test.jsx et
// PhonePlayer.test.jsx).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { AuthProvider } from '../auth/AuthProvider.jsx'
import { MemberMomentsProvider } from '../passport/MemberMomentsProvider.jsx'
import { KeepMomentProvider } from '../player/KeepMomentProvider.jsx'
import { PlayerProvider } from '../player/PlayerProvider.jsx'
import { useSharedKeepMoment } from '../player/keep-moment-context.js'
import { usePlayer } from '../player/player-context.js'
import { placeEntry } from '../player/entry-list.js'
import { stampStyle } from '../passport/stamp-style.js'
import { ListenView } from './ListenView.jsx'
import { MEMBER, callsTo, flagOf, renderApp, stubApi, stubAudio, stubMedia, theAudio } from '../test-utils.jsx'

const LAGOS = {
  id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  latitude: 6.45, longitude: 3.39, stationCount: 2,
}
const LAGOS_PLACE = { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos' }
const COOL_FM = { id: 21, name: 'Cool FM', streamUrl: 'https://flux.example/cool', homepageUrl: null, title: 'Fela Kuti - Zombie' }
const BEAT_FM = { id: 22, name: 'Beat FM', streamUrl: 'https://flux.example/beat', homepageUrl: null, title: null }
const ZOMBIE = 'Fela Kuti - Zombie'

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
  // Les moments du membre (tampons de la semaine sous la vue, ELS-116, et
  // villes tamponnées de la carte) : aucun par défaut.
  'GET /moments': { status: 200, body: { moments: [] } },
}

// Ouvre une adresse en version ordinateur. Reçoit l'adresse et les
// réponses de l'API à changer ; renvoie le faux fetch.
function openDesktop(path, overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi({ ...API, ...overrides })
  renderApp(path)
  return fetchMock
}

// La recherche au-dessus de la carte (ELS-99), et le point de Lagos.
const findSearch = () => screen.findByRole('combobox', { name: 'Chercher une ville ou une radio' })
const lagosPoint = () => screen.getByRole('button', { name: /^Lagos, Nigeria/ })
// La vue Écoute, dans la colonne passeport.
const bar = () => screen.getByRole('region', { name: 'En écoute' })

// Lance Cool FM depuis la recherche au-dessus de la carte (ELS-99) : le nom
// de la ville fait lire ses radios d'avance, puis le clic sur la radio la
// lance pendant le geste. Puis le son arrive.
async function listenToCoolFm(user) {
  await user.type(await screen.findByRole('combobox', { name: 'Chercher une ville ou une radio' }), 'lagos')
  await user.click(await screen.findByRole('option', { name: 'Cool FM — Lagos, Nigeria' }))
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

describe('Vue Écoute sur ordinateur : tout le lecteur', () => {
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
    // La ville en grand, puis le pays et l'heure locale, puis la radio.
    expect(within(bar()).getByRole('heading', { level: 2, name: 'Lagos' })).toBeInTheDocument()
    expect(within(bar()).getByText('Nigeria, 22 h 58')).toBeInTheDocument()
    expect(within(bar()).getByText('Cool FM')).toBeInTheDocument()
    expect(await within(bar()).findByText(ZOMBIE)).toBeInTheDocument()
    expect(within(bar()).getByText('Titre relevé il y a 2 minutes')).toBeInTheDocument()
    expect(within(bar()).getByRole('button', { name: 'Mettre en pause Cool FM' })).toBeInTheDocument()
    // L'état, écrit et annoncé : un seul role="status" le porte.
    const states = within(bar()).getAllByRole('status').filter((zone) => zone.textContent === 'En direct')
    expect(states).toHaveLength(1)
    // Pas de lien vers l'écran Lecteur : la vue Écoute est le lecteur.
    expect(linksToPlayerOrBoard()).toEqual([])
  })

  it('pause et reprise ; « Radio suivante » reste dans le lieu ; sans titre lisible, « Titre non transmis par la radio »', async () => {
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
    // Jamais l'ancien titre, jamais un faux : « Titre non transmis par la
    // radio » (ELS-100), qui ne ressemble pas à une erreur.
    expect(await within(bar()).findByText('Titre non transmis par la radio')).toBeInTheDocument()
    expect(within(bar()).queryByText(ZOMBIE)).not.toBeInTheDocument()
  })

  it('flux en panne : la cause, « Réessayer » et la radio suivante, dans la vue Écoute', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux')
    await listenToCoolFm(user)

    // L'élément audio signale qu'il ne sait pas lire ce flux (MediaError 4).
    Object.defineProperty(theAudio(), 'error', { value: { code: 4 }, configurable: true })
    fireEvent(theAudio(), new Event('error'))

    const alert = await within(bar()).findByRole('alert')
    expect(within(alert).getByText('Cette radio ne répond pas')).toBeInTheDocument()
    // Pas de « Fermer » sur un problème du flux : le message s'en va de
    // lui-même quand le son revient.
    expect(within(alert).queryByRole('button', { name: 'Fermer' })).not.toBeInTheDocument()
    expect(within(bar()).getByText('Radio en panne')).toBeInTheDocument()
    await user.click(within(alert).getByRole('button', { name: 'Réessayer' }))
    expect(play).toHaveBeenCalledTimes(2)
    expect(within(bar()).queryByRole('alert')).not.toBeInTheDocument()

    fireEvent(theAudio(), new Event('error'))
    await user.click(await within(bar()).findByRole('button', { name: 'Radio suivante de Lagos' }))
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/beat')
  })

  it('son bloqué par le navigateur : le message et « Relancer le son », dans la vue Écoute', async () => {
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

describe('Vue Écoute sur ordinateur : « Tamponner ce moment » (l’action « Garder ce moment »)', () => {
  it('membre connecté : envoie la radio et le titre vu, puis confirme, sans quitter la page Lieux', async () => {
    stubAudio()
    const fetchMock = openDesktop('/lieux', {
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': { status: 201, body: { moment: { id: 1, stationId: 21, trackTitle: ZOMBIE } } },
    })
    const user = userEvent.setup()
    await listenToCoolFm(user)
    await within(bar()).findByText(ZOMBIE)

    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    expect(await within(bar()).findByText('Moment tamponné : Cool FM, Lagos.')).toHaveAttribute('role', 'status')
    expect(JSON.parse(callsTo(fetchMock, 'POST', '/moments')[0][1].body)).toEqual({
      stationId: 21, themeSlug: null, seenTitle: ZOMBIE,
    })
    // On reste sur la page Lieux : la carte et sa recherche sont toujours là.
    expect(await findSearch()).toBeInTheDocument()
  })

  it('visiteur : le moment attend, et la vue Écoute invite à créer un compte ou à se connecter', async () => {
    stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux')
    await listenToCoolFm(user)

    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    // ELS-106 : tutoiement et mots de la vue Connexion (« Crée ton passeport », « Se connecter »).
    const proposal = within(bar()).getByRole('region', { name: 'Crée ton passeport pour tamponner ce moment' })
    expect(within(proposal).getByText(/Ton moment sur Cool FM, Lagos t’attend : il sera tamponné dès ton passeport créé/)).toBeInTheDocument()
    expect(within(proposal).getByRole('link', { name: 'Crée ton passeport' })).toHaveAttribute('href', '/inscription')
    expect(within(proposal).getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/connexion')
    expect(JSON.parse(sessionStorage.getItem('elsewhere.pendingMoment'))).toMatchObject({
      stationId: 21,
      // Pour le tampon du visiteur (ELS-103) : le pays et l'heure sur place
      // au toucher, sans fuseau.
      countryCode: 'NG',
      localTime: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00$/),
    })
    // Dans la colonne, l'invitation ne couvre rien : pas de « Fermer ».
    expect(within(proposal).queryByRole('button', { name: 'Fermer' })).not.toBeInTheDocument()
  })

  it('erreur d’enregistrement : le message d’erreur et « Réessayer », dans la vue Écoute', async () => {
    stubAudio()
    const fetchMock = openDesktop('/lieux', {
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': { status: 503, body: { error: { message: 'Service indisponible', details: [] } } },
    })
    const user = userEvent.setup()
    await listenToCoolFm(user)

    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))
    const alert = await within(bar()).findByText(/Le moment n’a pas pu être gardé : Service indisponible/)
    const message = alert.closest('[role="alert"]')
    expect(within(message).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    expect(within(message).queryByRole('button', { name: 'Fermer' })).not.toBeInTheDocument()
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
    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))
    await user.click(within(bar()).getByRole('link', { name: 'Se connecter' }))

    await user.type(await screen.findByLabelText('E-mail'), 'julien@exemple.fr')
    await user.type(screen.getByLabelText('Mot de passe'), 'un mot de passe solide')
    await user.click(screen.getByRole('button', { name: 'Se connecter' }))

    // La connexion mène au lecteur, qui ramène à /lieux, vue Écoute.
    expect(await screen.findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(await within(bar()).findByText('Moment tamponné : Cool FM, Lagos.')).toBeInTheDocument()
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

    expect(await within(await screen.findByRole('region', { name: 'En écoute' })).findByText(
      'Moment tamponné : Joy FM, Accra.',
    )).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)
  })
})

describe('Ordinateur : plus de page Lecteur ni de page de lieu', () => {
  it('aucun lien vers /lecteur ni /lieux/:id, ni sur la page Lieux, ni dans le passeport', async () => {
    stubAudio()
    const user = userEvent.setup()
    // Un membre : « Tout le passeport » n'est proposé qu'à lui (ELS-116).
    openDesktop('/lieux', {
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'GET /passport': { status: 200, body: { countries: [] } },
    })
    await listenToCoolFm(user)
    expect(linksToPlayerOrBoard()).toEqual([])
    expect(screen.queryByRole('link', { name: /Voir tout le direct/ })).not.toBeInTheDocument()

    // Les autres vues de l'ordinateur ne mènent pas plus au lecteur ni
    // au tableau d'un lieu. (La page d'un thème n'existe plus sur
    // ordinateur depuis ELS-87 : voir pages/desktop-themes.test.jsx.)
    await user.click(await screen.findByRole('link', { name: 'Tout le passeport' }))
    // La vue Passeport du membre (ELS-103).
    await screen.findByText('Ton passeport est encore vide.')
    expect(linksToPlayerOrBoard()).toEqual([])
  })

  it('/lecteur ramène à la page Lieux, sans page blanche', async () => {
    openDesktop('/lecteur')

    expect(await findSearch()).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Lecteur' })).not.toBeInTheDocument()
  })

  it('/lieux/:id ramène à la page Lieux avec ce lieu choisi ; un lieu inconnu, sans lieu choisi', async () => {
    openDesktop('/lieux/2')
    await findSearch()
    // Lagos est choisie sur la carte, sans son.
    await vi.waitFor(() => expect(lagosPoint()).toHaveAttribute('aria-pressed', 'true'))
    expect(document.querySelector('.map-label')).toHaveTextContent('Lagos')
  })

  it('/lieux/:id d’un lieu absent de la liste, ou mal formé : la page Lieux, sans lieu choisi', async () => {
    for (const path of ['/lieux/99', '/lieux/abc']) {
      openDesktop(path)
      await screen.findByRole('button', { name: /^Lagos, Nigeria/ })
      expect(lagosPoint()).toHaveAttribute('aria-pressed', 'false')
      expect(document.querySelector('.map-label')).toBeNull()
      cleanup()
    }
  })

  it('une fenêtre qui passe de téléphone à ordinateur sur /lecteur ou /lieux/:id suit le même renvoi', async () => {
    const setMedia = stubMedia({ desktop: false })
    stubApi(API)
    renderApp('/lieux/2')
    expect(await screen.findByRole('heading', { level: 1, name: 'Lagos' })).toBeInTheDocument()

    act(() => setMedia({ desktop: true }))

    expect(await findSearch()).toBeInTheDocument()
    await vi.waitFor(() => expect(lagosPoint()).toHaveAttribute('aria-pressed', 'true'))
  })

  it('sur téléphone, /lecteur ouvre la vue Écoute dans le tiroir à mi-hauteur (ELS-110), et /lieux/:id garde son écran', async () => {
    stubMedia({ desktop: false })
    stubApi(API)
    renderApp('/lecteur')
    const drawer = await screen.findByRole('region', { name: 'Passeport' })
    expect(await within(drawer).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(drawer).toHaveClass('drawer--half')
    cleanup()

    stubMedia({ desktop: false })
    stubApi(API)
    renderApp('/lieux/2')
    expect(await screen.findByRole('heading', { level: 1, name: 'Lagos' })).toBeInTheDocument()
  })
})

describe('Vue Écoute : hors de la colonne (comme dans le tiroir d’ELS-110)', () => {
  it('s’affiche hors de la colonne passeport, avec « Garder ce moment » fourni par KeepMomentProvider', async () => {
    stubApi(API)
    // Pas de colonne ni d'Outlet : un conteneur quelconque, comme le
    // tiroir du téléphone.
    render(
      <MemoryRouter>
        <AuthProvider>
          <PlayerProvider>
            <KeepMomentProvider>
              <MemberMomentsProvider>
                <ListenView />
              </MemberMomentsProvider>
            </KeepMomentProvider>
          </PlayerProvider>
        </AuthProvider>
      </MemoryRouter>,
    )
    const listen = await screen.findByRole('region', { name: 'En écoute' })
    expect(within(listen).getByText('Choisis une ville sur la carte pour l’écouter.')).toBeInTheDocument()
  })
})

// ELS-100 : le nouveau rendu de la vue Écoute (maquette Atlas).
const SEOUL_PLACE = { id: 7, name: 'Séoul', countryCode: 'KR', countryName: 'Corée du Sud', timezone: 'Asia/Seoul' }
const FRED_FM = { id: 71, name: 'Fred Film Radio', streamUrl: 'https://flux.example/fred', homepageUrl: null, title: null }
const SEOUL_DRAW = { place: SEOUL_PLACE, stations: [FRED_FM], stationId: 71 }

describe('Vue Écoute (ELS-100) : la carte claire, « Ailleurs » et l’heure locale', () => {
  it('la carte claire s’arrête après le lecteur : « Tout le passeport » est dessous, sur le fond encre', async () => {
    stubAudio()
    const user = userEvent.setup()
    // Un membre : le visiteur n'a pas de passeport, donc pas ce lien
    // (ELS-116, voir plus bas).
    openDesktop('/lieux', { 'GET /auth/me': { status: 200, body: { user: MEMBER } } })
    await listenToCoolFm(user)

    const card = bar().querySelector('.listen-view__card')
    expect(card).not.toBeNull()
    expect(within(card).getByRole('button', { name: 'Tamponner ce moment' })).toBeInTheDocument()
    expect(within(card).queryByRole('link', { name: 'Tout le passeport' })).not.toBeInTheDocument()
    expect(await within(bar()).findByRole('link', { name: 'Tout le passeport' })).toBeInTheDocument()
  })

  it('l’heure locale avance chaque minute, dans la vue Écoute', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-28T21:58:00Z') })
    stubAudio()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    openDesktop('/lieux')
    await listenToCoolFm(user)
    expect(within(bar()).getByText('Nigeria, 22 h 58')).toBeInTheDocument()

    await act(async () => vi.advanceTimersByTime(60_000))

    expect(within(bar()).getByText('Nigeria, 22 h 59')).toBeInTheDocument()
  })

  it('« Ailleurs » joue pendant le clic le tirage lu d’avance, dans le monde entier, puis en relit un', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = openDesktop('/lieux', {
      'GET /places/random': { status: 200, body: SEOUL_DRAW },
      'GET /stations/71/now-playing': nowPlaying(71, null),
    })
    await listenToCoolFm(user)
    const ailleurs = within(bar()).getByRole('button', { name: 'Ailleurs' })
    // Le tirage est lu d'avance : le bouton est prêt avant le clic.
    await waitFor(() => expect(ailleurs).not.toHaveAttribute('aria-disabled'))
    const drawsBefore = callsTo(fetchMock, 'GET', '/places/random').length
    // Au hasard dans le monde : aucun thème dans la demande.
    expect(callsTo(fetchMock, 'GET', '/places/random?theme=jazz')).toHaveLength(0)

    await user.click(ailleurs)

    // Le son part pendant le clic : la source est déjà la radio tirée et
    // play() a été appelé une seconde fois, sans attendre une réponse.
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/fred')
    expect(play).toHaveBeenCalledTimes(2)
    fireEvent(theAudio(), new Event('playing'))
    expect(await within(bar()).findByRole('heading', { level: 2, name: 'Séoul' })).toBeInTheDocument()
    expect(within(bar()).getByText('Fred Film Radio')).toBeInTheDocument()
    // Un nouveau tirage est lu d'avance pour le clic suivant.
    await waitFor(() => expect(callsTo(fetchMock, 'GET', '/places/random').length).toBeGreaterThan(drawsBefore))
  })

  it('« Ailleurs » sans radio en direct : un message annoncé, et le son ne change pas', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux', {
      'GET /places/random': { status: 404, body: { error: { message: 'Aucune radio en direct pour l’instant', details: [] } } },
    })
    await listenToCoolFm(user)
    const ailleurs = within(bar()).getByRole('button', { name: 'Ailleurs' })
    await waitFor(() => expect(ailleurs).not.toHaveAttribute('aria-disabled'))

    await user.click(ailleurs)

    expect(within(bar()).getByText('Aucune radio n’est en direct ailleurs pour l’instant.')).toHaveAttribute('role', 'status')
    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/cool')
  })

  it('« Ailleurs » quand le tirage n’a pas pu être lu : « Réessayer le tirage » le relit, sans lancer de son', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    let failing = true
    const fetchMock = openDesktop('/lieux', {
      'GET /places/random': () =>
        failing ? { status: 500, body: { error: { message: 'Erreur du serveur', details: [] } } } : { status: 200, body: SEOUL_DRAW },
    })
    await listenToCoolFm(user)
    // Comme « Surprends-moi » sous la carte : le bouton devient
    // « Réessayer le tirage », et sa raison est lue avec lui.
    const retry = await within(bar()).findByRole('button', { name: 'Réessayer le tirage' })
    expect(retry).toHaveAccessibleDescription('Le tirage n’a pas pu être préparé.')
    const drawsBefore = callsTo(fetchMock, 'GET', '/places/random').length

    failing = false
    await user.click(retry)

    expect(play).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(callsTo(fetchMock, 'GET', '/places/random').length).toBe(drawsBefore + 1))
    const ailleurs = await within(bar()).findByRole('button', { name: 'Ailleurs' })
    await waitFor(() => expect(ailleurs).not.toHaveAttribute('aria-disabled'))
  })
})

describe('Vue Écoute (ELS-100) : « Moment tamponné », et le lieu tamponné pour la carte', () => {
  it('après le tampon, le bouton dit « Moment tamponné » ; une autre radio le remet à « Tamponner ce moment »', async () => {
    stubAudio()
    const fetchMock = openDesktop('/lieux', {
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': { status: 201, body: { moment: { id: 1, stationId: 21, trackTitle: null } } },
    })
    const user = userEvent.setup()
    await listenToCoolFm(user)

    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    const stamped = await within(bar()).findByRole('button', { name: 'Moment tamponné' })
    // La confirmation reste annoncée (role="status"), mais n'est pas
    // dessinée : le bouton dit déjà « Moment tamponné » à l'écran.
    const confirmation = within(bar()).getByText('Moment tamponné : Cool FM, Lagos.')
    expect(confirmation).toHaveAttribute('role', 'status')
    expect(confirmation).toHaveClass('visually-hidden')
    // Déjà tamponné : un nouveau clic n'envoie rien de plus.
    expect(stamped).toHaveAttribute('aria-disabled', 'true')
    await user.click(stamped)
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)

    await user.click(within(bar()).getByRole('button', { name: 'Radio suivante' }))
    expect(within(bar()).getByRole('button', { name: 'Tamponner ce moment' })).toBeInTheDocument()
  })

  it('KeepMomentProvider expose le lieu tamponné (keptPlaceId), pour la ville en pointillé de la carte (ELS-98)', async () => {
    stubAudio()
    stubApi({
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': { status: 201, body: { moment: { id: 1, stationId: 21, trackTitle: null } } },
      'GET /stations/21/now-playing': nowPlaying(21, null),
      'GET /places/random': { status: 200, body: SEOUL_DRAW },
    })
    // Un bouton qui lance Cool FM de Lagos, et une sonde qui lit le
    // contexte, comme le fera la carte d'ELS-98.
    function Start() {
      const player = usePlayer()
      const entry = placeEntry(LAGOS_PLACE, [COOL_FM])
      return <button type="button" onClick={() => player.play(entry.stations[0], entry)}>Lancer</button>
    }
    function Probe() {
      const { keptPlaceId } = useSharedKeepMoment()
      return <p data-testid="probe">{keptPlaceId === null ? 'aucun' : String(keptPlaceId)}</p>
    }
    render(
      <MemoryRouter>
        <AuthProvider>
          <PlayerProvider>
            <KeepMomentProvider>
              <MemberMomentsProvider>
                <Start />
                <ListenView />
                <Probe />
              </MemberMomentsProvider>
            </KeepMomentProvider>
          </PlayerProvider>
        </AuthProvider>
      </MemoryRouter>,
    )
    const user = userEvent.setup()
    expect(screen.getByTestId('probe')).toHaveTextContent('aucun')

    await user.click(screen.getByRole('button', { name: 'Lancer' }))
    fireEvent(theAudio(), new Event('playing'))
    await user.click(await screen.findByRole('button', { name: 'Tamponner ce moment' }))

    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('2'))
  })
})

// --- ELS-116 : les tampons de la semaine sous la vue Écoute, sur le fond
// encre. Mêmes tampons que la vue Passeport (même règle, même composant),
// clic qui choisit la ville sur la carte sans toucher au son, moment tout
// juste tamponné visible aussitôt, et le visiteur sans compte.
const DAY = 24 * 60 * 60 * 1000
const DAKAR = {
  id: 3, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar',
  latitude: 14.7, longitude: -17.4, stationCount: 1,
}
const RADIO_DAKAR = { id: 31, name: 'Radio Dakar', streamUrl: 'https://flux.example/dakar', homepageUrl: null, title: null }

// Un moment comme l'API le renvoie, gardé « daysAgo » jours avant l'instant
// du test.
function keptMoment(id, place, daysAgo, localTime) {
  return {
    id, stationId: 20 + id, themeId: null, stationName: `Radio ${id}`, placeName: place.name,
    countryCode: place.countryCode, countryName: place.countryName, themeName: null, trackTitle: null,
    keptAt: new Date(Date.now() - daysAgo * DAY).toISOString(), localTime,
  }
}

const MEMBER_STAMPS_API = {
  'GET /auth/me': { status: 200, body: { user: MEMBER } },
  'GET /places': { status: 200, body: { places: [LAGOS, DAKAR] } },
  'GET /places/3/stations': { status: 200, body: { place: DAKAR, stations: [RADIO_DAKAR] } },
  'GET /moments': {
    status: 200,
    body: { moments: [keptMoment(2, DAKAR, 0.2, '2026-11-30T22:05:00'), keptMoment(1, LAGOS, 1, '2026-11-29T07:40:00')] },
  },
}

// Les tampons de la semaine, sous la carte claire de la vue Écoute.
const listenWeek = () => within(bar()).getByRole('region', { name: /^Cette semaine/ })

describe('Vue Écoute (ELS-116) : les tampons de la semaine, membre', () => {
  it('le titre, « Tout le passeport » vers la vue Passeport, et les mêmes tampons que la vue Passeport', async () => {
    openDesktop('/lieux', MEMBER_STAMPS_API)

    expect(await within(bar()).findByRole('heading', { level: 2, name: 'Cette semaine, 2 villes' })).toBeInTheDocument()
    expect(within(listenWeek()).getByRole('link', { name: 'Tout le passeport' })).toHaveAttribute('href', '/passeport')
    const stamps = within(listenWeek()).getAllByRole('listitem')
    expect(stamps.map((stamp) => stamp.textContent)).toEqual([
      expect.stringContaining('Dakar'), expect.stringContaining('Lagos'),
    ])
    expect(stamps.map(flagOf)).toEqual(['SN', 'NG'])
    // Même dessin que dans la vue Passeport : il vient de la clé de la ville.
    const dakar = within(listenWeek()).getByRole('button', { name: 'Dakar, 30 nov., 22 h 05 : choisir sur la carte' })
    const { shape, line, color } = stampStyle('SN:Dakar')
    expect(dakar).toHaveClass(`stamp--${shape}`, `stamp--${line}`, `stamp--${color}`)
    // Sous la carte claire, pas dedans : sur le fond encre.
    expect(bar().querySelector('.listen-view__card').contains(dakar)).toBe(false)
  })

  it('un clic sur un tampon choisit la ville sur la carte, sans lancer de son ni couper celui en cours', async () => {
    const { play, pause } = stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux', MEMBER_STAMPS_API)
    await listenToCoolFm(user)
    play.mockClear()

    await user.click(await within(bar()).findByRole('button', { name: 'Dakar, 30 nov., 22 h 05 : choisir sur la carte' }))

    // La ville est choisie sur la carte (ELS-99 : plus de menu « Lieu »).
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Dakar, Sénégal, 1 radio' })).toHaveAttribute('aria-pressed', 'true'),
    )
    expect(play).not.toHaveBeenCalled()
    expect(pause).not.toHaveBeenCalled()
    // Cool FM joue toujours, dans la vue Écoute.
    expect(within(bar()).getByText('Cool FM')).toBeInTheDocument()
    expect(theAudio().src).toBe('https://flux.example/cool')
  })

  it('une grille longue (14 villes) : tous les tampons rendus, chacun un bouton nommé, sans mini-lecteur dans la vue Écoute', async () => {
    // 14 villes, toutes sur la carte : chacune a un moment cette semaine.
    const cities = Array.from({ length: 14 }, (_, index) => ({
      id: 100 + index, name: `Ville ${index + 1}`, countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar',
      latitude: 10 + index, longitude: -15 + index, stationCount: 1,
    }))
    stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux', {
      ...MEMBER_STAMPS_API,
      'GET /places': { status: 200, body: { places: [LAGOS, ...cities] } },
      'GET /moments': {
        status: 200,
        body: { moments: cities.map((city, index) => keptMoment(index + 1, city, index * 0.4, '2026-11-30T10:00:00')) },
      },
    })
    await listenToCoolFm(user)

    expect(await within(bar()).findByRole('heading', { level: 2, name: 'Cette semaine, 14 villes' })).toBeInTheDocument()
    const stamps = within(listenWeek()).getAllByRole('listitem')
    expect(stamps).toHaveLength(14)
    for (const [index, stamp] of stamps.entries()) {
      expect(within(stamp).getByRole('button', { name: `Ville ${index + 1}, 30 nov., 10 h 00 : choisir sur la carte` })).toBeInTheDocument()
    }
    // Le lecteur est déjà en grand : pas de mini-lecteur qui couvrirait la grille.
    expect(screen.queryByRole('region', { name: 'Mini-lecteur' })).not.toBeInTheDocument()
  })

  it('une ville qui n’est plus sur la carte : un tampon sans bouton, et aucune erreur', async () => {
    openDesktop('/lieux', {
      ...MEMBER_STAMPS_API,
      'GET /moments': { status: 200, body: { moments: [keptMoment(1, { name: 'Lima', countryCode: 'PE', countryName: 'Pérou' }, 1, '2026-11-30T18:00:00')] } },
    })
    expect(await within(bar()).findByText('Plus sur la carte')).toBeInTheDocument()
    expect(within(listenWeek()).queryByRole('button')).not.toBeInTheDocument()
    expect(within(bar()).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('un moment tamponné depuis la vue Écoute apparaît aussitôt, sans attendre la relecture des moments', async () => {
    stubAudio()
    let reads = 0
    openDesktop('/lieux', {
      ...MEMBER_STAMPS_API,
      'POST /moments': { status: 201, body: { moment: { id: 9, stationId: 21, trackTitle: null } } },
      // Première lecture : Dakar seul. Les relectures ne répondent jamais.
      'GET /moments': () => (reads++ < 2
        ? { status: 200, body: { moments: [keptMoment(2, DAKAR, 0.2, '2026-11-30T22:05:00')] } }
        : new Promise(() => {})),
    })
    const user = userEvent.setup()
    await listenToCoolFm(user)
    expect(await within(bar()).findByRole('heading', { level: 2, name: 'Cette semaine, 1 ville' })).toBeInTheDocument()

    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    expect(await within(bar()).findByRole('heading', { level: 2, name: 'Cette semaine, 2 villes' })).toBeInTheDocument()
    const stamps = within(listenWeek()).getAllByRole('listitem')
    expect(stamps[0]).toHaveTextContent('Lagos')
    expect(stamps[1]).toHaveTextContent('Dakar')
  })

  it('une semaine sans moment : le titre et l’invitation, comme dans la vue Passeport', async () => {
    openDesktop('/lieux', { ...MEMBER_STAMPS_API, 'GET /moments': { status: 200, body: { moments: [] } } })
    expect(await within(bar()).findByRole('heading', { level: 2, name: 'Cette semaine, aucune ville' })).toBeInTheDocument()
    expect(within(listenWeek()).getByText('Aucun tampon ces 7 derniers jours. Choisis une ville sur la carte pour l’écouter.')).toBeInTheDocument()
  })

  it('les moments ne peuvent pas être lus : le message et « Réessayer », sans tampons inventés', async () => {
    const user = userEvent.setup()
    let fail = true
    openDesktop('/lieux', {
      ...MEMBER_STAMPS_API,
      'GET /moments': () => (fail
        ? { status: 500, body: { error: { message: 'Erreur du serveur', details: [] } } }
        : MEMBER_STAMPS_API['GET /moments']),
    })
    const retry = await within(bar()).findByRole('button', { name: 'Réessayer' })
    expect(within(bar()).queryByRole('region', { name: /^Cette semaine/ })).not.toBeInTheDocument()
    fail = false
    await user.click(retry)
    expect(await within(bar()).findByRole('heading', { level: 2, name: 'Cette semaine, 2 villes' })).toBeInTheDocument()
  })
})

describe('Vue Écoute (ELS-116) : les tampons de la semaine, visiteur sans compte', () => {
  it('sans moment en attente : seulement l’invitation, vers la vue Connexion, sans rien demander de privé', async () => {
    const fetchMock = openDesktop('/lieux')

    const create = await within(bar()).findByRole('link', { name: 'Crée ton passeport pour les garder' })
    expect(create).toHaveAttribute('href', '/inscription')
    expect(within(bar()).queryByRole('region', { name: /^Cette semaine/ })).not.toBeInTheDocument()
    expect(within(bar()).queryByRole('link', { name: 'Tout le passeport' })).not.toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(0)
  })

  it('le moment en attente, dès le toucher de « Tamponner ce moment », en tampon, puis l’invitation', async () => {
    stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux')
    await listenToCoolFm(user)

    await user.click(within(bar()).getByRole('button', { name: 'Tamponner ce moment' }))

    const week = await within(bar()).findByRole('region', { name: 'Cette semaine, 1 ville' })
    const stamp = within(week).getAllByRole('listitem')[0]
    expect(stamp).toHaveTextContent('Lagos')
    expect(stamp).toHaveTextContent('En attente')
    expect(flagOf(stamp)).toBe('NG')
    const { shape, color } = stampStyle('NG:Lagos')
    expect(within(stamp).getByRole('button', { name: /^Lagos, .*En attente : choisir sur la carte$/ })).toHaveClass(`stamp--${shape}`, `stamp--${color}`)
    expect(within(bar()).getByRole('link', { name: 'Crée ton passeport pour les garder' })).toHaveAttribute('href', '/inscription')
  })
})
