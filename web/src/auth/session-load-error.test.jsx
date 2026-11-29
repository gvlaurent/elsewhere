// Tests du serveur injoignable au chargement (ELS-69). Au démarrage,
// l'interface demande à l'API qui est connecté (GET /api/auth/me). Si l'API
// ne répond pas (réseau coupé, API gratuite qui se réveille chez Render) ou
// répond par une erreur de serveur (5xx), on ne sait pas qui est connecté :
// l'interface le dit et propose de réessayer, au lieu de traiter le membre
// comme un visiteur et de le renvoyer vers la connexion, ni par l'écran ni
// par l'onglet « Compte ». Une autre réponse inattendue (400, 429) a son
// propre message. Un vrai 401 garde le comportement de visiteur.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MEMBER, callsTo, renderApp, stubApi } from '../test-utils.jsx'

const UNREACHABLE = 'Serveur injoignable. Réessayez dans un instant.'
const UNREADABLE = 'Impossible de lire votre session. Réessayez dans un instant.'
const CONNECTED = { status: 200, body: { user: MEMBER } }
const SERVER_ERROR = { status: 503, body: null }
const DAKAR = { id: 1, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar', stationCount: 7 }

// Fabrique une réponse de GET /auth/me qui change d'un appel à l'autre.
// Reçoit la liste des réponses, dans l'ordre ; 'réseau' fait échouer fetch
// lui-même, comme une API injoignable. Renvoie la fonction que la fausse
// API appelle à chaque requête (voir stubApi dans test-utils.jsx).
function meAnswers(...answers) {
  let call = 0
  return async () => {
    const answer = answers[Math.min(call, answers.length - 1)]
    call += 1
    if (answer === 'réseau') throw new TypeError('Failed to fetch')
    return answer
  }
}

describe('Serveur injoignable au chargement (ELS-69)', () => {
  it.each([
    ['réseau coupé', 'réseau'],
    ['erreur de serveur (503)', SERVER_ERROR],
  ])('%s : « Mon compte » le dit et propose de réessayer, sans renvoyer vers la connexion', async (label, answer) => {
    stubApi({ 'GET /auth/me': meAnswers(answer) })
    renderApp('/compte')

    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE)
    expect(screen.getByRole('heading', { level: 1, name: 'Mon compte' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Se connecter' })).not.toBeInTheDocument()
  })

  it.each([
    ['requête refusée (400)', 400],
    ['trop de requêtes (429)', 429],
  ])('%s : un message honnête, distinct de la panne du serveur, avec « Réessayer »', async (label, status) => {
    stubApi({ 'GET /auth/me': meAnswers({ status, body: { error: { message: 'Refusé', details: [] } } }) })
    renderApp('/compte')

    expect(await screen.findByRole('alert')).toHaveTextContent(UNREADABLE)
    expect(screen.queryByText(UNREACHABLE)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Se connecter' })).not.toBeInTheDocument()
  })

  it('l’onglet « Compte » mène au compte (message et « Réessayer »), jamais à la connexion', async () => {
    stubApi({
      'GET /auth/me': meAnswers('réseau'),
      'GET /places': { status: 200, body: { places: [DAKAR] } },
    })
    renderApp('/lieux')

    // La réponse des lieux arrive après celle de /me : l'état d'erreur est posé.
    await screen.findByRole('link', { name: /Dakar, Sénégal/ })
    const tabs = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(within(tabs).getByRole('link', { name: 'Compte' })).toHaveAttribute('href', '/compte')
  })

  it('« Réessayer » relit la session : le membre retrouve son compte', async () => {
    const fetchMock = stubApi({ 'GET /auth/me': meAnswers('réseau', CONNECTED) })
    const user = userEvent.setup()
    renderApp('/compte')

    await user.click(await screen.findByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByText(MEMBER.email)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/auth/me')).toHaveLength(2)
  })

  it('« Réessayer » qui échoue encore garde le message et le bouton', async () => {
    stubApi({ 'GET /auth/me': meAnswers('réseau') })
    const user = userEvent.setup()
    renderApp('/compte')

    await user.click(await screen.findByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE)
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
  })

  it('les écrans privés (passeport) le disent aussi, sans message « connectez-vous »', async () => {
    stubApi({ 'GET /auth/me': meAnswers('réseau') })
    renderApp('/passeport')

    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE)
    expect(screen.getByRole('heading', { level: 1, name: 'Passeport' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Se connecter' })).not.toBeInTheDocument()
  })

  it('les écrans publics restent utilisables s’ils répondent', async () => {
    stubApi({
      'GET /auth/me': meAnswers('réseau'),
      'GET /places': { status: 200, body: { places: [DAKAR] } },
    })
    renderApp('/lieux')

    expect(await screen.findByRole('link', { name: /Dakar, Sénégal/ })).toBeInTheDocument()
    expect(screen.queryByText(UNREACHABLE)).not.toBeInTheDocument()
  })

  it('un vrai 401 garde le comportement de visiteur : « Mon compte » mène à la connexion', async () => {
    stubApi()
    renderApp('/compte')

    expect(await screen.findByRole('heading', { name: 'Se connecter' })).toBeInTheDocument()
    expect(screen.queryByText(UNREACHABLE)).not.toBeInTheDocument()
  })
})
