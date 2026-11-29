// Tests de « Garder ce moment » (ELS-26, F5) sur l'application entière,
// avec une fausse API et un faux son. Preuve du ticket : le parcours sans
// compte → inscription → moment conservé, sans rien ressaisir.
import { render, screen, within, fireEvent } from '@testing-library/react'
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

// Routes d'un thème Highlife dont la radio transmet un titre.
const HIGHLIFE_ROUTES = {
  'GET /themes/highlife/stations': { status: 200, body: HIGHLIFE },
  'GET /stations/9/now-playing': {
    status: 200,
    body: { stationId: 9, title: IRON_BOY, readAt: new Date().toISOString() },
  },
}

// Lance Joy FM depuis le thème Highlife, attend son titre, puis ouvre
// l'écran Lecteur. Reçoit l'utilisateur simulé (userEvent).
async function listenToJoyFm(user) {
  await user.click(await screen.findByRole('button', { name: 'Écouter Joy FM' }))
  fireEvent(theAudio(), new Event('playing'))
  await screen.findByText(IRON_BOY)
  await user.click(screen.getByRole('link', { name: /Joy FM/ }))
  await screen.findByRole('heading', { level: 1, name: 'Joy FM' })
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

    await user.click(screen.getByRole('button', { name: 'Garder ce moment' }))

    expect(await screen.findByText('Moment gardé : Joy FM, Accra.')).toHaveAttribute('role', 'status')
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
    await user.click(screen.getByRole('link', { name: /Radio Teranga/ }))

    await user.click(await screen.findByRole('button', { name: 'Garder ce moment' }))

    expect(await screen.findByText('Moment gardé : Radio Teranga, Dakar.')).toBeInTheDocument()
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
    await user.click(screen.getByRole('button', { name: 'Garder ce moment' }))
    const proposal = screen.getByRole('region', { name: 'Créez un compte pour garder ce moment' })
    expect(within(proposal).getByText(/Joy FM, Accra vous attend/)).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(0)
    expect(JSON.parse(sessionStorage.getItem('elsewhere.pendingMoment'))).toMatchObject({
      stationId: 9,
      themeSlug: 'highlife',
      seenTitle: IRON_BOY,
    })

    // 2. L'inscription rappelle le moment ; le consentement n'est pas pré-coché.
    await user.click(within(proposal).getByRole('link', { name: 'Créer un compte' }))
    expect(await screen.findByRole('heading', { name: 'Créer un compte' })).toBeInTheDocument()
    expect(screen.getByText(/Votre moment vous attend : Joy FM, Accra/)).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    await user.type(screen.getByLabelText('E-mail'), MEMBER.email)
    await user.type(screen.getByLabelText('Mot de passe'), 'un-long-mot-de-passe')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }))

    // 3. Retour au lecteur : le moment part tout seul, une seule fois, puis
    // il est effacé du navigateur et l'écran le confirme.
    expect(await screen.findByText('Moment gardé : Joy FM, Accra.')).toHaveAttribute('role', 'status')
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)
    expect(sentMoment(fetchMock)).toEqual({ stationId: 9, themeSlug: 'highlife', seenTitle: IRON_BOY })
    expect(sessionStorage.getItem('elsewhere.pendingMoment')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Joy FM' })).toBeInTheDocument()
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

    await user.click(screen.getByRole('button', { name: 'Garder ce moment' }))
    await user.click(screen.getByRole('link', { name: 'J’ai déjà un compte' }))
    expect(await screen.findByText(/Votre moment vous attend : Joy FM, Accra/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('E-mail'), MEMBER.email)
    await user.type(screen.getByLabelText('Mot de passe'), 'un-long-mot-de-passe')
    await user.click(screen.getByRole('button', { name: 'Se connecter' }))

    expect(await screen.findByText('Moment gardé : Joy FM, Accra.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)
  })

  it('un moment en attente est envoyé à l’ouverture du lecteur, même après un rechargement', async () => {
    sessionStorage.setItem(
      'elsewhere.pendingMoment',
      JSON.stringify({ stationId: 9, stationName: 'Joy FM', placeName: 'Accra', themeSlug: 'highlife', seenTitle: null }),
    )
    const fetchMock = stubApi({
      'GET /auth/me': { status: 200, body: { user: MEMBER } },
      'POST /moments': keptMoment(9),
    })
    renderApp('/lecteur')

    expect(await screen.findByText('Moment gardé : Joy FM, Accra.')).toBeInTheDocument()
    expect(screen.getByText(/Aucune radio en cours/)).toBeInTheDocument()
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

    await user.click(screen.getByRole('button', { name: 'Garder ce moment' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Le moment n’a pas pu être gardé : Service indisponible')

    await user.click(within(alert).getByRole('button', { name: 'Réessayer' }))
    await screen.findByRole('alert')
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

    await user.click(screen.getByRole('button', { name: 'Garder ce moment' }))

    expect(await screen.findByRole('region', { name: 'Créez un compte pour garder ce moment' })).toBeInTheDocument()
    expect(sessionStorage.getItem('elsewhere.pendingMoment')).not.toBeNull()
  })
})

// Affiche le bloc seul, avec un état simulé de useKeepMoment. Reçoit
// keeping (le statut et ce qui l'accompagne) et canDismiss ; renvoie la
// fonction dismiss simulée, pour vérifier qu'elle est appelée.
function renderPanel(keeping, canDismiss) {
  const dismiss = vi.fn()
  render(
    <MemoryRouter>
      <KeepMomentPanel keeping={{ ...keeping, dismiss, retry: vi.fn() }} onKeep={() => {}} canDismiss={canDismiss} />
    </MemoryRouter>,
  )
  return dismiss
}

const WAITING = { stationId: 9, stationName: 'Joy FM', placeName: 'Accra', themeSlug: null, seenTitle: null }

describe('Garder ce moment : « Fermer » (canDismiss, bandeau de l’ordinateur, ELS-86)', () => {
  it('sans canDismiss (écran Lecteur du téléphone), ni l’invitation ni l’erreur n’ont « Fermer »', () => {
    renderPanel({ status: 'needs-account', moment: WAITING, stored: true }, false)
    expect(screen.getByRole('region', { name: 'Créez un compte pour garder ce moment' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fermer' })).not.toBeInTheDocument()
  })

  it('avec canDismiss, « Fermer » de l’invitation appelle dismiss et rend le focus au bouton', async () => {
    const user = userEvent.setup()
    const dismiss = renderPanel({ status: 'needs-account', moment: WAITING, stored: true }, true)

    await user.click(within(screen.getByRole('region', { name: 'Créez un compte pour garder ce moment' })).getByRole('button', { name: 'Fermer' }))

    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Garder ce moment' })).toHaveFocus()
  })

  it('avec canDismiss, l’erreur a « Réessayer » et « Fermer » ; sans, seulement « Réessayer »', async () => {
    const user = userEvent.setup()
    const error = { status: 'error', moment: WAITING, message: 'Service indisponible', retryable: true }
    const dismiss = renderPanel(error, true)
    const alert = screen.getByRole('alert')
    expect(within(alert).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: 'Fermer' }))
    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Garder ce moment' })).toHaveFocus()
  })

  it('sans canDismiss, l’erreur n’a pas « Fermer »', () => {
    renderPanel({ status: 'error', moment: WAITING, message: 'Service indisponible', retryable: true }, false)
    expect(within(screen.getByRole('alert')).queryByRole('button', { name: 'Fermer' })).not.toBeInTheDocument()
  })
})

