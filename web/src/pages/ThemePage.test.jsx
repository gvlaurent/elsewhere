// Tests de la page d'un thème (maquettes 04 et 05, F2) : ses stations de
// plusieurs lieux, et surtout le thème vide, preuve demandée par ELS-24 :
// un message honnête et un thème voisin, jamais une station au hasard.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { callsTo, renderApp, stubApi, flagOf } from '../test-utils.jsx'

const HIGHLIFE = {
  theme: { slug: 'highlife', name: 'Highlife', stationCount: 2 },
  stations: [
    {
      id: 1, name: 'Joy FM', streamUrl: 'https://stream.example/joy', homepageUrl: null,
      placeName: 'Accra', countryCode: 'GH', countryName: 'Ghana', title: 'Amakye Dede – Iron Boy',
    },
    {
      id: 2, name: 'Cool FM', streamUrl: 'https://stream.example/cool', homepageUrl: null,
      placeName: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', title: null,
    },
  ],
  neighbor: null,
}

const FADO_EMPTY = {
  theme: { slug: 'fado', name: 'Fado', stationCount: 0 },
  stations: [],
  neighbor: { slug: 'arabesk', name: 'Arabesk', stationCount: 3 },
}

const ARABESK = {
  theme: { slug: 'arabesk', name: 'Arabesk', stationCount: 1 },
  stations: [
    {
      id: 9, name: 'Arabesk FM', streamUrl: 'https://stream.example/arabesk', homepageUrl: null,
      placeName: 'Istanbul', countryName: 'Turquie', title: null,
    },
  ],
  neighbor: null,
}

describe("Page d'un thème", () => {
  it('montre les stations du thème, leur lieu, et « titre non transmis par la radio » quand il manque', async () => {
    stubApi({ 'GET /themes/highlife/stations': { status: 200, body: HIGHLIFE } })
    renderApp('/themes/highlife')

    expect(await screen.findByRole('heading', { level: 1, name: 'Highlife' })).toBeInTheDocument()
    expect(screen.getByText('2 radios, à Accra et à Lagos')).toBeInTheDocument()
    const rows = within(screen.getByRole('list', { name: 'Radios du thème Highlife' })).getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('Joy FM')).toBeInTheDocument()
    expect(within(rows[0]).getByText('Accra, Ghana')).toBeInTheDocument()
    expect(within(rows[0]).getByText('Amakye Dede – Iron Boy')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Lagos, Nigeria')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Titre non transmis par la radio')).toBeInTheDocument()
    // Le drapeau en pixels du pays de chaque radio (ELS-78).
    expect(rows.map(flagOf)).toEqual(['GH', 'NG'])
    // Aucune promesse sur ce qui joue « en ce moment » : on compte les radios du thème.
    expect(screen.queryByText(/en ce moment/)).not.toBeInTheDocument()
    // Le lien « ← Thèmes » de l'écran (l'onglet du même nom est dans la barre).
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Thèmes' })).toHaveAttribute('href', '/themes')
  })

  it('dès l’ouverture, le titre d’une station qui donne ses titres s’ajoute à sa place (ELS-90)', async () => {
    const stations = HIGHLIFE.stations.map((station) => ({ ...station, title: null, givesTitles: station.id === 2 }))
    const fetchMock = stubApi({
      'GET /themes/highlife/stations': { status: 200, body: { ...HIGHLIFE, stations } },
      'GET /stations/2/now-playing': { status: 200, body: { stationId: 2, title: 'Burna Boy – Ye', readAt: '2026-11-30T20:00:00.000Z' } },
    })
    renderApp('/themes/highlife')

    const list = await screen.findByRole('list', { name: 'Radios du thème Highlife' })
    expect(await within(list).findByText('Burna Boy – Ye')).toBeInTheDocument()
    const rows = within(list).getAllByRole('listitem')
    expect(within(rows[0]).getByText('Joy FM')).toBeInTheDocument()
    expect(within(rows[0]).getByText('Titre non transmis par la radio')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Cool FM')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Burna Boy – Ye')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/stations/1/now-playing')).toHaveLength(0)
  })

  it('thème vide : message honnête, aucune station au hasard, et lien vers le thème voisin', async () => {
    const fetchMock = stubApi({
      'GET /themes/fado/stations': { status: 200, body: FADO_EMPTY },
      'GET /themes/arabesk/stations': { status: 200, body: ARABESK },
    })
    const user = userEvent.setup()
    renderApp('/themes/fado')

    expect(await screen.findByRole('heading', { level: 1, name: 'Fado' })).toBeInTheDocument()
    expect(screen.getByText('Aucune radio pour l’instant')).toBeInTheDocument()
    expect(screen.getByText('Aucune radio de fado pour l’instant.')).toBeInTheDocument()
    expect(screen.getByText('Nous préférons vous le dire plutôt que de lancer une station au hasard.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: /Radios du thème/ })).not.toBeInTheDocument()

    const neighbor = screen.getByRole('region', { name: 'Thème voisin' })
    expect(within(neighbor).getByText('Arabesk')).toBeInTheDocument()
    expect(within(neighbor).getByText('3 radios')).toBeInTheDocument()
    const link = within(neighbor).getByRole('link', { name: 'Aller au thème Arabesk' })
    expect(link).toHaveAttribute('href', '/themes/arabesk')

    // Le lien mène bien au voisin, qui se charge à son tour.
    await user.click(link)
    expect(await screen.findByRole('heading', { level: 1, name: 'Arabesk' })).toBeInTheDocument()
    expect(screen.getByText('Istanbul, Turquie')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/themes/arabesk/stations')).toHaveLength(1)
  })

  it("thème vide sans voisin qui ait des radios : le message, et le retour à la liste, rien d'autre", async () => {
    stubApi({ 'GET /themes/fado/stations': { status: 200, body: { ...FADO_EMPTY, neighbor: null } } })
    renderApp('/themes/fado')

    expect(await screen.findByText('Aucune radio de fado pour l’instant.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Thème voisin' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir tous les thèmes' })).toHaveAttribute('href', '/themes')
  })

  it('un thème inconnu affiche « Thème introuvable »', async () => {
    stubApi({
      'GET /themes/polka/stations': { status: 404, body: { error: { message: 'Thème introuvable', details: [] } } },
    })
    renderApp('/themes/polka')

    expect(await screen.findByRole('heading', { level: 1, name: 'Thème introuvable' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir tous les thèmes' })).toHaveAttribute('href', '/themes')
  })

  it('affiche le chargement, puis une erreur claire avec « Réessayer »', async () => {
    const routes = {
      'GET /themes/highlife/stations': { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } },
    }
    const fetchMock = stubApi(routes)
    const user = userEvent.setup()
    renderApp('/themes/highlife')

    expect(screen.getByRole('status')).toHaveTextContent('Chargement…')
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')

    routes['GET /themes/highlife/stations'] = { status: 200, body: HIGHLIFE }
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Highlife' })).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/themes/highlife/stations')).toHaveLength(2)
  })

  it("élide « de » devant une voyelle dans le message du thème vide (d'afrobeats)", async () => {
    stubApi({
      'GET /themes/afrobeats/stations': {
        status: 200,
        body: { theme: { slug: 'afrobeats', name: 'Afrobeats', stationCount: 0 }, stations: [], neighbor: null },
      },
    })
    renderApp('/themes/afrobeats')

    expect(await screen.findByText('Aucune radio d’afrobeats pour l’instant.')).toBeInTheDocument()
  })
})
