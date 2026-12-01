// Tests de l'inscription sur téléphone (ELS-21) et de son consentement
// (ELS-18, C2). Depuis le tiroir (ELS-110), /inscription ouvre la vue
// Connexion de la refonte Atlas (SignInView.jsx), onglet « Créer mon
// passeport », en plein écran : la même que dans la colonne de
// l'ordinateur. Les autres cas sont dans SignInView.test.jsx.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MEMBER, callsTo, renderApp, stubApi, stubApiWithPendingMe } from '../test-utils.jsx'

// Remplit le formulaire d'inscription. Coche la case seulement si demandé.
async function fillForm(user, { consent = true } = {}) {
  await user.type(screen.getByLabelText('E-mail'), MEMBER.email)
  await user.type(screen.getByLabelText('Mot de passe'), 'un-long-mot-de-passe')
  if (consent) await user.click(screen.getByRole('checkbox'))
}

// Le titre de la vue Connexion, et le tiroir qui la porte.
const title = () => screen.findByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })
const drawer = () => screen.getByRole('region', { name: 'Passeport' })

describe('Téléphone : l’inscription dans le tiroir', () => {
  it("montre les champs avec leur étiquette, l'aide du mot de passe et une case non cochée", async () => {
    stubApi()
    renderApp('/inscription')

    expect(drawer()).toContainElement(await title())
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('type', 'email')
    const password = screen.getByLabelText('Mot de passe')
    expect(password).toHaveAttribute('type', 'password')
    expect(password).toHaveAccessibleDescription(/12 caractères au moins/)
    const consent = screen.getByRole('checkbox', { name: 'J’accepte qu’Elsewhere conserve mes moments.' })
    expect(consent).not.toBeChecked()
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/connexion')
  })

  it("dit clairement ce qui est gardé, sans rien promettre de plus, et ne demande rien sur l'origine", async () => {
    stubApi()
    renderApp('/inscription')

    await title()
    // Le texte complet de l'accord, relié à la case (« Ce qu’on garde »).
    const consentText = document.getElementById('consent-details').textContent
    expect(consentText).toMatch(/mon e-mail/)
    expect(consentText).toMatch(/la date de cet accord/)
    expect(consentText).toMatch(/moments et les listes/)
    // Export et suppression (F7) ne sont pas encore codés : pas de promesse (ELS-40).
    expect(consentText).not.toMatch(/export|supprim/i)
    // Deux champs à remplir et une case : aucune question sur l'origine (C2).
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(screen.queryByLabelText(/pays|origine|nationalité/i)).not.toBeInTheDocument()
  })

  it("bloque l'envoi tant que la case n'est pas cochée, et le dit près de la case", async () => {
    const fetchMock = stubApi()
    const user = userEvent.setup()
    renderApp('/inscription')
    await title()

    await fillForm(user, { consent: false })
    await user.click(screen.getByRole('button', { name: 'Créer mon passeport' }))

    expect(callsTo(fetchMock, 'POST', '/auth/register')).toHaveLength(0)
    const consent = screen.getByRole('checkbox')
    expect(consent).toHaveAttribute('aria-invalid', 'true')
    expect(consent).toHaveAccessibleDescription(/Coche la case/)
    expect(consent).toHaveFocus()
    expect(within(drawer()).getByRole('alert')).toHaveTextContent(/corrige le ou les champs signalés/i)
  })

  it('envoie e-mail, mot de passe et consentement, puis replie le tiroir sur l’écoute, connecté', async () => {
    const fetchMock = stubApi({ 'POST /auth/register': { status: 201, body: { user: MEMBER } } })
    const user = userEvent.setup()
    renderApp('/inscription')
    await title()

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Créer mon passeport' }))

    const [[, options]] = callsTo(fetchMock, 'POST', '/auth/register')
    expect(JSON.parse(options.body)).toEqual({ email: MEMBER.email, password: 'un-long-mot-de-passe', consent: true })
    expect(await screen.findByRole('button', { name: 'Ouvrir l’écoute' })).toHaveAttribute('aria-expanded', 'false')
  })

  it("affiche chaque erreur 400 de l'API sous son champ", async () => {
    stubApi({
      'POST /auth/register': {
        status: 400,
        body: {
          error: {
            message: 'Requête invalide',
            details: [{ location: 'body', field: 'password', message: 'Trop petit : 12 caractères au minimum' }],
          },
        },
      },
    })
    const user = userEvent.setup()
    renderApp('/inscription')
    await title()

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Créer mon passeport' }))

    const password = screen.getByLabelText('Mot de passe')
    expect(await screen.findByText('Trop petit : 12 caractères au minimum')).toBeInTheDocument()
    expect(password).toHaveAttribute('aria-invalid', 'true')
    expect(password).toHaveAccessibleDescription(/Trop petit : 12 caractères au minimum/)
    expect(screen.getByLabelText('E-mail')).not.toHaveAttribute('aria-invalid')
  })

  it("affiche l'e-mail déjà inscrit (409) sous le champ e-mail", async () => {
    stubApi({
      'POST /auth/register': {
        status: 409,
        body: { error: { message: 'Un compte existe déjà avec cet e-mail', details: [] } },
      },
    })
    const user = userEvent.setup()
    renderApp('/inscription')
    await title()

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Créer mon passeport' }))

    const email = await screen.findByLabelText('E-mail')
    expect(await screen.findByText('Un compte existe déjà avec cet e-mail')).toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription(/Un compte existe déjà/)
  })

  it('affiche une panne du serveur en tête du formulaire', async () => {
    stubApi({
      'POST /auth/register': { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } },
    })
    const user = userEvent.setup()
    renderApp('/inscription')
    await title()

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Créer mon passeport' }))

    expect(await within(drawer()).findByRole('alert')).toHaveTextContent('Erreur interne du serveur')
  })

  it("n'affiche pas le formulaire tant que l'API n'a pas dit qui est connecté", async () => {
    const { answerMe } = stubApiWithPendingMe()
    renderApp('/inscription')

    expect(within(drawer()).getByText('Chargement…')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Fais tamponner ton passeport' })).not.toBeInTheDocument()

    answerMe({ status: 200, body: { user: MEMBER } })

    expect(await screen.findByRole('button', { name: 'Ouvrir l’écoute' })).toBeInTheDocument()
  })

  it("retire l'erreur de la case dès qu'elle est cochée", async () => {
    stubApi()
    const user = userEvent.setup()
    renderApp('/inscription')
    await title()

    await fillForm(user, { consent: false })
    await user.click(screen.getByRole('button', { name: 'Créer mon passeport' }))
    await user.click(screen.getByRole('checkbox'))

    expect(screen.queryByText(/Coche la case/)).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toHaveAttribute('aria-invalid')
    expect(within(drawer()).queryByRole('alert')).not.toBeInTheDocument()
  })
})
