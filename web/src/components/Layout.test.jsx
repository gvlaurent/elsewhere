// Tests de la mise en page commune, sur téléphone : depuis le tiroir
// (ELS-110), plus de barre d'onglets ; la page de l'adresse, puis le
// tiroir du passeport, dans cet ordre de lecture. Le lien d'évitement mène
// au contenu. Le tiroir lui-même est testé dans PassportDrawer.test.jsx.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MEMBER, callsTo, renderApp, stubApi } from '../test-utils.jsx'

describe('Mise en page commune (téléphone)', () => {
  it('demande une fois qui est connecté, et le bouton rond mène à la connexion si personne', async () => {
    const fetchMock = stubApi()
    const user = userEvent.setup()
    renderApp('/lieux')

    expect(await screen.findByRole('heading', { name: 'Elsewhere' })).toBeInTheDocument()
    expect(callsTo(fetchMock, 'GET', '/auth/me')).toHaveLength(1)
    // Le bouton rond est dans l'en-tête du tiroir ouvert.
    await user.click(screen.getByRole('button', { name: 'Ouvrir l’écoute' }))
    const drawer = screen.getByRole('region', { name: 'Passeport' })
    expect(within(drawer).getByRole('link', { name: 'Me connecter' })).toHaveAttribute('href', '/connexion')
  })

  it('le bouton rond mène au compte quand le membre est connecté', async () => {
    stubApi({ 'GET /auth/me': { status: 200, body: { user: MEMBER } } })
    renderApp('/passeport')

    const drawer = await screen.findByRole('region', { name: 'Passeport' })
    expect(await within(drawer).findByRole('link', { name: 'Mon compte' })).toHaveAttribute('href', '/compte')
  })

  it('sans être connecté, /compte ouvre la vue Connexion', async () => {
    stubApi()
    renderApp('/compte')

    expect(await screen.findByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })).toBeInTheDocument()
  })

  it('montre une page claire pour une adresse inconnue, tiroir replié', async () => {
    stubApi()
    renderApp('/nulle-part')

    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ouvrir l’écoute' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('plus de barre d’onglets : aucune navigation principale, la page puis le tiroir dans l’ordre de lecture', async () => {
    stubApi()
    renderApp('/themes')

    await screen.findByRole('heading', { name: 'Thèmes' })
    expect(screen.queryByRole('navigation', { name: 'Navigation principale' })).not.toBeInTheDocument()
    const main = screen.getByRole('main')
    const drawer = screen.getByRole('region', { name: 'Passeport' })
    expect(main.compareDocumentPosition(drawer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it("le lien d'évitement mène le focus au contenu", async () => {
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
