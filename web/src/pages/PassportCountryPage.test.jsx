// Tests de l'écran d'un pays du passeport (maquette 11, F6) : ses moments
// du plus récent au plus ancien, avec station, lieu, heure locale, titre
// ou « Titre non transmis par la radio », thème d'entrée ; suppression confirmée ; pays
// absent ; sans compte.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MEMBER, callsTo, renderApp, stubApi, flagOf } from '../test-utils.jsx'

const CONNECTED = { 'GET /auth/me': { status: 200, body: { user: MEMBER } } }

const NIGERIA = {
  country: { countryCode: 'NG', countryName: 'Nigeria' },
  moments: [
    {
      id: 12, stationId: 7, themeId: 3, stationName: 'Cool FM', placeName: 'Lagos',
      countryCode: 'NG', countryName: 'Nigeria', themeName: 'Afrobeats',
      trackTitle: 'Fela Kuti – Zombie', keptAt: '2026-11-27T20:30:00.000Z', localTime: '2026-11-27T21:30:00',
    },
    {
      id: 5, stationId: null, themeId: null, stationName: 'Wazobia FM', placeName: 'Lagos',
      countryCode: 'NG', countryName: 'Nigeria', themeName: null,
      trackTitle: null, keptAt: '2026-11-20T07:05:00.000Z', localTime: '2026-11-20T08:05:00',
    },
  ],
}

// Sur téléphone, la vue est dans le tiroir en plein écran (ELS-110) :
// on y cherche les messages (derrière, la liste des lieux a les siens).
const drawer = () => screen.getByRole('region', { name: 'Passeport' })

describe("Écran d'un pays du passeport", () => {
  it('montre les moments du pays, du plus récent au plus ancien, avec titre ou « Titre non transmis par la radio »', async () => {
    stubApi({ ...CONNECTED, 'GET /passport/NG': { status: 200, body: NIGERIA } })
    renderApp('/passeport/NG')

    expect(await screen.findByRole('heading', { level: 1, name: 'Nigeria' })).toBeInTheDocument()
    expect(screen.getByText('2 moments, du plus récent au plus ancien')).toBeInTheDocument()
    // Le drapeau du pays dans l'en-tête, décoratif : le titre reste « Nigeria » (ELS-78).
    expect(flagOf(screen.getByRole('heading', { level: 1, name: 'Nigeria' }).closest('header'))).toBe('NG')
    const [recent, older] = within(screen.getByRole('list', { name: 'Moments, Nigeria' })).getAllByRole('listitem')

    expect(within(recent).getByText('Cool FM')).toBeInTheDocument()
    expect(within(recent).getByText('Lagos, Nigeria')).toBeInTheDocument()
    expect(within(recent).getByText('27 novembre 2026 à 21 h 30, heure locale')).toBeInTheDocument()
    expect(within(recent).getByText('Fela Kuti – Zombie')).toBeInTheDocument()
    expect(within(recent).getByText('Thème d’entrée : Afrobeats')).toBeInTheDocument()

    expect(within(older).getByText('Wazobia FM')).toBeInTheDocument()
    expect(within(older).getByText('Titre non transmis par la radio')).toBeInTheDocument()
    expect(within(older).queryByText(/Thème d’entrée/)).not.toBeInTheDocument()
    expect([flagOf(recent), flagOf(older)]).toEqual(['NG', 'NG'])

    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Passeport' })).toHaveAttribute('href', '/passeport')
    // Accessibilité : le titre du pays reçoit le focus, le lecteur d'écran
    // annonce le nouvel écran (comme le tableau d'un lieu).
    expect(screen.getByRole('heading', { level: 1, name: 'Nigeria' })).toHaveFocus()
  })

  it('supprime un moment seulement après confirmation, puis le retire de la liste', async () => {
    const fetchMock = stubApi({
      ...CONNECTED,
      'GET /passport/NG': { status: 200, body: NIGERIA },
      'DELETE /moments/12': { status: 204 },
    })
    const user = userEvent.setup()
    renderApp('/passeport/NG')

    const list = await screen.findByRole('list', { name: 'Moments, Nigeria' })
    const [recent] = within(list).getAllByRole('listitem')
    await user.click(within(recent).getByRole('button', { name: 'Supprimer le moment Cool FM' }))

    // Rien n'est supprimé tant que la personne n'a pas confirmé.
    expect(callsTo(fetchMock, 'DELETE', '/moments/12')).toHaveLength(0)
    expect(within(recent).getByText('Supprimer ce moment ? Il ne pourra pas être retrouvé.')).toBeInTheDocument()
    await user.click(within(recent).getByRole('button', { name: 'Annuler' }))
    expect(within(recent).queryByText(/Supprimer ce moment \?/)).not.toBeInTheDocument()

    await user.click(within(recent).getByRole('button', { name: 'Supprimer le moment Cool FM' }))
    await user.click(within(recent).getByRole('button', { name: 'Oui, supprimer' }))

    expect(await screen.findByText('1 moment, du plus récent au plus ancien')).toBeInTheDocument()
    expect(screen.queryByText('Cool FM')).not.toBeInTheDocument()
    expect(callsTo(fetchMock, 'DELETE', '/moments/12')).toHaveLength(1)
  })

  it('le dernier moment supprimé : le pays est vide et un lien ramène au passeport', async () => {
    stubApi({
      ...CONNECTED,
      'GET /passport/NG': { status: 200, body: { ...NIGERIA, moments: [NIGERIA.moments[1]] } },
      'DELETE /moments/5': { status: 204 },
    })
    const user = userEvent.setup()
    renderApp('/passeport/NG')

    await user.click(await screen.findByRole('button', { name: 'Supprimer le moment Wazobia FM' }))
    await user.click(screen.getByRole('button', { name: 'Oui, supprimer' }))

    expect(await screen.findByText('Plus aucun moment dans ce pays.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Nigeria' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour au passeport' })).toHaveAttribute('href', '/passeport')
  })

  it('une suppression qui échoue garde le moment et dit pourquoi', async () => {
    stubApi({
      ...CONNECTED,
      'GET /passport/NG': { status: 200, body: NIGERIA },
      'DELETE /moments/12': { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } },
    })
    const user = userEvent.setup()
    renderApp('/passeport/NG')

    await user.click(await screen.findByRole('button', { name: 'Supprimer le moment Cool FM' }))
    await user.click(screen.getByRole('button', { name: 'Oui, supprimer' }))

    expect(await within(drawer()).findByRole('alert')).toHaveTextContent('Erreur interne du serveur')
    expect(screen.getByText('Cool FM')).toBeInTheDocument()
  })

  it('un pays absent du passeport (404) ou une adresse mal formée : « Pays absent de votre passeport »', async () => {
    const fetchMock = stubApi({
      ...CONNECTED,
      'GET /passport/ZZ': { status: 404, body: { error: { message: 'Pays absent de votre passeport', details: [] } } },
    })
    const { unmount } = renderApp('/passeport/ZZ')

    expect(await screen.findByRole('heading', { level: 1, name: 'Pays absent de votre passeport' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour au passeport' })).toHaveAttribute('href', '/passeport')
    unmount()

    // « .. » ou trois lettres : refusé sans même appeler l'API.
    renderApp('/passeport/..')
    expect(await screen.findByRole('heading', { level: 1, name: 'Pays absent de votre passeport' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/passport'))).toHaveLength(1)
  })

  it("sans compte : rien de privé, et des liens vers la connexion et l'inscription", async () => {
    const fetchMock = stubApi()
    renderApp('/passeport/NG')

    expect(await screen.findByText(/Connecte-toi pour retrouver tes moments/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Crée ton passeport' })).toHaveAttribute('href', '/inscription')
    expect(callsTo(fetchMock, 'GET', '/passport/NG')).toHaveLength(0)
  })

  it('session expirée à l\'ouverture (401) : le message de connexion, rien de privé', async () => {
    stubApi({
      ...CONNECTED,
      'GET /passport/NG': { status: 401, body: { error: { message: 'Connexion requise', details: [] } } },
    })
    renderApp('/passeport/NG')

    expect(await screen.findByText(/Connecte-toi pour retrouver tes moments/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/connexion')
    expect(within(drawer()).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('session expirée pendant une suppression (401) : le même message de connexion, et plus aucun moment affiché', async () => {
    stubApi({
      ...CONNECTED,
      'GET /passport/NG': { status: 200, body: NIGERIA },
      'DELETE /moments/12': { status: 401, body: { error: { message: 'Connexion requise', details: [] } } },
    })
    const user = userEvent.setup()
    renderApp('/passeport/NG')

    await user.click(await screen.findByRole('button', { name: 'Supprimer le moment Cool FM' }))
    await user.click(screen.getByRole('button', { name: 'Oui, supprimer' }))

    expect(await screen.findByText(/Connecte-toi pour retrouver tes moments/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Crée ton passeport' })).toHaveAttribute('href', '/inscription')
    expect(screen.queryByText('Cool FM')).not.toBeInTheDocument()
    expect(within(drawer()).queryByRole('alert')).not.toBeInTheDocument()
  })
})
