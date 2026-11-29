// Tests du tableau du direct d'un lieu (maquette 02) : chaque station avec
// son titre, ou « titre indisponible » ; chargement, erreur et lieu inconnu.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { callsTo, renderApp, stubApi, flagOf } from '../test-utils.jsx'

const DAKAR = { id: 1, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar' }
const BOARD = {
  place: DAKAR,
  stations: [
    { id: 10, name: 'Radio Teranga', streamUrl: 'https://s.example/10', homepageUrl: null, title: "Youssou N'Dour – Birima" },
    { id: 11, name: 'Sabar FM', streamUrl: 'https://s.example/11', homepageUrl: null, title: null },
  ],
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Tableau du direct', () => {
  it("montre le lieu, son heure locale, et chaque station avec son titre ou « Titre indisponible »", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-11-28T21:58:00Z') })
    stubApi({ 'GET /places/1/stations': { status: 200, body: BOARD } })
    renderApp('/lieux/1')

    expect(await screen.findByRole('heading', { name: 'Dakar' })).toBeInTheDocument()
    expect(screen.getByText('Sénégal · 21 h 58 · 2 radios en direct')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Radios en direct à Dakar' })
    const [teranga, sabar] = within(list).getAllByRole('listitem')
    expect(teranga).toHaveTextContent("Radio TerangaYoussou N'Dour – Birima")
    expect(sabar).toHaveTextContent('Sabar FMTitre indisponible')
    // Chaque radio porte le drapeau en pixels de son pays (ELS-78).
    expect([flagOf(teranga), flagOf(sabar)]).toEqual(['SN', 'SN'])
    // L'onglet Lieux reste actif dans un lieu, comme sur la maquette.
    const tabs = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(within(tabs).getByRole('link', { name: 'Lieux' })).toHaveAttribute('aria-current', 'page')
  })

  it('montre « Titre indisponible » partout quand aucun titre récent n\'est connu', async () => {
    const stations = BOARD.stations.map((station) => ({ ...station, title: null }))
    stubApi({ 'GET /places/1/stations': { status: 200, body: { place: DAKAR, stations } } })
    renderApp('/lieux/1')

    expect(await screen.findAllByText('Titre indisponible')).toHaveLength(2)
    expect(screen.queryByText("Youssou N'Dour – Birima")).not.toBeInTheDocument()
  })

  it('dit clairement quand un lieu est inconnu (404)', async () => {
    stubApi({ 'GET /places/99/stations': { status: 404, body: { error: { message: 'Lieu introuvable', details: [] } } } })
    renderApp('/lieux/99')

    expect(await screen.findByRole('heading', { name: 'Lieu introuvable' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir les lieux en direct' })).toHaveAttribute('href', '/lieux')
  })

  it("affiche « Lieu introuvable » sans appeler l'API pour une adresse qui n'est pas faite de chiffres", async () => {
    const fetchMock = stubApi()
    renderApp('/lieux/..%2F1')

    expect(await screen.findByRole('heading', { name: 'Lieu introuvable' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/places'))).toHaveLength(0)
  })

  it('garde un titre pendant le chargement, puis donne le focus au titre du lieu', async () => {
    const fetchMock = stubApi({ 'GET /places/1/stations': { status: 200, body: BOARD } })
    renderApp('/lieux/1')

    expect(screen.getByRole('heading', { level: 1, name: 'Tableau du direct' })).toBeInTheDocument()
    const heading = await screen.findByRole('heading', { level: 1, name: 'Dakar' })
    // Le lecteur d'écran annonce le lieu ouvert, comme une nouvelle page.
    expect(heading).toHaveFocus()
    expect(callsTo(fetchMock, 'GET', '/places/1/stations')).toHaveLength(1)
  })

  it('annonce le chargement, puis une panne avec un bouton pour réessayer', async () => {
    stubApi({ 'GET /places/1/stations': { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } } })
    const user = userEvent.setup()
    renderApp('/lieux/1')

    expect(screen.getByRole('status')).toHaveTextContent('Chargement…')
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')

    stubApi({ 'GET /places/1/stations': { status: 200, body: BOARD } })
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByRole('heading', { name: 'Dakar' })).toBeInTheDocument()
  })

  it("dit honnêtement qu'un lieu n'a plus de radio en direct", async () => {
    stubApi({ 'GET /places/1/stations': { status: 200, body: { place: DAKAR, stations: [] } } })
    renderApp('/lieux/1')

    expect(await screen.findByText("Aucune radio n'est en direct ici pour l'instant.")).toBeInTheDocument()
  })
})
