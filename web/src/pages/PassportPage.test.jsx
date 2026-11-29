// Tests de l'écran Passeport (maquette 10, F6) : les pays du membre avec
// leur nombre de moments, privé ; rien de privé sans compte ; passeport
// vide expliqué ; chargement et erreur.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MEMBER, callsTo, renderApp, stubApi, flagOf } from '../test-utils.jsx'

const CONNECTED = { 'GET /auth/me': { status: 200, body: { user: MEMBER } } }

const PASSPORT = {
  countries: [
    // 27 novembre à 3 h UTC, mais 26 novembre au soir sur place : le
    // passeport écrit le jour vécu sur place, comme les moments.
    {
      countryCode: 'NG', countryName: 'Nigeria', momentCount: 2,
      lastKeptAt: '2026-11-27T03:00:00.000Z', lastLocalTime: '2026-11-26T23:00:00',
    },
    {
      countryCode: 'SN', countryName: 'Sénégal', momentCount: 1,
      lastKeptAt: '2026-11-25T10:00:00.000Z', lastLocalTime: '2026-11-25T10:00:00',
    },
  ],
}

describe('Écran Passeport', () => {
  it('liste les pays du membre, du plus récent au plus ancien, avec leur nombre de moments', async () => {
    stubApi({ ...CONNECTED, 'GET /passport': { status: 200, body: PASSPORT } })
    renderApp('/passeport')

    expect(await screen.findByRole('link', { name: /Nigeria/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Passeport' })).toBeInTheDocument()
    expect(screen.getByText('Privé : vous seul le voyez.')).toBeInTheDocument()
    const links = within(screen.getByRole('list', { name: 'Pays de mon passeport' })).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/passeport/NG', '/passeport/SN'])
    expect(links[0]).toHaveTextContent('Nigeria')
    expect(links[0]).toHaveTextContent('2 moments · dernier le 26 novembre 2026')
    expect(links[1]).toHaveTextContent('1 moment')
    // Chaque pays a son drapeau en pixels, à la place de l'icône livre (ELS-78).
    expect(links.map(flagOf)).toEqual(['NG', 'SN'])
    expect(screen.getByRole('link', { name: 'Tous mes moments' })).toHaveAttribute('href', '/moments')
    // L'onglet Passeport est actif.
    const tabs = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(within(tabs).getByRole('link', { name: 'Passeport' })).toHaveAttribute('aria-current', 'page')
    // Ordre des maquettes : Passeport entre Thèmes et Compte.
    expect(within(tabs).getAllByRole('link').map((tab) => tab.textContent)).toEqual(['Lieux', 'Thèmes', 'Passeport', 'Compte'])
  })

  it('passeport vide : il explique comment le remplir', async () => {
    stubApi({ ...CONNECTED, 'GET /passport': { status: 200, body: { countries: [] } } })
    renderApp('/passeport')

    expect(await screen.findByText('Votre passeport est encore vide.')).toBeInTheDocument()
    expect(screen.getByText(/Gardez un moment pendant l’écoute/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Explorer les lieux' })).toHaveAttribute('href', '/lieux')
    expect(screen.queryByRole('list', { name: 'Pays de mon passeport' })).not.toBeInTheDocument()
  })

  it("sans compte : rien de privé, l'API n'est pas appelée, et des liens vers la connexion et l'inscription", async () => {
    const fetchMock = stubApi()
    renderApp('/passeport')

    expect(await screen.findByText(/Connectez-vous pour retrouver vos moments/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Passeport' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/connexion')
    expect(screen.getByRole('link', { name: 'Créer un compte' })).toHaveAttribute('href', '/inscription')
    expect(callsTo(fetchMock, 'GET', '/passport')).toHaveLength(0)
  })

  it('session expirée (401) : le même message que sans compte', async () => {
    stubApi({
      ...CONNECTED,
      'GET /passport': { status: 401, body: { error: { message: 'Connexion requise', details: [] } } },
    })
    renderApp('/passeport')

    expect(await screen.findByText(/Connectez-vous pour retrouver vos moments/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/connexion')
  })

  it('affiche le chargement avec son titre, puis une erreur claire avec « Réessayer »', async () => {
    const routes = {
      ...CONNECTED,
      'GET /passport': { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } },
    }
    const fetchMock = stubApi(routes)
    const user = userEvent.setup()
    renderApp('/passeport')

    expect(screen.getByRole('heading', { level: 1, name: 'Passeport' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Chargement…')
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')

    routes['GET /passport'] = { status: 200, body: PASSPORT }
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByRole('link', { name: /Nigeria/ })).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/passport')).toHaveLength(2)
  })
})
