// Tests de l'écran « Mes moments » (F6) : tous les moments du membre, du
// plus récent au plus ancien, avec la même ligne que l'écran d'un pays ;
// suppression confirmée ; vide ; sans compte ; session expirée.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MEMBER, callsTo, renderApp, stubApi, flagOf } from '../test-utils.jsx'

const CONNECTED = { 'GET /auth/me': { status: 200, body: { user: MEMBER } } }

const MOMENTS = [
  {
    id: 20, stationId: 4, themeId: null, stationName: 'Radio Teranga', placeName: 'Dakar',
    countryCode: 'SN', countryName: 'Sénégal', themeName: null,
    trackTitle: "Youssou N'Dour – Birima", keptAt: '2026-11-28T21:58:00.000Z', localTime: '2026-11-28T21:58:00',
  },
  {
    id: 12, stationId: 7, themeId: 3, stationName: 'Cool FM', placeName: 'Lagos',
    countryCode: 'NG', countryName: 'Nigeria', themeName: 'Afrobeats',
    trackTitle: null, keptAt: '2026-11-21T20:30:00.000Z', localTime: '2026-11-21T21:30:00',
  },
]

describe('Écran « Mes moments »', () => {
  it('liste tous les moments, du plus récent au plus ancien, quel que soit le pays', async () => {
    stubApi({ ...CONNECTED, 'GET /moments': { status: 200, body: { moments: MOMENTS } } })
    renderApp('/moments')

    const [teranga, coolFm] = within(await screen.findByRole('list', { name: 'Tous mes moments' })).getAllByRole('listitem')
    expect(screen.getByRole('heading', { level: 1, name: 'Mes moments' })).toBeInTheDocument()
    expect(screen.getByText('2 moments, du plus récent au plus ancien')).toBeInTheDocument()
    expect(within(teranga).getByText('Dakar, Sénégal')).toBeInTheDocument()
    expect(within(teranga).getByText("Youssou N'Dour – Birima")).toBeInTheDocument()
    expect(within(teranga).getByText('28 novembre 2026 à 21 h 58, heure locale')).toBeInTheDocument()
    expect(within(coolFm).getByText('Lagos, Nigeria')).toBeInTheDocument()
    expect(within(coolFm).getByText('Titre non transmis par la radio')).toBeInTheDocument()
    expect(within(coolFm).getByText('Thème d’entrée : Afrobeats')).toBeInTheDocument()
    // Le drapeau en pixels du pays de chaque moment (ELS-78).
    expect([flagOf(teranga), flagOf(coolFm)]).toEqual(['SN', 'NG'])
    expect(screen.getByText('Privé : vous seul le voyez.')).toBeInTheDocument()
  })

  it('supprime un moment après confirmation', async () => {
    const fetchMock = stubApi({
      ...CONNECTED,
      'GET /moments': { status: 200, body: { moments: MOMENTS } },
      'DELETE /moments/20': { status: 204 },
    })
    const user = userEvent.setup()
    renderApp('/moments')

    await user.click(await screen.findByRole('button', { name: 'Supprimer le moment Radio Teranga' }))
    await user.click(screen.getByRole('button', { name: 'Oui, supprimer' }))

    expect(await screen.findByText('1 moment, du plus récent au plus ancien')).toBeInTheDocument()
    expect(screen.queryByText('Radio Teranga')).not.toBeInTheDocument()
    expect(callsTo(fetchMock, 'DELETE', '/moments/20')).toHaveLength(1)
  })

  it('aucun moment : il explique comment en garder', async () => {
    stubApi({ ...CONNECTED, 'GET /moments': { status: 200, body: { moments: [] } } })
    renderApp('/moments')

    expect(await screen.findByText('Aucun moment gardé pour l’instant.')).toBeInTheDocument()
    expect(screen.getByText(/Gardez un moment pendant l’écoute/)).toBeInTheDocument()
  })

  it('sans compte, puis session expirée : le même message, avec connexion et inscription', async () => {
    const fetchMock = stubApi()
    const { unmount } = renderApp('/moments')

    expect(await screen.findByText(/Connectez-vous pour retrouver vos moments/)).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(0)
    unmount()

    stubApi({
      ...CONNECTED,
      'GET /moments': { status: 401, body: { error: { message: 'Connexion requise', details: [] } } },
    })
    renderApp('/moments')
    expect(await screen.findByText(/Connectez-vous pour retrouver vos moments/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Mes moments' })).toBeInTheDocument()
  })
})
