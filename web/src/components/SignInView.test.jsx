// Tests de la vue Connexion de la colonne passeport, sur ordinateur
// (ELS-106, refonte Atlas) : « Fais tamponner ton passeport », deux
// onglets « Se connecter » / « Créer mon passeport » qui changent
// l'adresse, les mêmes règles qu'avant (ELS-17, ELS-18, ELS-21, ELS-26),
// et le retour à la vue d'où l'on venait. La carte reste là et la radio
// continue. Sur téléphone, la même vue s'ouvre dans le tiroir :
// connexion-telephone.test.jsx et inscription-telephone.test.jsx (ELS-110).
import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CONSENT_TEXT } from './RegisterForm.jsx'
import {
  MEMBER, callsTo, renderApp, renderAppInBrowser, stubApi, stubAudio, stubMedia, theAudio,
} from '../test-utils.jsx'

const LAGOS = {
  id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  latitude: 6.45, longitude: 3.39, stationCount: 1,
}
const LAGOS_PLACE = { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos' }
const COOL_FM = { id: 21, name: 'Cool FM', streamUrl: 'https://flux.example/cool', homepageUrl: null, title: null }

const API = {
  'GET /themes': { status: 200, body: { themes: [] } },
  'GET /places': { status: 200, body: { places: [LAGOS] } },
  'GET /places/2/stations': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM] } },
  'GET /stations/21/now-playing': { status: 200, body: { stationId: 21, title: null, readAt: null } },
  'GET /passport': { status: 200, body: { countries: [] } },
  'GET /moments': { status: 200, body: { moments: [] } },
}
const LOGIN_OK = { 'POST /auth/login': { status: 200, body: { user: MEMBER } } }
const REGISTER_OK = { 'POST /auth/register': { status: 201, body: { user: MEMBER } } }

// Ouvre une adresse en version ordinateur, avec un routeur en mémoire.
// Reçoit l'adresse et les réponses de l'API à changer ; renvoie le faux fetch.
function openDesktop(path, overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi({ ...API, ...overrides })
  renderApp(path)
  return fetchMock
}

// Pareil, avec le vrai historique du navigateur (adresse et bouton retour).
function openDesktopInBrowser(path, overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi({ ...API, ...overrides })
  renderAppInBrowser(path)
  return fetchMock
}

const column = () => screen.getByRole('region', { name: 'Passeport' })
const map = () => screen.getByRole('region', { name: 'Carte des lieux' })
const tabs = () => within(column()).getByRole('navigation', { name: 'Se connecter ou créer mon passeport' })
const title = () => within(column()).findByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })

// Lance Cool FM depuis la recherche au-dessus de la carte (ELS-99), qui
// remplace les menus « Lieu », « Radio » et « Écouter » : taper « lagos »,
// puis choisir la radio dans les suggestions ; puis le son arrive.
async function listenToCoolFm(user) {
  await user.type(await screen.findByRole('combobox', { name: 'Chercher une ville ou une radio' }), 'lagos')
  await user.click(await screen.findByRole('option', { name: 'Cool FM — Lagos, Nigeria' }))
  fireEvent(theAudio(), new Event('playing'))
}

// Remplit et envoie la connexion dans la colonne.
async function logIn(user) {
  await user.type(within(column()).getByLabelText('E-mail'), MEMBER.email)
  await user.type(within(column()).getByLabelText('Mot de passe'), 'un mot de passe solide')
  await user.click(within(column()).getByRole('button', { name: 'Se connecter' }))
}

// Recule d'une page avec le vrai bouton retour du navigateur.
async function browserBack() {
  await act(async () => {
    window.history.back()
    await new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
  })
}

afterEach(() => {
  sessionStorage.clear()
})

describe('Ordinateur : la vue Connexion dans la colonne, sans quitter la carte', () => {
  it('/connexion : le titre, le texte, l’onglet « Se connecter » ouvert, et la carte toujours là', async () => {
    openDesktop('/connexion')

    expect(await title()).toBeInTheDocument()
    expect(
      within(column()).getByText(
        'Sans compte, tu écoutes déjà toutes les radios. Avec un compte, tes moments gardés te suivent sur tous tes appareils.',
      ),
    ).toBeInTheDocument()
    expect(within(tabs()).getByRole('link', { name: 'Se connecter' })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs()).getByRole('link', { name: 'Créer mon passeport' })).not.toHaveAttribute('aria-current')
    expect(within(tabs()).getByRole('link', { name: 'Créer mon passeport' })).toHaveAttribute('href', '/inscription')
    // Le gestionnaire de mots de passe reconnaît les champs.
    expect(within(column()).getByLabelText('E-mail')).toHaveAttribute('autocomplete', 'email')
    expect(within(column()).getByLabelText('Mot de passe')).toHaveAttribute('autocomplete', 'current-password')
    expect(within(column()).getByRole('button', { name: 'Se connecter' })).toHaveAttribute('type', 'submit')
    // La vue a son rendu Atlas : un seul « Retour à
    // l'écoute », le sien, et pas celui de la colonne en double.
    const backLinks = within(column()).getAllByRole('link', { name: 'Retour à l’écoute' })
    expect(backLinks).toHaveLength(1)
    expect(backLinks[0]).toHaveAttribute('href', '/lieux')
    // Plus de page séparée : la carte reste à gauche, un seul titre de niveau 1.
    expect(await within(map()).findByRole('combobox', { name: 'Chercher une ville ou une radio' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('/inscription : l’onglet « Créer mon passeport », la case de consentement jamais pré-cochée', async () => {
    openDesktop('/inscription')

    await title()
    expect(within(tabs()).getByRole('link', { name: 'Créer mon passeport' })).toHaveAttribute('aria-current', 'page')
    expect(within(column()).getByLabelText('Mot de passe')).toHaveAttribute('autocomplete', 'new-password')
    const consent = within(column()).getByRole('checkbox', { name: 'J’accepte qu’Elsewhere conserve mes moments.' })
    expect(consent).not.toBeChecked()
    // Obligatoire, dit au lecteur d'écran sans la bulle du navigateur (noValidate).
    expect(consent).toHaveAttribute('aria-required', 'true')
    expect(consent).toBeRequired()
    expect(within(column()).getByRole('button', { name: 'Créer mon passeport' })).toHaveAttribute('type', 'submit')
  })

  it('/compte sans être connecté ouvre la vue Connexion', async () => {
    openDesktop('/compte')
    expect(await title()).toBeInTheDocument()
    expect(within(tabs()).getByRole('link', { name: 'Se connecter' })).toHaveAttribute('aria-current', 'page')
  })

  it('changer d’onglet met l’adresse à jour, garde le focus sur l’onglet, et le retour du navigateur revient', async () => {
    const user = userEvent.setup()
    openDesktopInBrowser('/connexion')
    await title()

    await user.click(within(tabs()).getByRole('link', { name: 'Créer mon passeport' }))
    expect(window.location.pathname).toBe('/inscription')
    const registerTab = within(tabs()).getByRole('link', { name: 'Créer mon passeport' })
    expect(registerTab).toHaveAttribute('aria-current', 'page')
    expect(registerTab).toHaveFocus()

    await browserBack()
    expect(window.location.pathname).toBe('/connexion')
    expect(within(tabs()).getByRole('link', { name: 'Se connecter' })).toHaveAttribute('aria-current', 'page')
  })
})

describe('Ordinateur : « Ce qu’on garde », le texte complet du consentement (ELS-18)', () => {
  it('la case est reliée au texte complet, même replié : le lecteur d’écran le lit', async () => {
    openDesktop('/inscription')
    await title()

    const consent = within(column()).getByRole('checkbox', { name: 'J’accepte qu’Elsewhere conserve mes moments.' })
    expect(consent).toHaveAccessibleDescription(CONSENT_TEXT)
    expect(within(column()).getByText(CONSENT_TEXT)).not.toBeVisible()
  })

  it('« Ce qu’on garde » déplie et replie le texte complet, au clavier', async () => {
    const user = userEvent.setup()
    openDesktop('/inscription')
    await title()
    const toggle = within(column()).getByRole('button', { name: 'Ce qu’on garde' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveAttribute('aria-controls', within(column()).getByText(CONSENT_TEXT).id)

    toggle.focus()
    await user.keyboard('{Enter}')
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(within(column()).getByText(CONSENT_TEXT)).toBeVisible()

    await user.keyboard(' ')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(within(column()).getByText(CONSENT_TEXT)).not.toBeVisible()
  })

  // ELS-107 : ce qui s'ouvre se ferme avec Échap.
  it('Échap replie le texte complet, et le focus reste sur « Ce qu’on garde »', async () => {
    const user = userEvent.setup()
    openDesktop('/inscription')
    await title()
    const toggle = within(column()).getByRole('button', { name: 'Ce qu’on garde' })

    toggle.focus()
    await user.keyboard('{Enter}')
    expect(toggle).toHaveAttribute('aria-expanded', 'true')

    await user.keyboard('{Escape}')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(within(column()).getByText(CONSENT_TEXT)).not.toBeVisible()
    expect(toggle).toHaveFocus()

    // Replié, Échap ne rouvre rien.
    await user.keyboard('{Escape}')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('le consentement est obligatoire : rien n’est envoyé, le message est sous la case', async () => {
    const user = userEvent.setup()
    const fetchMock = openDesktop('/inscription', REGISTER_OK)
    await title()

    await user.type(within(column()).getByLabelText('E-mail'), MEMBER.email)
    await user.type(within(column()).getByLabelText('Mot de passe'), 'un mot de passe solide')
    await user.click(within(column()).getByRole('button', { name: 'Créer mon passeport' }))

    const consent = within(column()).getByRole('checkbox', { name: 'J’accepte qu’Elsewhere conserve mes moments.' })
    expect(consent).toHaveAccessibleDescription(expect.stringContaining('Coche la case pour accepter'))
    expect(consent).toHaveFocus()
    expect(callsTo(fetchMock, 'POST', '/auth/register')).toHaveLength(0)
  })

  it('inscription envoyée avec le consentement, puis retour à l’Écoute, connecté', async () => {
    const user = userEvent.setup()
    const fetchMock = openDesktop('/inscription', REGISTER_OK)
    await title()

    await user.type(within(column()).getByLabelText('E-mail'), MEMBER.email)
    await user.type(within(column()).getByLabelText('Mot de passe'), 'un mot de passe solide')
    await user.click(within(column()).getByRole('checkbox'))
    await user.click(within(column()).getByRole('button', { name: 'Créer mon passeport' }))

    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(JSON.parse(callsTo(fetchMock, 'POST', '/auth/register')[0][1].body)).toEqual({
      email: MEMBER.email, password: 'un mot de passe solide', consent: true,
    })
    expect(within(column()).getByRole('link', { name: 'Mon compte' })).toHaveTextContent(/^J$/)
  })
})

describe('Ordinateur : les erreurs, sous le champ concerné, dans la colonne', () => {
  it('identifiants faux (401) : le message de l’API en tête du formulaire, la vue reste là', async () => {
    const user = userEvent.setup()
    openDesktop('/connexion', {
      'POST /auth/login': { status: 401, body: { error: { message: 'E-mail ou mot de passe incorrect', details: [] } } },
    })
    await title()

    await logIn(user)

    expect(await within(column()).findByRole('alert')).toHaveTextContent('E-mail ou mot de passe incorrect')
    expect(within(column()).getByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })).toBeInTheDocument()
  })

  it('e-mail invalide (400) : le message sous le champ e-mail, qui reçoit le focus', async () => {
    const user = userEvent.setup()
    openDesktop('/connexion', {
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
    await title()

    await logIn(user)

    const email = within(column()).getByLabelText('E-mail')
    expect(await within(column()).findByText('Adresse e-mail invalide')).toBeInTheDocument()
    expect(email).toHaveAccessibleDescription('Adresse e-mail invalide')
    expect(email).toHaveFocus()
    // La phrase de tête tutoie, comme toute la refonte.
    expect(within(column()).getByRole('alert')).toHaveTextContent(
      'Le formulaire n’a pas été envoyé : corrige le ou les champs signalés.',
    )
  })

  it('e-mail déjà pris (409) : le message sous le champ e-mail', async () => {
    const user = userEvent.setup()
    openDesktop('/inscription', {
      'POST /auth/register': { status: 409, body: { error: { message: 'Cet e-mail a déjà un compte', details: [] } } },
    })
    await title()

    await user.type(within(column()).getByLabelText('E-mail'), MEMBER.email)
    await user.type(within(column()).getByLabelText('Mot de passe'), 'un mot de passe solide')
    await user.click(within(column()).getByRole('checkbox'))
    await user.click(within(column()).getByRole('button', { name: 'Créer mon passeport' }))

    expect(await within(column()).findByText('Cet e-mail a déjà un compte')).toBeInTheDocument()
    expect(within(column()).getByLabelText('E-mail')).toHaveAccessibleDescription('Cet e-mail a déjà un compte')
  })

  it('réseau coupé : la phrase de secours tutoie aussi', async () => {
    const user = userEvent.setup()
    stubMedia({ desktop: true, finePointer: true })
    const fetchMock = stubApi(API)
    const reply = fetchMock.getMockImplementation()
    fetchMock.mockImplementation((url, options) =>
      url === '/api/auth/login' ? Promise.reject(new TypeError('Failed to fetch')) : reply(url, options),
    )
    renderApp('/connexion')
    await title()

    await logIn(user)

    expect(await within(column()).findByRole('alert')).toHaveTextContent('Impossible de joindre Elsewhere. Vérifie ta connexion, puis réessaie.')
    expect(within(column()).getByRole('alert')).not.toHaveTextContent(/Vérifiez|réessayez/)
  })
})

describe('Ordinateur : retour à la vue d’où l’on venait, la radio continue', () => {
  it('depuis le Passeport, le bouton rond ouvre la connexion ; après succès, retour au Passeport', async () => {
    const user = userEvent.setup()
    openDesktop('/passeport', LOGIN_OK)

    await user.click(await within(column()).findByRole('link', { name: 'Me connecter' }))
    await title()
    await logIn(user)

    expect(await within(column()).findByRole('heading', { level: 1, name: 'Passeport' })).toBeInTheDocument()
    expect(within(column()).getByRole('link', { name: 'Mon compte' })).toHaveTextContent(/^J$/)
  })

  it('la vue de départ survit au changement d’onglet', async () => {
    const user = userEvent.setup()
    openDesktop('/moments', REGISTER_OK)

    await user.click(await within(column()).findByRole('link', { name: 'Me connecter' }))
    await user.click(within(await tabsAfterTitle()).getByRole('link', { name: 'Créer mon passeport' }))
    await user.type(within(column()).getByLabelText('E-mail'), MEMBER.email)
    await user.type(within(column()).getByLabelText('Mot de passe'), 'un mot de passe solide')
    await user.click(within(column()).getByRole('checkbox'))
    await user.click(within(column()).getByRole('button', { name: 'Créer mon passeport' }))

    expect(await within(column()).findByRole('heading', { level: 1, name: 'Mes moments' })).toBeInTheDocument()
  })

  it('depuis le Passeport sans compte, « Crée ton passeport pour les garder » ramène au Passeport', async () => {
    const user = userEvent.setup()
    openDesktop('/passeport', LOGIN_OK)

    // L'invitation de la vue Passeport (ELS-103) mène à l'onglet
    // « Créer mon passeport » ; la vue de départ suit d'un onglet à l'autre.
    await user.click(await within(column()).findByRole('link', { name: 'Crée ton passeport pour les garder' }))
    await title()
    expect(within(tabs()).getByRole('link', { name: 'Créer mon passeport' })).toHaveAttribute('aria-current', 'page')
    await user.click(within(tabs()).getByRole('link', { name: 'Se connecter' }))
    await logIn(user)

    expect(await within(column()).findByRole('heading', { level: 1, name: 'Passeport' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' })).not.toBeInTheDocument()
  })

  it('depuis Mes moments sans compte, « Crée ton passeport » de l’invitation ramène à Mes moments', async () => {
    const user = userEvent.setup()
    openDesktop('/moments', REGISTER_OK)

    await user.click(await within(column()).findByRole('link', { name: 'Crée ton passeport' }))
    await title()
    expect(within(tabs()).getByRole('link', { name: 'Créer mon passeport' })).toHaveAttribute('aria-current', 'page')
    await user.type(within(column()).getByLabelText('E-mail'), MEMBER.email)
    await user.type(within(column()).getByLabelText('Mot de passe'), 'un mot de passe solide')
    await user.click(within(column()).getByRole('checkbox'))
    await user.click(within(column()).getByRole('button', { name: 'Créer mon passeport' }))

    expect(await within(column()).findByRole('heading', { level: 1, name: 'Mes moments' })).toBeInTheDocument()
  })

  it('/compte sans être connecté : après la connexion, la vue Compte', async () => {
    const user = userEvent.setup()
    openDesktop('/compte', LOGIN_OK)
    await title()

    await logIn(user)

    expect(await within(column()).findByRole('heading', { level: 1, name: 'Mon compte' })).toBeInTheDocument()
  })

  it('la radio continue pendant toute la connexion : même élément audio, aucun nouveau play()', async () => {
    const { play, pause } = stubAudio()
    const user = userEvent.setup()
    openDesktop('/lieux', LOGIN_OK)
    await listenToCoolFm(user)
    const audio = theAudio()
    expect(play).toHaveBeenCalledTimes(1)

    await user.click(within(column()).getByRole('link', { name: 'Me connecter' }))
    await title()
    // Le mini-lecteur reste en bas de la colonne.
    expect(within(column()).getByRole('region', { name: 'Mini-lecteur' })).toBeInTheDocument()
    await user.click(within(tabs()).getByRole('link', { name: 'Créer mon passeport' }))
    await user.click(within(tabs()).getByRole('link', { name: 'Se connecter' }))
    await logIn(user)

    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(theAudio()).toBe(audio)
    expect(audio).toHaveAttribute('src', 'https://flux.example/cool')
    expect(play).toHaveBeenCalledTimes(1)
    expect(pause).not.toHaveBeenCalled()
  })

  it('un moment tamponné sans compte est rattaché après l’inscription, une seule fois', async () => {
    stubAudio()
    const user = userEvent.setup()
    const fetchMock = openDesktop('/lieux', {
      ...REGISTER_OK,
      'POST /moments': { status: 201, body: { moment: { id: 1, stationId: 21, trackTitle: null } } },
    })
    await listenToCoolFm(user)
    const listen = within(column()).getByRole('region', { name: 'En écoute' })
    await user.click(within(listen).getByRole('button', { name: 'Tamponner ce moment' }))
    await user.click(within(listen).getByRole('link', { name: 'Crée ton passeport' }))

    await title()
    expect(within(column()).getByText(/Ton moment t’attend : Cool FM, Lagos/)).toBeInTheDocument()
    await user.type(within(column()).getByLabelText('E-mail'), MEMBER.email)
    await user.type(within(column()).getByLabelText('Mot de passe'), 'un mot de passe solide')
    await user.click(within(column()).getByRole('checkbox'))
    await user.click(within(column()).getByRole('button', { name: 'Créer mon passeport' }))

    expect(await within(column()).findByText('Moment tamponné : Cool FM, Lagos.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', '/moments')).toHaveLength(1)
  })

  it('déjà connecté, /connexion ramène à l’Écoute', async () => {
    openDesktop('/connexion', { 'GET /auth/me': { status: 200, body: { user: MEMBER } } })
    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    await vi.waitFor(() => expect(within(column()).getByRole('link', { name: 'Mon compte' })).toBeInTheDocument())
  })
})

// Attend le titre de la vue, puis renvoie les onglets.
async function tabsAfterTitle() {
  await title()
  return tabs()
}
