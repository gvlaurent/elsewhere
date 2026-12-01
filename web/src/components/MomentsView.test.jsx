// Tests de la vue Mes moments de la colonne, sur ordinateur (ELS-104,
// refonte Atlas) : la liste (tampon rond, radio, ville et heure sur place,
// titre ou « Titre non transmis »), une seule lecture des moments, le clic
// sur une ligne qui relance la radio pendant le geste, et la suppression
// avec « Annuler » pendant 5 secondes (fausses minuteries). Sur téléphone,
// la même vue s'ouvre dans le tiroir (PassportDrawer.test.jsx, ELS-110).
// Après relecture : liste des lieux ou liste du thème pas encore lues au
// moment du clic, et lignes qui ne se redessinent pas à chaque changement
// du lecteur.
import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { stampStyle } from '../passport/stamp-style.js'
import { cityKey } from '../passport/week-stamps.js'
import { MEMBER, callsTo, renderApp, stubApi, stubAudio, stubMedia, theAudio } from '../test-utils.jsx'

// stampStyle reste la vraie fonction, mais espionnée : chaque ligne
// dessinée l'appelle une fois. Compter ses appels dit combien de lignes ont
// été redessinées (voir « les lignes ne se redessinent pas »).
vi.mock('../passport/stamp-style.js', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, stampStyle: vi.fn(actual.stampStyle) }
})

const CONNECTED = { 'GET /auth/me': { status: 200, body: { user: MEMBER } } }

const LAGOS = { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos', latitude: 6.45, longitude: 3.39, stationCount: 1 }
const DAKAR = { id: 3, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar', latitude: 14.7, longitude: -17.4, stationCount: 1 }
// Lima n'a plus de radio en direct : elle n'est pas dans la liste des lieux.
const LIMA = { name: 'Lima', countryCode: 'PE', countryName: 'Pérou' }

const LAGOS_GROOVE = { id: 21, name: 'Lagos Groove', streamUrl: 'https://flux.example/groove', homepageUrl: null, title: null }
const SABAR_FM = { id: 31, name: 'Sabar FM', streamUrl: 'https://flux.example/sabar', homepageUrl: null, title: null }

// Un moment comme l'API le renvoie.
function moment(id, place, station, { trackTitle = null, localTime = '2026-11-30T23:40:00' } = {}) {
  return {
    id, stationId: station.id, themeId: null, stationName: station.name, placeName: place.name,
    countryCode: place.countryCode, countryName: place.countryName, themeName: null, trackTitle,
    keptAt: '2026-11-30T22:40:00.000Z', localTime,
  }
}

// Quatre moments, du plus récent au plus ancien :
// - Lagos Groove à Lagos, avec un titre ;
// - Sabar FM à Dakar, sans titre ;
// - une radio de Lima, ville qui n'est plus sur la carte ;
// - Beat FM à Lagos, radio qui n'est plus en direct (absente du tableau).
const MOMENTS = () => [
  moment(4, LAGOS, LAGOS_GROOVE, { trackTitle: 'Fela Kuti – Zombie' }),
  moment(3, DAKAR, SABAR_FM, { localTime: '2026-11-29T07:05:00' }),
  moment(2, LIMA, { id: 41, name: 'Radio Lima' }, { localTime: '2026-11-20T18:00:00' }),
  moment(1, LAGOS, { id: 22, name: 'Beat FM' }, { localTime: '2026-11-19T12:00:00' }),
]

const API = {
  ...CONNECTED,
  'GET /themes': { status: 200, body: { themes: [{ slug: 'jazz', name: 'Jazz', stationCount: 1 }] } },
  'GET /places': { status: 200, body: { places: [LAGOS, DAKAR] } },
  // Le thème Jazz n'a qu'une ville : Dakar.
  'GET /places?theme=jazz': { status: 200, body: { places: [DAKAR] } },
  'GET /places/2/stations': { status: 200, body: { place: LAGOS, stations: [LAGOS_GROOVE] } },
  'GET /places/3/stations': { status: 200, body: { place: DAKAR, stations: [SABAR_FM] } },
  'GET /places/3/stations?theme=jazz': { status: 200, body: { place: DAKAR, stations: [SABAR_FM] } },
  'GET /moments': { status: 200, body: { moments: MOMENTS() } },
  'DELETE /moments/4': { status: 204 },
  'DELETE /moments/3': { status: 204 },
}

// Ouvre /moments en version ordinateur et attend la liste. Reçoit les
// réponses de l'API à changer ; renvoie le faux fetch.
async function openMoments(overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi({ ...API, ...overrides })
  renderApp('/moments')
  await screen.findByRole('list', { name: 'Tous mes moments' })
  return fetchMock
}

const column = () => screen.getByRole('region', { name: 'Passeport' })
const list = () => within(column()).getByRole('list', { name: 'Tous mes moments' })
const rows = () => within(list()).getAllByRole('listitem')
const rowOf = (stationName) => rows().find((row) => row.textContent.includes(stationName))
const replayButton = (stationName) => within(column()).getByRole('button', { name: new RegExp(`^Réécouter ${stationName},`) })
const trash = (stationName) => within(column()).getByRole('button', { name: `Supprimer le moment de ${stationName}` })
const deletionRegion = () => within(column()).getByTestId('moment-deletion')
const lagosPoint = () => screen.getByRole('button', { name: 'Lagos, Nigeria, 1 radio' })
const dakarPoint = () => screen.getByRole('button', { name: 'Dakar, Sénégal, 1 radio' })
// Le point de Dakar (élément de liste de la carte), qui porte le pointillé
// d'une ville tamponnée.
const dakarMarker = () => dakarPoint().closest('li')
const themeChip = (name) => within(screen.getByRole('group', { name: 'Thèmes' })).getByRole('button', { name })

// Une réponse de l'API qui n'arrive que quand le test le décide. Renvoie
// { route, answer } : route va dans les réponses de stubApi, answer(réponse)
// la livre.
function slowRoute() {
  let answer
  const pending = new Promise((resolve) => {
    answer = resolve
  })
  return { route: () => pending, answer }
}

// Attend que le tableau du direct d'une ville, lu d'avance, soit arrivé.
async function boardRead(fetchMock, path) {
  await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', path)).toHaveLength(1))
  await act(async () => {})
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Vue Mes moments (ordinateur) : la liste', () => {
  it('le titre, « Retour au passeport », le sous-titre et une ligne par moment, du plus récent au plus ancien', async () => {
    await openMoments()

    expect(within(column()).getByRole('heading', { level: 1, name: 'Mes moments' })).toBeInTheDocument()
    expect(within(column()).getByRole('link', { name: 'Retour au passeport' })).toHaveAttribute('href', '/passeport')
    // Plus de « Retour à l'écoute » générique de la colonne : la vue a le sien.
    expect(within(column()).queryByRole('link', { name: 'Retour à l’écoute' })).not.toBeInTheDocument()
    expect(within(column()).getByText('4 tampons, du plus récent au plus ancien. Toi seul les vois.')).toBeInTheDocument()
    expect(rows().map((row) => within(row).getAllByRole('button')[0].getAttribute('aria-label'))).toEqual([
      'Réécouter Lagos Groove, Lagos, 30 nov., 23 h 40, titre : Fela Kuti – Zombie',
      'Réécouter Sabar FM, Dakar, 29 nov., 7 h 05, titre non transmis',
      'Réécouter Radio Lima, Lima, 20 nov., 18 h 00, titre non transmis',
      'Réécouter Beat FM, Lagos, 19 nov., 12 h 00, titre non transmis',
    ])
  })

  it('une ligne : le tampon rond du pays au dessin de sa ville, la radio, « ville, date, heure sur place » et le titre tel quel', async () => {
    await openMoments()
    const row = rowOf('Lagos Groove')

    const stamp = row.querySelector('.moment-stamp')
    expect(stamp).toHaveTextContent('NG')
    // Le même dessin que les tampons de la semaine : clé de ville commune.
    const { color, line, angle } = stampStyle(cityKey('NG', 'Lagos'))
    expect(stamp).toHaveClass(`stamp--${color}`, `moment-stamp--${line}`)
    expect(stamp.style.getPropertyValue('--stamp-angle')).toBe(`${angle}deg`)
    expect(within(row).getByText('Lagos Groove')).toBeInTheDocument()
    expect(within(row).getByText('30 nov., 23 h 40')).toHaveAttribute('datetime', '2026-11-30T23:40:00')
    expect(row).toHaveTextContent('Lagos, 30 nov., 23 h 40')
    expect(within(row).getByText('Fela Kuti – Zombie')).toBeInTheDocument()
  })

  it('sans titre gardé : « Titre non transmis » en italique, jamais un titre inventé', async () => {
    await openMoments()

    const missing = within(rowOf('Sabar FM')).getByText('Titre non transmis')
    expect(missing.tagName).toBe('EM')
  })

  it('chaque corbeille est un bouton nommé avec sa radio', async () => {
    await openMoments()

    expect(trash('Lagos Groove').tagName).toBe('BUTTON')
    expect(trash('Sabar FM')).toBeInTheDocument()
    expect(trash('Radio Lima')).toBeInTheDocument()
  })

  it('une seule lecture des moments : la vue lit la liste partagée avec la carte', async () => {
    const fetchMock = await openMoments()
    await act(async () => {})

    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(1)
  })

  it('aucun moment : « Ton passeport est vierge. Tamponne un moment depuis la vue Écoute. »', async () => {
    stubMedia({ desktop: true, finePointer: true })
    stubApi({ ...API, 'GET /moments': { status: 200, body: { moments: [] } } })
    renderApp('/moments')

    expect(await within(column()).findByText('Ton passeport est vierge. Tamponne un moment depuis la vue Écoute.')).toBeInTheDocument()
    expect(within(column()).queryByRole('list', { name: 'Tous mes moments' })).not.toBeInTheDocument()
  })

  it('sans compte : l’invitation à se connecter, sans rien demander à l’API des moments', async () => {
    stubMedia({ desktop: true, finePointer: true })
    const fetchMock = stubApi({ ...API, 'GET /auth/me': { status: 401, body: { error: { message: 'Connexion requise', details: [] } } } })
    renderApp('/moments')

    expect(await within(column()).findByText('Ton passeport est privé.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(0)
  })
})

describe('Vue Mes moments (ordinateur) : clic sur une ligne, la radio se relance', () => {
  it('tableau déjà lu (survol) : la radio du moment joue pendant le clic même, la ville est choisie, la vue reste ouverte', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openMoments()
    await user.hover(replayButton('Lagos Groove'))
    await boardRead(fetchMock, '/places/2/stations')

    // fireEvent : un clic seul, sans rien attendre après lui.
    fireEvent.click(replayButton('Lagos Groove'))

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/groove')
    expect(lagosPoint()).toHaveAttribute('aria-pressed', 'true')
    // On reste dans Mes moments ; le mini-lecteur montre la radio.
    expect(within(column()).getByRole('heading', { level: 1, name: 'Mes moments' })).toBeInTheDocument()
    expect(within(column()).getByRole('region', { name: 'Mini-lecteur' })).toHaveTextContent('Lagos Groove')
  })

  it('tableau pas encore lu : aucun son, « Choisis-le encore pour écouter », la lecture part, et le clic suivant joue', async () => {
    const { play } = stubAudio()
    const fetchMock = await openMoments()

    fireEvent.click(replayButton('Sabar FM'))

    expect(play).not.toHaveBeenCalled()
    expect(dakarPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(within(rowOf('Sabar FM')).getByRole('status')).toHaveTextContent('Choisis-le encore pour écouter.')
    await boardRead(fetchMock, '/places/3/stations')

    fireEvent.click(replayButton('Sabar FM'))

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/sabar')
    expect(within(rowOf('Sabar FM')).getByRole('status')).toHaveTextContent('')
  })

  it('liste des lieux pas encore lue : « Choisis-le encore pour écouter », la ville est lue d’avance dès que la liste arrive, et le clic suivant joue', async () => {
    const { play } = stubAudio()
    const places = slowRoute()
    const fetchMock = await openMoments({ 'GET /places': places.route })

    fireEvent.click(replayButton('Sabar FM'))

    expect(play).not.toHaveBeenCalled()
    expect(within(rowOf('Sabar FM')).getByRole('status')).toHaveTextContent('Choisis-le encore pour écouter.')
    // La liste des lieux arrive : le tableau de Dakar est lu sans autre geste.
    await act(async () => places.answer({ status: 200, body: { places: [LAGOS, DAKAR] } }))
    await boardRead(fetchMock, '/places/3/stations')

    fireEvent.click(replayButton('Sabar FM'))

    expect(play).toHaveBeenCalledTimes(1)
    expect(theAudio()).toHaveAttribute('src', 'https://flux.example/sabar')
  })

  it('la radio joue déjà : rien n’est relancé', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openMoments()
    await user.hover(replayButton('Lagos Groove'))
    await boardRead(fetchMock, '/places/2/stations')
    fireEvent.click(replayButton('Lagos Groove'))
    // Le lecteur passe à « en cours » quand le son part (événement playing).
    fireEvent.playing(theAudio())

    fireEvent.click(replayButton('Lagos Groove'))

    expect(play).toHaveBeenCalledTimes(1)
  })

  it('ville qui n’est plus sur la carte : un message dans la ligne, aucun son, aucune erreur', async () => {
    const { play } = stubAudio()
    const fetchMock = await openMoments()

    fireEvent.click(replayButton('Radio Lima'))

    expect(play).not.toHaveBeenCalled()
    expect(within(rowOf('Radio Lima')).getByRole('status')).toHaveTextContent('Lima n’est plus sur la carte.')
    expect(fetchMock.mock.calls.filter(([url]) => /stations/.test(url))).toHaveLength(0)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('radio qui n’est plus en direct : un message dans la ligne, aucun son, aucune autre radio lancée à sa place', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openMoments()
    await user.hover(replayButton('Beat FM'))
    await boardRead(fetchMock, '/places/2/stations')

    fireEvent.click(replayButton('Beat FM'))

    expect(play).not.toHaveBeenCalled()
    expect(within(rowOf('Beat FM')).getByRole('status')).toHaveTextContent('Cette radio n’est plus en direct.')
  })

  it('un thème choisi sur la carte qui n’a pas la ville du moment : la radio joue, le filtre revient à « Tout », c’est dit', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openMoments()
    await user.click(within(screen.getByRole('group', { name: 'Thèmes' })).getByRole('button', { name: 'Jazz' }))
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/places?theme=jazz')).toHaveLength(1))
    await act(async () => {})
    await user.hover(replayButton('Lagos Groove'))
    await boardRead(fetchMock, '/places/2/stations')

    fireEvent.click(replayButton('Lagos Groove'))

    expect(play).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Lagos n’a aucune radio du thème Jazz : le filtre revient à « Tout ».')).toBeInTheDocument()
    expect(lagosPoint()).toHaveAttribute('aria-pressed', 'true')
  })

  it('liste du thème pas encore lue : la radio joue, le filtre attend sa liste, puis revient à « Tout » si la ville n’en fait pas partie', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const jazz = slowRoute()
    const fetchMock = await openMoments({ 'GET /places?theme=jazz': jazz.route })
    await user.hover(replayButton('Lagos Groove'))
    await boardRead(fetchMock, '/places/2/stations')
    await user.click(themeChip('Jazz'))

    fireEvent.click(replayButton('Lagos Groove'))

    expect(play).toHaveBeenCalledTimes(1)
    // Rien n'est encore décidé : on ne sait pas si Lagos a une radio de jazz.
    expect(themeChip('Jazz')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText(/le filtre revient à « Tout »/)).not.toBeInTheDocument()

    await act(async () => jazz.answer({ status: 200, body: { places: [DAKAR] } }))

    expect(await screen.findByText('Lagos n’a aucune radio du thème Jazz : le filtre revient à « Tout ».')).toBeInTheDocument()
    expect(themeChip('Tout')).toHaveAttribute('aria-pressed', 'true')
    expect(lagosPoint()).toHaveAttribute('aria-pressed', 'true')
  })

  it('liste du thème pas encore lue, ville du thème : le filtre reste, la ville reste choisie, sans message', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const jazz = slowRoute()
    const fetchMock = await openMoments({ 'GET /places?theme=jazz': jazz.route })
    await user.hover(replayButton('Sabar FM'))
    await boardRead(fetchMock, '/places/3/stations')
    await user.click(themeChip('Jazz'))

    fireEvent.click(replayButton('Sabar FM'))
    await act(async () => jazz.answer({ status: 200, body: { places: [DAKAR] } }))

    expect(play).toHaveBeenCalledTimes(1)
    expect(themeChip('Jazz')).toHaveAttribute('aria-pressed', 'true')
    expect(dakarPoint()).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText(/Dakar n’a aucune radio/)).not.toBeInTheDocument()
  })

  it('les lignes ne se redessinent pas quand seul le lecteur change (le son part, un titre arrive)', async () => {
    stubAudio()
    const user = userEvent.setup()
    const fetchMock = await openMoments()
    await user.hover(replayButton('Lagos Groove'))
    await boardRead(fetchMock, '/places/2/stations')
    fireEvent.click(replayButton('Lagos Groove'))
    await act(async () => {})
    const drawnBefore = stampStyle.mock.calls.length

    // Le lecteur passe à « en cours » : seul son état change.
    fireEvent.playing(theAudio())
    await act(async () => {})

    expect(stampStyle.mock.calls.length).toBe(drawnBefore)
  })

  it('les lignes ne se redessinent pas quand la radio transmet un nouveau titre', async () => {
    // Le titre n'est pas écrit dans la colonne de l'ordinateur : on le lit
    // là où le lecteur le donne au système (Media Session, ADR-0011).
    const session = { metadata: null, setActionHandler: vi.fn() }
    Object.defineProperty(navigator, 'mediaSession', { value: session, configurable: true })
    vi.stubGlobal('MediaMetadata', class {
      constructor(fields) {
        Object.assign(this, fields)
      }
    })
    onTestFinished(() => delete navigator.mediaSession)
    stubAudio()
    const user = userEvent.setup()
    const title = slowRoute()
    const fetchMock = await openMoments({ 'GET /stations/21/now-playing': title.route })
    await user.hover(replayButton('Lagos Groove'))
    await boardRead(fetchMock, '/places/2/stations')
    fireEvent.click(replayButton('Lagos Groove'))
    fireEvent.playing(theAudio())
    await vi.waitFor(() => expect(callsTo(fetchMock, 'GET', '/stations/21/now-playing')).toHaveLength(1))
    await act(async () => {})
    const drawnBefore = stampStyle.mock.calls.length

    // Le titre lu par la radio arrive : seul le lecteur change.
    await act(async () =>
      title.answer({ status: 200, body: { stationId: 21, title: 'Fela Kuti – Zombie', readAt: new Date().toISOString() } }),
    )

    expect(session.metadata.artist).toBe('Fela Kuti – Zombie')
    expect(stampStyle.mock.calls.length).toBe(drawnBefore)
  })

  it('liste du thème en erreur : le filtre ne revient pas à « Tout » plus tard, même quand la liste finit par arriver', async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    const firstJazz = slowRoute()
    let jazzCalls = 0
    // Première lecture de la liste Jazz : lente, puis en erreur. Les
    // suivantes : Dakar seule.
    const jazzRoute = () => {
      jazzCalls += 1
      return jazzCalls === 1 ? firstJazz.route() : { status: 200, body: { places: [DAKAR] } }
    }
    const fetchMock = await openMoments({ 'GET /places?theme=jazz': jazzRoute })
    await user.hover(replayButton('Lagos Groove'))
    await boardRead(fetchMock, '/places/2/stations')
    await user.click(themeChip('Jazz'))
    fireEvent.click(replayButton('Lagos Groove'))
    expect(play).toHaveBeenCalledTimes(1)

    await act(async () => firstJazz.answer({ status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } }))
    // « Réessayer » : la liste arrive enfin, sans Lagos.
    // Le « Réessayer » de la liste du thème (celui des radios de Lagos dans
    // ce thème, non prévues par le test, s'affiche aussi).
    const themeError = (await screen.findByText('Erreur interne du serveur')).closest('.load-error')
    await user.click(within(themeError).getByRole('button', { name: 'Réessayer' }))
    await vi.waitFor(() => expect(jazzCalls).toBe(2))
    await act(async () => {})

    expect(screen.queryByText(/le filtre revient à « Tout »/)).not.toBeInTheDocument()
    expect(themeChip('Jazz')).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('Vue Mes moments (ordinateur) : supprimer, avec « Annuler » pendant 5 secondes', () => {
  // Fausses minuteries : le temps n'avance que quand le test le dit.
  function fakeTimers() {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    return userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  }

  it('la ligne disparaît tout de suite, « Moment supprimé » et « Annuler » s’affichent ; DELETE part après 5 s seulement', async () => {
    const user = fakeTimers()
    const fetchMock = await openMoments()

    await user.click(trash('Lagos Groove'))

    expect(rowOf('Lagos Groove')).toBeUndefined()
    expect(rows()).toHaveLength(3)
    expect(within(column()).getByText('3 tampons, du plus récent au plus ancien. Toi seul les vois.')).toBeInTheDocument()
    expect(deletionRegion()).toHaveAttribute('aria-live', 'polite')
    expect(deletionRegion()).toHaveTextContent('Moment supprimé')
    expect(within(deletionRegion()).getByRole('button', { name: 'Annuler' })).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(4900))
    expect(callsTo(fetchMock, 'DELETE', '/moments/4')).toHaveLength(0)

    await act(async () => vi.advanceTimersByTime(100))
    expect(callsTo(fetchMock, 'DELETE', '/moments/4')).toHaveLength(1)
    expect(within(deletionRegion()).queryByRole('button', { name: 'Annuler' })).not.toBeInTheDocument()
    expect(rowOf('Lagos Groove')).toBeUndefined()
  })

  it('« Annuler » remet la ligne à sa place, sans aucun appel', async () => {
    const user = fakeTimers()
    const fetchMock = await openMoments()
    await user.click(trash('Sabar FM'))

    await user.click(within(deletionRegion()).getByRole('button', { name: 'Annuler' }))
    await act(async () => vi.advanceTimersByTime(10_000))

    expect(rows().map((row) => row.querySelector('.moment-line__station').textContent)).toEqual([
      'Lagos Groove',
      'Sabar FM',
      'Radio Lima',
      'Beat FM',
    ])
    expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'DELETE')).toHaveLength(0)
  })

  it('un autre moment supprimé avant les 5 s : la suppression en attente part aussitôt', async () => {
    const user = fakeTimers()
    const fetchMock = await openMoments()
    await user.click(trash('Lagos Groove'))
    act(() => vi.advanceTimersByTime(1000))

    await user.click(trash('Sabar FM'))

    expect(callsTo(fetchMock, 'DELETE', '/moments/4')).toHaveLength(1)
    expect(callsTo(fetchMock, 'DELETE', '/moments/3')).toHaveLength(0)
    await act(async () => vi.advanceTimersByTime(5000))
    expect(callsTo(fetchMock, 'DELETE', '/moments/3')).toHaveLength(1)
  })

  it('la vue se ferme avant les 5 s (« Retour au passeport ») : la suppression part aussitôt', async () => {
    const user = fakeTimers()
    const fetchMock = await openMoments({
      'GET /passport': { status: 200, body: { countries: [] } },
    })
    await user.click(trash('Lagos Groove'))

    await user.click(within(column()).getByRole('link', { name: 'Retour au passeport' }))

    expect(callsTo(fetchMock, 'DELETE', '/moments/4')).toHaveLength(1)
  })

  it('l’onglet se ferme (pagehide) : la suppression part avec keepalive et les en-têtes du client de l’API', async () => {
    const user = fakeTimers()
    const fetchMock = await openMoments()
    await user.click(trash('Lagos Groove'))

    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })

    const calls = callsTo(fetchMock, 'DELETE', '/moments/4')
    expect(calls).toHaveLength(1)
    const [url, options] = calls[0]
    expect(url).toBe('/api/moments/4')
    expect(options).toMatchObject({ method: 'DELETE', credentials: 'same-origin', keepalive: true })
    // Elle n'est pas envoyée une seconde fois à la fin des 5 s.
    await act(async () => vi.advanceTimersByTime(5000))
    expect(callsTo(fetchMock, 'DELETE', '/moments/4')).toHaveLength(1)
  })

  it('DELETE échoue : la ligne revient à sa place, avec un message', async () => {
    const user = fakeTimers()
    await openMoments({
      'DELETE /moments/4': { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } },
    })
    await user.click(trash('Lagos Groove'))

    await act(async () => vi.advanceTimersByTime(5000))

    expect(await within(column()).findByRole('alert')).toHaveTextContent(
      'Le moment de Lagos Groove n’a pas pu être supprimé. Erreur interne du serveur',
    )
    expect(rows()[0]).toHaveTextContent('Lagos Groove')
  })

  it('au clavier : le focus passe à la ligne suivante après la corbeille, puis revient sur la corbeille après « Annuler »', async () => {
    const user = fakeTimers()
    await openMoments()
    trash('Lagos Groove').focus()

    await user.keyboard('{Enter}')
    expect(replayButton('Sabar FM')).toHaveFocus()

    await user.click(within(deletionRegion()).getByRole('button', { name: 'Annuler' }))
    expect(trash('Lagos Groove')).toHaveFocus()
  })

  it('la suppression met à jour la carte sans relire les moments ; « Annuler » la remet', async () => {
    const user = fakeTimers()
    const fetchMock = await openMoments()
    expect(dakarMarker()).toHaveClass('map-point--stamped')

    await user.click(trash('Sabar FM'))
    // Dakar n'a plus de moment : la ville perd son pointillé.
    expect(dakarMarker()).not.toHaveClass('map-point--stamped')

    await user.click(within(deletionRegion()).getByRole('button', { name: 'Annuler' }))
    expect(dakarMarker()).toHaveClass('map-point--stamped')
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(1)
  })
})
