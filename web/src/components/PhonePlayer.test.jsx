// Tests du lecteur sur téléphone (ELS-25, ELS-65, ELS-76) sur l'application
// entière, avec une fausse API et un faux son : lancer une radio depuis un
// lieu ou un thème, mini-lecteur, titre en cours, radio suivante, flux en
// panne, son bloqué, Media Session, pause qui garde la source (ELS-76). La
// route du titre en cours (ELS-71) est simulée.
//
// Depuis le tiroir (ELS-110), l'ancien écran Lecteur est la vue Écoute du
// tiroir à mi-hauteur (la même que dans la colonne de l'ordinateur), et
// /lecteur y mène. Les comportements du son, eux, ne changent pas : ces
// tests sont ceux de l'écran Lecteur, passés par le tiroir.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { STALL_TIMEOUT_MS } from '../player/PlayerProvider.jsx'
import { callsTo, renderApp, stubApi, stubAudio, theAudio, flagOf } from '../test-utils.jsx'

const DAKAR_BOARD = {
  place: { id: 3, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar' },
  stations: [
    { id: 1, name: 'Radio Teranga', streamUrl: 'https://teranga.example/live', homepageUrl: null, title: null },
    { id: 2, name: 'Sabar FM', streamUrl: 'https://sabar.example/live', homepageUrl: null, title: null },
  ],
}

const HIGHLIFE = {
  theme: { slug: 'highlife', name: 'Highlife', stationCount: 2 },
  stations: [
    {
      id: 9, name: 'Joy FM', streamUrl: 'https://joy.example/live', homepageUrl: null,
      placeName: 'Accra', countryCode: 'GH', countryName: 'Ghana', timezone: 'Africa/Accra', title: null,
    },
    {
      id: 10, name: 'Cool FM', streamUrl: 'https://cool.example/live', homepageUrl: null,
      placeName: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos', title: null,
    },
  ],
  neighbor: null,
}

// Réponse de la route du titre en cours (contrat commun avec ELS-71).
function nowPlaying(stationId, title, readAt = new Date(Date.now() - 2 * 60_000).toISOString()) {
  return { status: 200, body: { stationId, title, readAt: title ? readAt : null } }
}

// La fausse API d'un lieu (Dakar) dont la première station a un titre.
function stubDakar(extra = {}) {
  return stubApi({
    'GET /places/3/stations': { status: 200, body: DAKAR_BOARD },
    'GET /stations/1/now-playing': nowPlaying(1, "Youssou N'Dour – Birima"),
    'GET /stations/2/now-playing': nowPlaying(2, null),
    ...extra,
  })
}

// Le tiroir du passeport, sa poignée, et sa vue Écoute à mi-hauteur.
const drawer = () => screen.getByRole('region', { name: 'Passeport' })
const listening = () => within(drawer()).getByRole('region', { name: 'En écoute' })

// Ouvre la vue Écoute à mi-hauteur en touchant la poignée du tiroir
// replié. Synchrone (fireEvent) : utilisable avec de fausses horloges.
function openListening() {
  fireEvent.click(within(drawer()).getByRole('button', { name: 'Ouvrir l’écoute' }))
  return listening()
}

// Le son arrive : l'élément audio annonce « playing ».
function soundArrives() {
  fireEvent(theAudio(), new Event('playing'))
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Lecteur', () => {
  it('sans radio en cours, /lecteur ouvre la vue Écoute à mi-hauteur, qui invite à choisir', async () => {
    stubApi()
    renderApp('/lecteur')

    const view = await within(await screen.findByRole('region', { name: 'Passeport' })).findByRole('region', { name: 'En écoute' })
    expect(drawer()).toHaveClass('drawer--half')
    expect(within(view).getByText(/pour l’écouter/)).toBeInTheDocument()
    expect(within(view).queryByRole('button', { name: /Mettre en pause|Écouter/ })).not.toBeInTheDocument()
  })

  it("rien ne démarre seul : ouvrir un lieu ne lance aucun son", async () => {
    const { play } = stubAudio()
    stubDakar()
    renderApp('/lieux/3')

    await screen.findByRole('button', { name: 'Écouter Radio Teranga' })
    expect(play).not.toHaveBeenCalled()
    expect(theAudio()).not.toHaveAttribute('src')
  })

  it('lance une station du tableau du direct : mini-lecteur du tiroir, puis vue Écoute complète', async () => {
    const { play } = stubAudio()
    const fetchMock = stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    expect(play).toHaveBeenCalledOnce()
    // Le son ne passe pas par l'API : l'élément audio lit le flux de la station.
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')

    const mini = within(drawer()).getByRole('region', { name: 'Mini-lecteur' })
    expect(mini).toHaveTextContent('Radio Teranga')
    expect(mini).toHaveTextContent(/Dakar, \d{1,2} h \d{2}/)
    // Pas de titre demandé avant que le son soit là.
    expect(callsTo(fetchMock, 'GET', '/stations/1/now-playing')).toHaveLength(0)

    soundArrives()
    await waitFor(() => expect(callsTo(fetchMock, 'GET', '/stations/1/now-playing')).toHaveLength(1))

    await user.click(within(mini).getByRole('button', { name: /Ouvrir l’écoute/ }))

    const view = listening()
    expect(within(view).getByRole('heading', { level: 2, name: 'Dakar' })).toBeInTheDocument()
    expect(within(view).getByText(/^Sénégal, \d{1,2} h \d{2}$/)).toBeInTheDocument()
    // Le drapeau du pays de la radio (ELS-78).
    expect(flagOf(view)).toBe('SN')
    expect(within(view).getByText('Radio Teranga')).toBeInTheDocument()
    expect(await within(view).findByText("Youssou N'Dour – Birima")).toBeInTheDocument()
    expect(within(view).getByText('Titre relevé il y a 2 minutes')).toBeInTheDocument()
    // L'état de lecture est écrit et annoncé (role="status").
    expect(within(view).getByText('En direct')).toHaveAttribute('role', 'status')
    // Un seul bouton lecture visible : pas de mini-lecteur à mi-hauteur.
    expect(within(drawer()).queryByRole('region', { name: 'Mini-lecteur' })).not.toBeInTheDocument()
  })

  it("écrit « Titre non transmis par la radio » quand la station ne transmet pas de titre lisible", async () => {
    stubAudio()
    stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Sabar FM' }))
    soundArrives()
    const view = openListening()

    expect(await within(view).findByText('Cette radio ne transmet pas de titre lisible en ce moment.')).toBeInTheDocument()
    expect(within(view).getByText('Titre non transmis par la radio')).toBeInTheDocument()
  })

  it("quand l'appel du titre échoue : « Titre non transmis par la radio », sans accuser la radio ni montrer d'ancien titre", async () => {
    stubAudio()
    stubDakar({ 'GET /stations/1/now-playing': { status: 500, body: { error: { message: 'Erreur', details: [] } } } })
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    soundArrives()
    const view = openListening()

    expect(await within(view).findByText("Le titre n'a pas pu être relevé.")).toBeInTheDocument()
    expect(within(view).getByText('Titre non transmis par la radio')).toBeInTheDocument()
    expect(within(view).queryByText(/ne transmet pas/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Birima/)).not.toBeInTheDocument()
  })

  it('la radio suivante reste dans le lieu d’entrée et tourne en boucle', async () => {
    const { play } = stubAudio()
    stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    const view = openListening()
    await user.click(within(view).getByRole('button', { name: 'Radio suivante' }))

    expect(await within(view).findByText('Sabar FM')).toBeInTheDocument()
    expect(theAudio()).toHaveAttribute('src', 'https://sabar.example/live')

    await user.click(within(view).getByRole('button', { name: 'Radio suivante' }))
    expect(await within(view).findByText('Radio Teranga')).toBeInTheDocument()
    expect(play).toHaveBeenCalledTimes(3)
  })

  it('depuis un thème, la radio suivante reste dans le thème, même d’un autre lieu', async () => {
    stubAudio()
    stubApi({
      'GET /themes/highlife/stations': { status: 200, body: HIGHLIFE },
      'GET /stations/9/now-playing': nowPlaying(9, null),
      'GET /stations/10/now-playing': nowPlaying(10, null),
    })
    const user = userEvent.setup()
    renderApp('/themes/highlife')

    await user.click(await screen.findByRole('button', { name: 'Écouter Joy FM' }))
    const view = openListening()
    expect(within(view).getByRole('heading', { level: 2, name: 'Accra' })).toBeInTheDocument()
    await user.click(within(view).getByRole('button', { name: 'Radio suivante' }))

    expect(await within(view).findByRole('heading', { level: 2, name: 'Lagos' })).toBeInTheDocument()
    expect(within(view).getByText('Cool FM')).toBeInTheDocument()
    expect(within(view).getByText(/^Nigeria, /)).toBeInTheDocument()
    // Venue d'un thème, la radio garde le drapeau de son propre pays (ELS-78).
    expect(flagOf(view)).toBe('NG')
  })

  it('met en pause et reprend depuis la vue Écoute, en rechargeant le direct', async () => {
    const { play, pause, load } = stubAudio()
    stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    soundArrives()
    const view = openListening()
    load.mockClear()
    await user.click(within(view).getByRole('button', { name: 'Mettre en pause Radio Teranga' }))

    expect(within(view).getByText('En pause')).toBeInTheDocument()
    expect(pause).toHaveBeenCalled()
    // ELS-76 : la source reste branchée, sinon Chrome sur Android retire
    // les commandes de l'écran verrouillé.
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')
    expect(load).not.toHaveBeenCalled()

    await user.click(within(view).getByRole('button', { name: 'Écouter Radio Teranga' }))
    expect(play).toHaveBeenCalledTimes(2)
    // La reprise recharge le flux : on entend le direct, pas la suite d'avant.
    expect(load).toHaveBeenCalledOnce()
    expect(load.mock.invocationCallOrder[0]).toBeLessThan(play.mock.invocationCallOrder.at(-1))
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')
  })

  it('flux en panne : la cause en mots simples, « Réessayer » et la radio suivante du même lieu', async () => {
    const { play } = stubAudio()
    stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    const view = openListening()
    // L'élément audio signale qu'il ne sait pas lire ce flux (MediaError 4).
    Object.defineProperty(theAudio(), 'error', { value: { code: 4 }, configurable: true })
    fireEvent(theAudio(), new Event('error'))

    const alert = await within(view).findByRole('alert')
    expect(within(alert).getByText('Cette radio ne répond pas')).toBeInTheDocument()
    expect(within(alert).getByText(/n’émet pas en ce moment/)).toBeInTheDocument()
    // Pas de bouton « Signaler » : hors périmètre (C8).
    expect(within(alert).queryByRole('button', { name: /Signaler/ })).not.toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: 'Réessayer' }))
    expect(play).toHaveBeenCalledTimes(2)
    expect(within(view).queryByRole('alert')).not.toBeInTheDocument()

    fireEvent(theAudio(), new Event('error'))
    await user.click(await within(view).findByRole('button', { name: 'Radio suivante de Dakar' }))
    expect(await within(view).findByText('Sabar FM')).toBeInTheDocument()
  })

  it(`flux en panne aussi quand aucun son n'arrive au bout de ${STALL_TIMEOUT_MS / 1000} secondes`, async () => {
    stubAudio()
    stubDakar()
    renderApp('/lieux/3')
    const button = await screen.findByRole('button', { name: 'Écouter Radio Teranga' })
    // À mi-hauteur, la page de derrière reste utilisable.
    const view = openListening()

    vi.useFakeTimers()
    fireEvent.click(button)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STALL_TIMEOUT_MS)
    })

    expect(within(view).getByText('Radio en panne')).toBeInTheDocument()
    expect(theAudio()).not.toHaveAttribute('src')
  })

  it('le son arrivé à temps annule le délai de panne', async () => {
    stubAudio()
    stubDakar()
    renderApp('/lieux/3')
    const button = await screen.findByRole('button', { name: 'Écouter Radio Teranga' })

    vi.useFakeTimers()
    fireEvent.click(button)
    soundArrives()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STALL_TIMEOUT_MS * 2)
    })

    expect(screen.queryByText('Radio en panne')).not.toBeInTheDocument()
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')
  })

  it("un flux en direct qui s'arrête (le serveur de la radio coupe) est une panne : connexion coupée", async () => {
    stubAudio()
    stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    soundArrives()
    const view = openListening()
    fireEvent(theAudio(), new Event('ended'))

    const alert = await within(view).findByRole('alert')
    expect(within(alert).getByText(/La connexion à cette radio a été coupée/)).toBeInTheDocument()
  })

  it('son bloqué par le navigateur : message clair et bouton pour relancer', async () => {
    const blocked = Object.assign(new Error('play() refusé'), { name: 'NotAllowedError' })
    const { play } = stubAudio({ playError: blocked })
    stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    const view = openListening()

    const alert = await within(view).findByRole('alert')
    expect(within(alert).getByText('Votre navigateur a bloqué le son')).toBeInTheDocument()
    play.mockImplementation(() => Promise.resolve())
    await user.click(within(alert).getByRole('button', { name: 'Relancer le son' }))

    expect(play).toHaveBeenCalledTimes(2)
    expect(within(view).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('Media Session : le nom de la station, le titre seulement s’il est transmis, et les boutons', async () => {
    stubAudio()
    stubDakar()
    const handlers = {}
    const session = {
      metadata: null,
      playbackState: 'none',
      setActionHandler: (action, handler) => {
        handlers[action] = handler
      },
    }
    vi.stubGlobal('navigator', { ...navigator, mediaSession: session })
    vi.stubGlobal(
      'MediaMetadata',
      class {
        constructor(init) {
          Object.assign(this, init)
        }
      },
    )
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    expect(session.metadata).toMatchObject({ title: 'Radio Teranga', artist: '', album: 'Dakar, Sénégal' })

    soundArrives()
    // On attend la Media Session elle-même, pas le texte : le titre s'écrit
    // au rendu, mais l'écran verrouillé est mis à jour dans un effet React
    // (useEffect de PlayerProvider), qui passe juste après. Attendre le texte
    // laissait parfois lire l'ancienne valeur (test instable en CI le
    // 29/11/2026).
    await waitFor(() =>
      expect(session.metadata).toMatchObject({ title: 'Radio Teranga', artist: "Youssou N'Dour – Birima" }),
    )
    expect(session.playbackState).toBe('playing')

    act(() => handlers.pause())
    expect(session.playbackState).toBe('paused')
    act(() => handlers.nexttrack())
    expect(theAudio()).toHaveAttribute('src', 'https://sabar.example/live')
  })
})

// ELS-76 : sur Android, Chrome retire les commandes de l'écran verrouillé
// dès que l'élément audio n'a plus de source. La pause garde donc la
// source ; seules la panne, le changement de radio et l'arrêt complet la
// retirent (ou la remplacent).
describe('Lecteur en pause (ELS-76)', () => {
  // Ouvre la vue Écoute du tiroir, lance Radio Teranga depuis le tableau
  // de Dakar (derrière, toujours utilisable à mi-hauteur), attend le son,
  // et renvoie les faux de l'élément audio avec l'outil de clic, le
  // résultat de renderApp et la vue Écoute (mini).
  async function listenToTeranga() {
    const audio = stubAudio()
    stubDakar()
    const user = userEvent.setup()
    const view = renderApp('/lieux/3')
    const button = await screen.findByRole('button', { name: 'Écouter Radio Teranga' })
    const mini = openListening()
    await user.click(button)
    soundArrives()
    return { ...audio, user, view, mini }
  }

  // Pause venue d'ailleurs que nos boutons : le navigateur met l'élément en
  // pause (jsdom le dit déjà en pause : play() est simulé) puis l'annonce.
  function pausedFromOutside() {
    fireEvent(theAudio(), new Event('pause'))
  }

  it('une pause venue de l’écran verrouillé ou du casque garde la source, et la reprise recharge le direct', async () => {
    const { play, load, user, mini } = await listenToTeranga()
    load.mockClear()

    pausedFromOutside()

    expect(await within(mini).findByText('En pause')).toBeInTheDocument()
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')
    expect(load).not.toHaveBeenCalled()

    await user.click(within(mini).getByRole('button', { name: 'Écouter Radio Teranga' }))
    expect(load).toHaveBeenCalledOnce()
    expect(play).toHaveBeenCalledTimes(2)
    expect(within(mini).getByText('Connexion à la radio…')).toBeInTheDocument()
  })

  it('le délai de panne ne se déclenche pas pendant une pause, même prise pendant la connexion', async () => {
    stubAudio()
    stubDakar()
    renderApp('/lieux/3')
    const button = await screen.findByRole('button', { name: 'Écouter Radio Teranga' })
    const mini = openListening()

    vi.useFakeTimers()
    fireEvent.click(button)
    // Pause avant que le son n'arrive : le délai de panne était armé.
    fireEvent.click(within(mini).getByRole('button', { name: 'Mettre en pause Radio Teranga' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STALL_TIMEOUT_MS * 3)
    })

    expect(within(mini).getByText('En pause')).toBeInTheDocument()
    expect(screen.queryByText('Radio en panne')).not.toBeInTheDocument()
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')
  })

  it('les événements reçus pendant la pause (waiting, error, ended) ne déclarent pas de panne', async () => {
    const { user, mini } = await listenToTeranga()
    await user.click(within(mini).getByRole('button', { name: 'Mettre en pause Radio Teranga' }))

    vi.useFakeTimers()
    // Le serveur de la radio peut couper un auditeur qui ne lit plus.
    fireEvent(theAudio(), new Event('waiting'))
    Object.defineProperty(theAudio(), 'error', { value: { code: 2 }, configurable: true })
    fireEvent(theAudio(), new Event('error'))
    fireEvent(theAudio(), new Event('ended'))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STALL_TIMEOUT_MS * 2)
    })

    expect(within(mini).getByText('En pause')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')
  })

  it('une panne retire toujours la source', async () => {
    const { mini } = await listenToTeranga()
    Object.defineProperty(theAudio(), 'error', { value: { code: 2 }, configurable: true })
    fireEvent(theAudio(), new Event('error'))

    expect(await within(mini).findByText('Radio en panne')).toBeInTheDocument()
    expect(theAudio()).not.toHaveAttribute('src')
  })

  it('changer de radio pendant la pause remplace la source et recharge', async () => {
    const { load, play, user, mini } = await listenToTeranga()
    await user.click(within(mini).getByRole('button', { name: 'Mettre en pause Radio Teranga' }))
    load.mockClear()

    await user.click(within(mini).getByRole('button', { name: 'Radio suivante' }))

    expect(theAudio()).toHaveAttribute('src', 'https://sabar.example/live')
    expect(load).toHaveBeenCalledOnce()
    expect(play).toHaveBeenCalledTimes(2)
  })

  it('l’arrêt complet (le lecteur disparaît) retire la source, même en pause', async () => {
    const { user, mini, view } = await listenToTeranga()
    await user.click(within(mini).getByRole('button', { name: 'Mettre en pause Radio Teranga' }))
    const audio = theAudio()

    view.unmount()

    // Sans cela, un élément retiré de la page pourrait garder la connexion.
    expect(audio).not.toHaveAttribute('src')
  })

  it('Media Session pendant la pause : la radio et ses trois boutons restent, état « paused »', async () => {
    const handlers = {}
    const session = {
      metadata: null,
      playbackState: 'none',
      setActionHandler: (action, handler) => {
        handlers[action] = handler
      },
    }
    vi.stubGlobal('navigator', { ...navigator, mediaSession: session })
    vi.stubGlobal(
      'MediaMetadata',
      class {
        constructor(init) {
          Object.assign(this, init)
        }
      },
    )
    const { load } = await listenToTeranga()
    load.mockClear()

    act(() => handlers.pause())

    expect(session.playbackState).toBe('paused')
    expect(session.metadata).toMatchObject({ title: 'Radio Teranga', album: 'Dakar, Sénégal' })
    expect(handlers.play).toBeTypeOf('function')
    expect(handlers.pause).toBeTypeOf('function')
    expect(handlers.nexttrack).toBeTypeOf('function')
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')

    // Le bouton lecture de l'écran verrouillé recharge le direct.
    act(() => handlers.play())
    expect(load).toHaveBeenCalledOnce()
    expect(session.playbackState).toBe('playing')
  })
})
