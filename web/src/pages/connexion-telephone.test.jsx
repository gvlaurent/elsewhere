// Tests de la connexion sur téléphone (ELS-21) : depuis le tiroir (ELS-110),
// /connexion ouvre la vue Connexion de la refonte Atlas (SignInView.jsx) en
// plein écran, la même que dans la colonne de l'ordinateur. Envoi, et
// messages de l'API pour 401 (identifiants faux), 429 (trop d'essais) et
// 400 (champ refusé). Les autres cas sont dans SignInView.test.jsx.
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MEMBER, callsTo, renderApp, stubApi, stubApiWithPendingMe } from '../test-utils.jsx'

// Remplit et envoie le formulaire de connexion, au clavier seulement :
// la touche Entrée dans le dernier champ envoie le formulaire.
async function submitWithKeyboard(user) {
  await user.type(screen.getByLabelText('E-mail'), MEMBER.email)
  await user.type(screen.getByLabelText('Mot de passe'), 'mon-mot-de-passe{Enter}')
}

// Le titre de la vue Connexion, attendu dans le tiroir.
const title = () => screen.findByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })
const drawer = () => screen.getByRole('region', { name: 'Passeport' })

describe('Téléphone : la vue Connexion dans le tiroir', () => {
  it("montre l'e-mail, le mot de passe et un lien vers l'inscription, dans le tiroir en plein écran", async () => {
    stubApi()
    renderApp('/connexion')

    expect(await title()).toBeInTheDocument()
    expect(drawer()).toContainElement(await title())
    expect(within(drawer()).getByRole('button', { name: 'Réduire le passeport' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('autocomplete', 'email')
    expect(screen.getByLabelText('Mot de passe')).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByRole('link', { name: 'Créer mon passeport' })).toHaveAttribute('href', '/inscription')
  })

  it('envoie e-mail et mot de passe au clavier, puis replie le tiroir sur l’écoute, connecté', async () => {
    const fetchMock = stubApi({ 'POST /auth/login': { status: 200, body: { user: MEMBER } } })
    const user = userEvent.setup()
    renderApp('/connexion')
    await title()

    await submitWithKeyboard(user)

    const [[, options]] = callsTo(fetchMock, 'POST', '/auth/login')
    expect(JSON.parse(options.body)).toEqual({ email: MEMBER.email, password: 'mon-mot-de-passe' })
    // Sans vue de départ, retour à l'écoute (/lieux) : le tiroir se replie,
    // et le bouton rond n'est plus visible (il est dans l'en-tête déplié).
    expect(await screen.findByRole('button', { name: 'Ouvrir l’écoute' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })).not.toBeInTheDocument()
  })

  it("affiche le message de l'API pour des identifiants faux (401)", async () => {
    stubApi({
      'POST /auth/login': { status: 401, body: { error: { message: 'E-mail ou mot de passe incorrect', details: [] } } },
    })
    const user = userEvent.setup()
    renderApp('/connexion')
    await title()

    await submitWithKeyboard(user)

    expect(await within(drawer()).findByRole('alert')).toHaveTextContent('E-mail ou mot de passe incorrect')
    expect(await title()).toBeInTheDocument()
  })

  it("affiche le message de l'API après trop d'essais (429)", async () => {
    stubApi({
      'POST /auth/login': {
        status: 429,
        body: { error: { message: 'Trop de tentatives de connexion. Réessaie dans 15 minutes.', details: [] } },
      },
    })
    const user = userEvent.setup()
    renderApp('/connexion')
    await title()

    await submitWithKeyboard(user)

    expect(await within(drawer()).findByRole('alert')).toHaveTextContent('Trop de tentatives de connexion')
  })

  it("affiche sous le champ e-mail l'erreur 400 qui le concerne", async () => {
    stubApi({
      'POST /auth/login': {
        status: 400,
        body: {
          error: {
            message: 'Requête invalide',
            details: [{ location: 'body', field: 'email', message: 'Adresse e-mail invalide' }],
          },
        },
      },
    })
    const user = userEvent.setup()
    renderApp('/connexion')
    await title()

    await submitWithKeyboard(user)

    const email = screen.getByLabelText('E-mail')
    expect(await screen.findByText('Adresse e-mail invalide')).toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveFocus()
  })

  it('renvoie un membre déjà connecté vers l’écoute, tiroir replié', async () => {
    stubApi({ 'GET /auth/me': { status: 200, body: { user: MEMBER } } })
    renderApp('/connexion')

    expect(await screen.findByRole('button', { name: 'Ouvrir l’écoute' })).toBeInTheDocument()
  })

  it("n'affiche pas le formulaire tant que l'API n'a pas dit qui est connecté", async () => {
    const { answerMe } = stubApiWithPendingMe()
    renderApp('/connexion')

    expect(within(drawer()).getByText('Chargement…')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Fais tamponner ton passeport' })).not.toBeInTheDocument()

    answerMe({ status: 200, body: { user: MEMBER } })

    expect(await screen.findByRole('button', { name: 'Ouvrir l’écoute' })).toBeInTheDocument()
  })

  it('annonce de nouveau une erreur identique au second envoi', async () => {
    stubApi({
      'POST /auth/login': { status: 401, body: { error: { message: 'E-mail ou mot de passe incorrect', details: [] } } },
    })
    const user = userEvent.setup()
    renderApp('/connexion')
    await title()

    await submitWithKeyboard(user)
    const firstAlert = await within(drawer()).findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Se connecter' }))

    // Le bloc est retiré puis remis : le lecteur d'écran l'annonce à nouveau.
    await waitFor(() => expect(within(drawer()).getByRole('alert')).not.toBe(firstAlert))
    expect(firstAlert).not.toBeInTheDocument()
    expect(within(drawer()).getByRole('alert')).toHaveTextContent('E-mail ou mot de passe incorrect')
  })

  it("retire l'erreur d'un champ dès que le membre le modifie", async () => {
    stubApi({
      'POST /auth/login': {
        status: 400,
        body: {
          error: {
            message: 'Requête invalide',
            details: [{ location: 'body', field: 'email', message: 'Adresse e-mail invalide' }],
          },
        },
      },
    })
    const user = userEvent.setup()
    renderApp('/connexion')
    await title()

    await submitWithKeyboard(user)
    await screen.findByText('Adresse e-mail invalide')
    await user.type(screen.getByLabelText('E-mail'), 'x')

    expect(screen.queryByText('Adresse e-mail invalide')).not.toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).not.toHaveAttribute('aria-invalid')
    expect(within(drawer()).queryByRole('alert')).not.toBeInTheDocument()
  })
})
