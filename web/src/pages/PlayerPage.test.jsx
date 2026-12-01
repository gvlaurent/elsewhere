// Tests du lecteur (ELS-25, ELS-65, ELS-76) sur l'application entière,
// avec une fausse API et un faux son : lancer une radio depuis un lieu ou
// un thème, mini-lecteur, écran Lecteur, titre en cours, radio suivante,
// flux en panne, son bloqué, Media Session, pause qui garde la source
// (ELS-76). La route du titre en cours (ELS-71) est simulée.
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

// Le son arrive : l'élément audio annonce « playing ».
function soundArrives() {
  fireEvent(theAudio(), new Event('playing'))
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Lecteur', () => {
  it('sans radio en cours, dit qu’il n’y a rien et mène aux lieux', async () => {
    stubApi()
    renderApp('/lecteur')

    expect(await screen.findByRole('heading', { name: 'Lecteur' })).toBeInTheDocument()
    expect(screen.getByText(/Aucune radio en cours/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Choisir un lieu' })).toHaveAttribute('href', '/lieux')
  })

  it("rien ne démarre seul : ouvrir un lieu ne lance aucun son", async () => {
    const { play } = stubAudio()
    stubDakar()
    renderApp('/lieux/3')

    await screen.findByRole('button', { name: 'Écouter Radio Teranga' })
    expect(play).not.toHaveBeenCalled()
    expect(theAudio()).not.toHaveAttribute('src')
  })

  it('lance une station du tableau du direct : mini-lecteur, puis écran Lecteur complet', async () => {
    const { play } = stubAudio()
    const fetchMock = stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    expect(play).toHaveBeenCalledOnce()
    // Le son ne passe pas par l'API : l'élément audio lit le flux de la station.
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')

    const mini = screen.getByRole('region', { name: 'Mini-lecteur' })
    expect(within(mini).getByText('Connexion à la radio…')).toBeInTheDocument()
    // Pas de titre demandé avant que le son soit là.
    expect(callsTo(fetchMock, 'GET', '/stations/1/now-playing')).toHaveLength(0)

    soundArrives()
    expect(await within(mini).findByText("Youssou N'Dour – Birima")).toBeInTheDocument()
    // Le mini-lecteur montre le drapeau du pays de la radio (ELS-78).
    expect(flagOf(mini)).toBe('SN')
    expect(callsTo(fetchMock, 'GET', '/stations/1/now-playing')).toHaveLength(1)

    await user.click(within(mini).getByRole('link', { name: /Radio Teranga/ }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Radio Teranga' })).toBeInTheDocument()
    expect(screen.getByText(/^Dakar, Sénégal · \d{1,2} h \d{2} heure locale$/)).toBeInTheDocument()
    // La vignette de la carte de la station est le drapeau de son pays.
    expect(flagOf(document.querySelector('.station-card'))).toBe('SN')
    expect(screen.getByText("Youssou N'Dour – Birima")).toBeInTheDocument()
    expect(screen.getByText('Titre relevé il y a 2 minutes')).toBeInTheDocument()
    // L'état de lecture est écrit et annoncé (role="status").
    expect(screen.getByText('En direct')).toHaveAttribute('role', 'status')
    expect(screen.getByRole('link', { name: 'Dakar' })).toHaveAttribute('href', '/lieux/3')
    // Le mini-lecteur se cache sur l'écran Lecteur.
    expect(screen.queryByRole('region', { name: 'Mini-lecteur' })).not.toBeInTheDocument()
  })

  it("écrit « Titre non transmis par la radio » quand la station ne transmet pas de titre lisible", async () => {
    stubAudio()
    stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Sabar FM' }))
    soundArrives()
    await user.click(screen.getByRole('link', { name: /Sabar FM/ }))

    expect(await screen.findByText('Cette radio ne transmet pas de titre lisible en ce moment.')).toBeInTheDocument()
    expect(screen.getByText('Titre non transmis par la radio')).toBeInTheDocument()
  })

  it("quand l'appel du titre échoue : « Titre non transmis par la radio », sans accuser la radio ni montrer d'ancien titre", async () => {
    stubAudio()
    stubDakar({ 'GET /stations/1/now-playing': { status: 500, body: { error: { message: 'Erreur', details: [] } } } })
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    soundArrives()
    await user.click(screen.getByRole('link', { name: /Radio Teranga/ }))

    expect(await screen.findByText("Le titre n'a pas pu être relevé.")).toBeInTheDocument()
    expect(screen.getByText('Titre non transmis par la radio')).toBeInTheDocument()
    expect(screen.queryByText(/ne transmet pas/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Birima/)).not.toBeInTheDocument()
  })

  it('la radio suivante reste dans le lieu d’entrée et tourne en boucle', async () => {
    const { play } = stubAudio()
    stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    await user.click(screen.getByRole('link', { name: /Radio Teranga/ }))
    await user.click(await screen.findByRole('button', { name: 'Radio suivante' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Sabar FM' })).toBeInTheDocument()
    expect(theAudio()).toHaveAttribute('src', 'https://sabar.example/live')

    await user.click(screen.getByRole('button', { name: 'Radio suivante' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Radio Teranga' })).toBeInTheDocument()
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
    await user.click(screen.getByRole('link', { name: /Joy FM/ }))
    expect(screen.getByRole('link', { name: 'Highlife' })).toHaveAttribute('href', '/themes/highlife')
    await user.click(screen.getByRole('button', { name: 'Radio suivante' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Cool FM' })).toBeInTheDocument()
    expect(screen.getByText(/^Lagos, Nigeria · /)).toBeInTheDocument()
    // Venue d'un thème, la radio garde le drapeau de son propre pays (ELS-78).
    expect(flagOf(document.querySelector('.station-card'))).toBe('NG')
  })

  it('met en pause et reprend depuis l’écran Lecteur, en rechargeant le direct', async () => {
    const { play, pause, load } = stubAudio()
    stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    soundArrives()
    await user.click(screen.getByRole('link', { name: /Radio Teranga/ }))
    load.mockClear()
    await user.click(await screen.findByRole('button', { name: 'Mettre en pause Radio Teranga' }))

    expect(screen.getByText('En pause')).toBeInTheDocument()
    expect(pause).toHaveBeenCalled()
    // ELS-76 : la source reste branchée, sinon Chrome sur Android retire
    // les commandes de l'écran verrouillé.
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')
    expect(load).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Écouter Radio Teranga' }))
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
    await user.click(screen.getByRole('link', { name: /Radio Teranga/ }))
    // L'élément audio signale qu'il ne sait pas lire ce flux (MediaError 4).
    Object.defineProperty(theAudio(), 'error', { value: { code: 4 }, configurable: true })
    fireEvent(theAudio(), new Event('error'))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Cette radio ne répond pas')).toBeInTheDocument()
    expect(within(alert).getByText(/n’émet pas en ce moment/)).toBeInTheDocument()
    // Pas de bouton « Signaler » : hors périmètre (C8).
    expect(within(alert).queryByRole('button', { name: /Signaler/ })).not.toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: 'Réessayer' }))
    expect(play).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    fireEvent(theAudio(), new Event('error'))
    await user.click(await screen.findByRole('button', { name: 'Radio suivante de Dakar' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Sabar FM' })).toBeInTheDocument()
  })

  it(`flux en panne aussi quand aucun son n'arrive au bout de ${STALL_TIMEOUT_MS / 1000} secondes`, async () => {
    stubAudio()
    stubDakar()
    renderApp('/lieux/3')
    const button = await screen.findByRole('button', { name: 'Écouter Radio Teranga' })

    vi.useFakeTimers()
    fireEvent.click(button)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STALL_TIMEOUT_MS)
    })

    const mini = screen.getByRole('region', { name: 'Mini-lecteur' })
    expect(within(mini).getByText('Radio en panne')).toBeInTheDocument()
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
    await user.click(screen.getByRole('link', { name: /Radio Teranga/ }))
    fireEvent(theAudio(), new Event('ended'))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText(/La connexion à cette radio a été coupée/)).toBeInTheDocument()
  })

  it('son bloqué par le navigateur : message clair et bouton pour relancer', async () => {
    const blocked = Object.assign(new Error('play() refusé'), { name: 'NotAllowedError' })
    const { play } = stubAudio({ playError: blocked })
    stubDakar()
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    await user.click(screen.getByRole('link', { name: /Radio Teranga/ }))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Votre navigateur a bloqué le son')).toBeInTheDocument()
    play.mockImplementation(() => Promise.resolve())
    await user.click(within(alert).getByRole('button', { name: 'Relancer le son' }))

    expect(play).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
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
  // Lance Radio Teranga depuis Dakar, attend le son, et renvoie les faux de
  // l'élément audio avec l'outil de clic et le résultat de renderApp.
  async function listenToTeranga() {
    const audio = stubAudio()
    stubDakar()
    const user = userEvent.setup()
    const view = renderApp('/lieux/3')
    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    soundArrives()
    return { ...audio, user, view, mini: screen.getByRole('region', { name: 'Mini-lecteur' }) }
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

    vi.useFakeTimers()
    fireEvent.click(button)
    const mini = screen.getByRole('region', { name: 'Mini-lecteur' })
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
    await user.click(within(mini).getByRole('link', { name: /Radio Teranga/ }))
    load.mockClear()

    await user.click(await screen.findByRole('button', { name: 'Radio suivante' }))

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
