// Tests de la mise en page commune : la barre d'onglets suit l'état
// « qui est connecté », lu par GET /api/auth/me au chargement. ELS-79 :
// une seule navigation pour le téléphone et l'ordinateur (la même barre
// d'onglets, qui devient un menu latéral par le CSS), lue avant le contenu.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MEMBER, callsTo, renderApp, stubApi } from '../test-utils.jsx'

describe('Mise en page commune', () => {
  it("demande qui est connecté au chargement, et l'onglet Compte mène à la connexion si personne", async () => {
    const fetchMock = stubApi()
    renderApp('/lieux')

    expect(await screen.findByRole('heading', { name: 'Elsewhere' })).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/auth/me')).toHaveLength(1)
    const tabs = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(within(tabs).getByRole('link', { name: 'Lieux' })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs).getByRole('link', { name: 'Compte' })).toHaveAttribute('href', '/connexion')
  })

  it("l'onglet Compte mène au compte quand le membre est connecté", async () => {
    stubApi({ 'GET /auth/me': { status: 200, body: { user: MEMBER } } })
    renderApp('/lieux')

    const tabs = await screen.findByRole('navigation', { name: 'Navigation principale' })
    expect(await within(tabs).findByRole('link', { name: 'Compte' })).toHaveAttribute('href', '/compte')
  })

  it("renvoie vers la connexion qui ouvre la page du compte sans être connecté", async () => {
    stubApi()
    renderApp('/compte')

    expect(await screen.findByRole('heading', { name: 'Se connecter' })).toBeInTheDocument()
  })

  it('montre une page claire pour une adresse inconnue', async () => {
    stubApi()
    renderApp('/nulle-part')

    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument()
  })

  it('une seule navigation, un seul jeu de liens, avec le nom Elsewhere, lue avant le contenu (ELS-79)', async () => {
    stubApi()
    renderApp('/themes')

    await screen.findByRole('heading', { name: 'Thèmes' })
    // Pas deux navigations lues par un lecteur d'écran : la barre d'onglets
    // du téléphone et le menu latéral de l'ordinateur sont le même élément.
    const navigations = screen.getAllByRole('navigation')
    expect(navigations).toHaveLength(1)
    const links = within(navigations[0]).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Lieux', 'Thèmes', 'Passeport', 'Compte'])
    // L'entrée courante est annoncée « page actuelle », et elle seule.
    expect(links.filter((link) => link.getAttribute('aria-current') === 'page')).toEqual([links[1]])
    // Le logo et le nom, en tête du menu latéral (cachés sur téléphone).
    expect(within(navigations[0]).getByText('Elsewhere')).toBeInTheDocument()

    // Ordre de lecture : menu, puis contenu.
    const main = screen.getByRole('main')
    expect(navigations[0].compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it("le lien d'évitement mène le focus au contenu, sans passer par le menu (ELS-79)", async () => {
    stubApi()
    const user = userEvent.setup()
    renderApp('/themes')
    await screen.findByRole('heading', { name: 'Thèmes' })

    // C'est le tout premier élément atteint par la touche Tab.
    await user.tab()
    const skip = screen.getByRole('link', { name: 'Aller au contenu' })
    expect(skip).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
  })
})
