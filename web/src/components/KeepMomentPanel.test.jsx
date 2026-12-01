// Tests de « Garder ce moment » (ELS-26, F5) sur l'application entière,
// avec une fausse API et un faux son. Preuve du ticket : le parcours sans
// compte → inscription → moment conservé, sans rien ressaisir.
// Sur téléphone, depuis le tiroir (ELS-110), l'action est « Tamponner ce
// moment » de la vue Écoute, dans le tiroir à mi-hauteur : les mêmes mots
// et le même composant que dans la colonne de l'ordinateur.
import { cleanup, render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { KeepMomentPanel } from './KeepMomentPanel.jsx'
import { MEMBER, callsTo, renderApp, stubApi, stubAudio, theAudio } from '../test-utils.jsx'

const HIGHLIFE = {
  theme: { slug: 'highlife', name: 'Highlife', stationCount: 1 },
  stations: [
    {
      id: 9, name: 'Joy FM', streamUrl: 'https://joy.example/live', homepageUrl: null,
      placeName: 'Accra', countryName: 'Ghana', timezone: 'Africa/Accra', title: null,
    },
  ],
  neighbor: null,
}

const DAKAR_BOARD = {
  place: { id: 3, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar' },
  stations: [{ id: 1, name: 'Radio Teranga', streamUrl: 'https://teranga.example/live', homepageUrl: null, title: null }],
}

const IRON_BOY = 'Amakye Dede – Iron Boy'

// Le moment que l'API renvoie (forme d'ELS-19), pour la station donnée.
function keptMoment(stationId) {
  return { status: 201, body: { moment: { id: 1, stationId, trackTitle: null } } }
}

// Routes d'un thème Highlife dont la radio transmet un titre. Les moments
// du membre (tampons de la semaine sous la vue Écoute, ELS-116) : aucun.
const HIGHLIFE_ROUTES = {
  'GET /moments': { status: 200, body: { moments: [] } },
  'GET /themes/highlife/stations': { status: 200, body: HIGHLIFE },
  'GET /stations/9/now-playing': {
    status: 200,
    body: { stationId: 9, title: IRON_BOY, readAt: new Date().toISOString() },
  },
}

// Le tiroir du passeport (ELS-110).
const drawer = () => screen.getByRole('region', { name: 'Passeport' })

// Ouvre la vue Écoute du tiroir à mi-hauteur, par le mini-lecteur replié.
async function openListening(user) {
  const mini = within(drawer()).getByRole('region', { name: 'Mini-lecteur' })
  await user.click(within(mini).getByRole('button', { name: /Ouvrir l’écoute/ }))
  return within(drawer()).findByRole('region', { name: 'En écoute' })
}

// Lance Joy FM depuis le thème Highlife, ouvre la vue Écoute du tiroir,
// puis attend son titre. Reçoit l'utilisateur simulé (userEvent).
async function listenToJoyFm(user) {
  await user.click(await screen.findByRole('button', { name: 'Écouter Joy FM' }))
  fireEvent(theAudio(), new Event('playing'))
  const listening = await openListening(user)
  await within(listening).findByText(IRON_BOY)
}

// Corps JSON envoyé au premier POST /api/moments.
function sentMoment(fetchMock) {
  return JSON.parse(callsTo(fetchMock, 'POST', '/moments')[0][1].body)
}

describe('Garder ce moment', () => {
  it('connecté, depuis un thème : envoie la station, le slug du thème et le titre vu, puis confirme', async () => {
    stubAudio()
    const fetchMock = stubApi({
      ...HIGHLIFE_ROUTES,
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': keptMoment(9),
    })
    const user = userEvent.setup()
    renderApp('/themes/highlife')
    await listenToJoyFm(user)

    await user.click(screen.getByRole('button', { name: 'Tamponner ce moment' }))

    const confirmation = await screen.findByText('Moment tamponné : Joy FM, Accra.')
    expect(confirmation).toHaveAttribute('role', 'status')
    // Le bouton dit déjà « Moment tamponné » : la confirmation est lue par
    // le lecteur d'écran, sans être dessinée en double (ELS-100).
    expect(screen.getByRole('button', { name: 'Moment tamponné' })).toBeInTheDocument()
    expect(sentMoment(fetchMock)).toEqual({ stationId: 9, themeSlug: 'highlife', seenTitle: IRON_BOY })
  })

  it('connecté, depuis un lieu sans titre : pas de thème, aucun titre vu', async () => {
    stubAudio()
    const fetchMock = stubApi({
      'GET /places/3/stations': { status: 200, body: DAKAR_BOARD },
      'GET /stations/1/now-playing': { status: 200, body: { stationId: 1, title: null, readAt: null } },
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': keptMoment(1),
    })
    const user = userEvent.setup()
    renderApp('/lieux/3')
    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    await openListening(user)

    await user.click(within(drawer()).getByRole('button', { name: 'Tamponner ce moment' }))

    expect(await screen.findByText('Moment tamponné : Radio Teranga, Dakar.')).toBeInTheDocument()
    expect(sentMoment(fetchMock)).toEqual({ stationId: 1, themeSlug: null, seenTitle: null })
  })

  it('sans compte → inscription → moment conservé, sans ressaisie (preuve du ticket)', async () => {
    stubAudio()
    const fetchMock = stubApi({
      ...HIGHLIFE_ROUTES,
      'POST /auth/register': { status: 201, body: { user: MEMBER } },
      'POST /moments': keptMoment(9),
    })
    const user = userEvent.setup()
    renderApp('/themes/highlife')
    await listenToJoyFm(user)

    // 1. Sans compte : rien n'est envoyé, le moment attend, le compte est proposé.
    await user.click(screen.getByRole('button', { name: 'Tamponner ce moment' }))
    const proposal = screen.getByRole('region', { name: 'Crée ton passeport pour tamponner ce moment' })
    expect(within(proposal).getByText(/Joy FM, Accra t’attend/)).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(0)
    expect(JSON.parse(sessionStorage.getItem('elsewhere.pendingMoment'))).toMatchObject({
      stationId: 9,
      themeSlug: 'highlife',
      seenTitle: IRON_BOY,
    })

    // 2. L'inscription rappelle le moment ; le consentement n'est pas pré-coché.
    await user.click(within(proposal).getByRole('link', { name: 'Crée ton passeport' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })).toBeInTheDocument()
    expect(screen.getByText(/Ton moment t’attend : Joy FM, Accra/)).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    await user.type(screen.getByLabelText('E-mail'), MEMBER.email)
    await user.type(screen.getByLabelText('Mot de passe'), 'un-long-mot-de-passe')
    await user.click(screen.getByRole('checkbox'))
    await user.click(within(drawer()).getByRole('button', { name: 'Créer mon passeport' }))

    // 3. Retour à l'écoute, tiroir à mi-hauteur : le moment part tout seul,
    // une seule fois, puis il est effacé du navigateur et la vue le
    // confirme.
    expect(await screen.findByText('Moment tamponné : Joy FM, Accra.')).toHaveAttribute('role', 'status')
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)
    expect(sentMoment(fetchMock)).toEqual({ stationId: 9, themeSlug: 'highlife', seenTitle: IRON_BOY })
    expect(sessionStorage.getItem('elsewhere.pendingMoment')).toBeNull()
    expect(drawer()).toHaveClass('drawer--half')
    expect(within(drawer()).getByRole('heading', { level: 2, name: 'Accra' })).toBeInTheDocument()
  })

  it('sans compte → connexion → moment conservé', async () => {
    stubAudio()
    const fetchMock = stubApi({
      ...HIGHLIFE_ROUTES,
      'POST /auth/login': { status: 200, body: { user: MEMBER } },
      'POST /moments': keptMoment(9),
    })
    const user = userEvent.setup()
    renderApp('/themes/highlife')
    await listenToJoyFm(user)

    await user.click(screen.getByRole('button', { name: 'Tamponner ce moment' }))
    const proposal = screen.getByRole('region', { name: 'Crée ton passeport pour tamponner ce moment' })
    await user.click(within(proposal).getByRole('link', { name: 'Se connecter' }))
    expect(await screen.findByText(/Ton moment t’attend : Joy FM, Accra/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('E-mail'), MEMBER.email)
    await user.type(screen.getByLabelText('Mot de passe'), 'un-long-mot-de-passe')
    await user.click(within(drawer()).getByRole('button', { name: 'Se connecter' }))

    expect(await screen.findByText('Moment tamponné : Joy FM, Accra.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)
  })

  it('un moment en attente est envoyé à l’ouverture de /lecteur (l’Écoute à mi-hauteur), même après un rechargement', async () => {
    sessionStorage.setItem(
      'elsewhere.pendingMoment',
      JSON.stringify({ stationId: 9, stationName: 'Joy FM', placeName: 'Accra', themeSlug: 'highlife', seenTitle: null }),
    )
    const fetchMock = stubApi({
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': keptMoment(9),
    })
    renderApp('/lecteur')

    expect(await screen.findByText('Moment tamponné : Joy FM, Accra.')).toBeInTheDocument()
    expect(within(drawer()).getByText(/pour l’écouter/)).toBeInTheDocument()
    expect(sentMoment(fetchMock)).toEqual({ stationId: 9, themeSlug: 'highlife', seenTitle: null })
  })

  it('réseau coupé : message d’erreur, le moment attend, « Réessayer » le renvoie', async () => {
    stubAudio()
    const fetchMock = stubApi({
      ...HIGHLIFE_ROUTES,
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': { status: 503, body: { error: { message: 'Service indisponible', details: [] } } },
    })
    const user = userEvent.setup()
    renderApp('/themes/highlife')
    await listenToJoyFm(user)

    await user.click(screen.getByRole('button', { name: 'Tamponner ce moment' }))
    const alert = await within(drawer()).findByRole('alert')
    expect(alert).toHaveTextContent('Le moment n’a pas pu être gardé : Service indisponible')

    await user.click(within(alert).getByRole('button', { name: 'Réessayer' }))
    await within(drawer()).findByRole('alert')
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(2)
  })

  it('session expirée (401) : on revient au parcours sans compte, le moment attend', async () => {
    stubAudio()
    stubApi({
      ...HIGHLIFE_ROUTES,
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': { status: 401, body: { error: { message: 'Connexion requise', details: [] } } },
    })
    const user = userEvent.setup()
    renderApp('/themes/highlife')
    await listenToJoyFm(user)

    await user.click(screen.getByRole('button', { name: 'Tamponner ce moment' }))

    expect(await screen.findByRole('region', { name: 'Crée ton passeport pour tamponner ce moment' })).toBeInTheDocument()
    expect(sessionStorage.getItem('elsewhere.pendingMoment')).not.toBeNull()
  })
})

// Affiche le bloc seul, avec un état simulé de useKeepMoment. Reçoit
// keeping (le statut et ce qui l'accompagne).
function renderPanel(keeping) {
  render(
    <MemoryRouter>
      <KeepMomentPanel keeping={{ ...keeping, retry: vi.fn() }} onKeep={() => {}} />
    </MemoryRouter>,
  )
}

const WAITING = { stationId: 9, stationName: 'Joy FM', placeName: 'Accra', themeSlug: null, seenTitle: null }

// Depuis ELS-97, le bloc n'est plus jamais une bulle qui couvre la page
// (l'ancien bandeau de l'ordinateur a disparu) : jamais de « Fermer ».
describe('Garder ce moment : pas de « Fermer »', () => {
  it('ni l’invitation ni l’erreur n’ont « Fermer » ; l’erreur garde « Réessayer »', () => {
    renderPanel({ status: 'needs-account', moment: WAITING, stored: true })
    expect(screen.getByRole('region', { name: 'Crée ton passeport pour tamponner ce moment' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fermer' })).not.toBeInTheDocument()
    cleanup()

    renderPanel({ status: 'error', moment: WAITING, message: 'Service indisponible', retryable: true })
    const alert = screen.getByRole('alert')
    expect(within(alert).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    expect(within(alert).queryByRole('button', { name: 'Fermer' })).not.toBeInTheDocument()
  })
})
