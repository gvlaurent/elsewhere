// Tests de l'écran des thèmes (maquette 03, F2) : la liste fermée, avec le
// nombre de radios de chaque thème ; un thème vide reste visible.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { callsTo, renderApp, stubApi } from '../test-utils.jsx'

const THEMES = [
  { slug: 'highlife', name: 'Highlife', stationCount: 11 },
  { slug: 'jazz', name: 'Jazz', stationCount: 1 },
  { slug: 'fado', name: 'Fado', stationCount: 0 },
]

describe('Écran des thèmes', () => {
  it('liste les thèmes avec leur nombre de radios, thème vide compris, depuis l’onglet Thèmes', async () => {
    stubApi({ 'GET /themes': { status: 200, body: { themes: THEMES } } })
    renderApp('/themes')

    expect(await screen.findByRole('heading', { level: 1, name: 'Thèmes' })).toBeInTheDocument()
    const list = await screen.findByRole('list', { name: 'Tous les thèmes' })
    const links = within(list).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Highlife · 11', 'Jazz · 1', 'Fado · 0'])
    // Le nom accessible est exactement le texte visible (RGAA 6.1 : on peut
    // dire « Highlife · 11 » à une commande vocale et trouver le lien).
    expect(within(list).getByRole('link', { name: 'Highlife · 11' })).toHaveAttribute('href', '/themes/highlife')
    expect(within(list).getByRole('link', { name: 'Jazz · 1' })).toHaveAttribute('href', '/themes/jazz')
    expect(within(list).getByRole('link', { name: 'Fado · 0' })).toHaveAttribute('href', '/themes/fado')
    // Un seul élément porte le nom « Tous les thèmes » : la liste.
    expect(document.querySelectorAll('[aria-labelledby="all-themes"]')).toHaveLength(1)
    // On compte les radios du thème, sans prétendre qu'elles le jouent maintenant.
    expect(screen.queryByText(/en ce moment|maintenant/)).not.toBeInTheDocument()

    const tabs = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(within(tabs).getByRole('link', { name: 'Thèmes' })).toHaveAttribute('aria-current', 'page')
  })

  it("l'onglet Thèmes reste actif sur la page d'un thème", async () => {
    stubApi({
      'GET /themes/fado/stations': {
        status: 200,
        body: { theme: { slug: 'fado', name: 'Fado', stationCount: 0 }, stations: [], neighbor: null },
      },
    })
    renderApp('/themes/fado')

    const tabs = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(await within(tabs).findByRole('link', { name: 'Thèmes' })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs).getByRole('link', { name: 'Lieux' })).not.toHaveAttribute('aria-current')
  })

  it("montre une erreur claire si l'API ne répond pas, et permet de réessayer", async () => {
    const routes = {
      'GET /themes': { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } },
    }
    const fetchMock = stubApi(routes)
    const user = userEvent.setup()
    renderApp('/themes')

    expect(screen.getByRole('status')).toHaveTextContent('Chargement…')
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')

    routes['GET /themes'] = { status: 200, body: { themes: THEMES } }
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByRole('list', { name: 'Tous les thèmes' })).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/themes')).toHaveLength(2)
  })
})
