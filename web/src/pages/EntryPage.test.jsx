// Tests de l'écran d'entrée (ELS-78, ADR-0015), repris du prototype : il
// s'affiche une seule fois par séance, seulement quand on ouvre Elsewhere
// par « / », et son bouton (l'antenne) mène aux lieux, au doigt comme au
// clavier, sans lancer de son.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from '../App.jsx'
import { AuthProvider } from '../auth/AuthProvider.jsx'
import { renderApp, stubApi, stubAudio } from '../test-utils.jsx'

const PLACES = {
  'GET /places': {
    status: 200,
    body: {
      places: [{ id: 1, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar', stationCount: 7 }],
    },
  },
}

const ENTRY_BUTTON = { name: 'Touchez l’antenne pour commencer' }

// La sortie joue une courte animation avant d'ouvrir les lieux : on laisse
// plus que la seconde d'attente habituelle de findBy.
const AFTER_EXIT = { timeout: 3000 }

describe("Écran d'entrée", () => {
  it('s’affiche à « / » au premier passage : antenne, nom, sous-titre, sans barre d’onglets', async () => {
    stubApi(PLACES)
    renderApp('/')

    expect(await screen.findByRole('button', ENTRY_BUTTON)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeInTheDocument()
    expect(screen.getByText('Écoutez ce qui passe ailleurs, maintenant. Sans compte.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Navigation principale' })).not.toBeInTheDocument()
  })

  it('toucher l’antenne mène aux lieux, sans lancer de son', async () => {
    stubApi(PLACES)
    const { play } = stubAudio()
    renderApp('/')

    await userEvent.click(await screen.findByRole('button', ENTRY_BUTTON))

    expect(await screen.findByRole('list', { name: 'Lieux en direct' }, AFTER_EXIT)).toBeInTheDocument()
    expect(screen.queryByRole('button', ENTRY_BUTTON)).not.toBeInTheDocument()
    expect(play).not.toHaveBeenCalled()
  })

  it.each([
    ['Entrée', '{Enter}'],
    ['Espace', ' '],
  ])('le bouton marche au clavier, avec la touche %s', async (_label, key) => {
    stubApi(PLACES)
    renderApp('/')
    await screen.findByRole('button', ENTRY_BUTTON)

    // Tabulation : le bouton est le seul élément de l'écran qui reçoit le focus.
    await userEvent.tab()
    expect(screen.getByRole('button', ENTRY_BUTTON)).toHaveFocus()
    await userEvent.keyboard(key)

    expect(await screen.findByRole('list', { name: 'Lieux en direct' }, AFTER_EXIT)).toBeInTheDocument()
  })

  it('ne s’affiche pas une seconde fois dans la même séance', async () => {
    stubApi(PLACES)
    const first = renderApp('/')
    await screen.findByRole('button', ENTRY_BUTTON)
    first.unmount()

    // Même onglet (sessionStorage conservé), nouvelle ouverture par « / ».
    renderApp('/')
    expect(await screen.findByRole('list', { name: 'Lieux en direct' })).toBeInTheDocument()
    expect(screen.queryByRole('button', ENTRY_BUTTON)).not.toBeInTheDocument()
  })

  it.each(['/lieux', '/themes', '/passeport'])('ne s’affiche jamais sur un lien direct (%s)', async (path) => {
    stubApi({ ...PLACES, 'GET /themes': { status: 200, body: { themes: [] } } })
    renderApp(path)

    expect(await screen.findByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()
    expect(screen.queryByRole('button', ENTRY_BUTTON)).not.toBeInTheDocument()
  })

  it('ne s’affiche pas quand on revient à « / » depuis un autre écran (retour d’une connexion, par exemple)', async () => {
    stubApi(PLACES)
    // Deux adresses dans l'historique : on arrive sur « / » après la page
    // de connexion, sans recharger l'application.
    render(
      <MemoryRouter initialEntries={['/connexion', '/']} initialIndex={1}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('list', { name: 'Lieux en direct' })).toBeInTheDocument()
    expect(screen.queryByRole('button', ENTRY_BUTTON)).not.toBeInTheDocument()
  })
})
