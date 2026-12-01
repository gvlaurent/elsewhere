// Tests de la vue Compte sur ordinateur (ELS-105, refonte Atlas) : la page
// d'identité du passeport, ouverte par le bouton rond de la colonne. Toutes
// les données viennent de l'API existante (/auth/me et /moments). Après
// « Se déconnecter », la colonne passe sur Écoute, le bouton rond devient
// la silhouette, et la radio continue. Sur téléphone, la même vue s'ouvre
// dans le tiroir (PassportDrawer.test.jsx, ELS-110).
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  MEMBER, callsTo, renderApp, stubApi, stubAudio, stubMedia, theAudio,
} from '../test-utils.jsx'

const LAGOS = {
  id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos',
  latitude: 6.45, longitude: 3.39, stationCount: 1,
}
const LAGOS_PLACE = { id: 2, name: 'Lagos', countryCode: 'NG', countryName: 'Nigeria', timezone: 'Africa/Lagos' }
const COOL_FM = { id: 21, name: 'Cool FM', streamUrl: 'https://flux.example/cool', homepageUrl: null, title: null }

// Le membre s'est inscrit le 3 octobre et a donné son consentement le
// 11 novembre : deux dates différentes, pour vérifier que chacune est à
// sa place.
const ACCOUNT = { ...MEMBER, createdAt: '2026-10-03T09:00:00.000Z', consentAt: '2026-11-11T20:58:00.000Z' }
const momentsOf = (count) => Array.from({ length: count }, (_, index) => ({ id: index + 1 }))

const API = {
  'GET /auth/me': { status: 200, body: { user: ACCOUNT } },
  'GET /themes': { status: 200, body: { themes: [] } },
  'GET /places': { status: 200, body: { places: [LAGOS] } },
  'GET /places/2/stations': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM] } },
  'GET /places/random': { status: 200, body: { place: LAGOS_PLACE, stations: [COOL_FM], stationId: 21 } },
  'GET /stations/21/now-playing': { status: 200, body: { stationId: 21, title: null, readAt: null } },
  'GET /moments': { status: 200, body: { moments: momentsOf(8) } },
  'POST /auth/logout': { status: 204 },
}

// Ouvre une adresse en version ordinateur. Reçoit l'adresse et les
// réponses de l'API à changer ; renvoie le faux fetch.
function openDesktop(path, overrides = {}) {
  stubMedia({ desktop: true, finePointer: true })
  const fetchMock = stubApi({ ...API, ...overrides })
  renderApp(path)
  return fetchMock
}

// Lance Cool FM depuis la recherche au-dessus de la carte (ELS-99), qui
// remplace les menus « Lieu », « Radio » et « Écouter » : taper « lagos »,
// puis choisir la radio dans les suggestions (ses radios sont lues d'avance
// pendant la frappe). Reçoit l'utilisateur simulé ; ne renvoie rien.
async function listenToCoolFm(user) {
  await user.type(await screen.findByRole('combobox', { name: 'Chercher une ville ou une radio' }), 'lagos')
  await user.click(await screen.findByRole('option', { name: 'Cool FM — Lagos, Nigeria' }))
}

const column = () => screen.getByRole('region', { name: 'Passeport' })
const identityPage = () => within(column()).getByRole('region', { name: 'Mon compte' })

// Le texte affiché en face d'un intitulé de la page d'identité
// (« Titulaire », « Délivré le », « Tampons ») : le <dd> qui suit le <dt>.
function valueOf(term) {
  return within(identityPage()).getByText(term, { selector: 'dt' }).nextElementSibling
}

describe('Ordinateur : la vue Compte, une page d’identité du passeport', () => {
  it('montre le titulaire, la date d’inscription, le nombre de tampons et le consentement, tirés de l’API', async () => {
    const fetchMock = openDesktop('/compte')

    expect(await within(column()).findByRole('heading', { level: 1, name: 'Mon compte' })).toBeInTheDocument()
    expect(valueOf('Titulaire')).toHaveTextContent(ACCOUNT.email)
    expect(valueOf('Délivré le')).toHaveTextContent('3 octobre 2026')
    await within(identityPage()).findByText('8 moments')
    expect(valueOf('Tampons')).toHaveTextContent('8 moments')
    expect(within(identityPage()).getByText('Consentement donné le 11 novembre 2026. Tes moments restent privés.'))
      .toBeInTheDocument()
    // Deux lectures, chacune une seule fois : celle de la vue Compte (le
    // nombre de tampons) et celle de la carte, qui dessine les villes
    // tamponnées depuis ELS-98 (use-stamped-places.js).
    expect(callsTo(fetchMock, 'GET', '/moments')).toHaveLength(2)
  })

  it('un seul tampon : « 1 moment », au singulier', async () => {
    openDesktop('/compte', { 'GET /moments': { status: 200, body: { moments: momentsOf(1) } } })
    expect(await within(column()).findByText('1 moment')).toBeInTheDocument()
  })

  it('sans réponse de /moments, le nombre de tampons n’est pas inventé', async () => {
    openDesktop('/compte', {
      'GET /moments': { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } },
    })
    await within(column()).findByRole('heading', { level: 1, name: 'Mon compte' })
    expect(await within(identityPage()).findByText('Non disponible')).toBeInTheDocument()
    expect(within(identityPage()).queryByText(/\d+ moments?$/)).not.toBeInTheDocument()
  })

  it('« Retour au passeport » mène à /passeport, et pas de « Retour à l’écoute » en double', async () => {
    openDesktop('/compte')
    const back = await within(column()).findByRole('link', { name: 'Retour au passeport' })
    expect(back).toHaveAttribute('href', '/passeport')
    expect(within(column()).queryByRole('link', { name: 'Retour à l’écoute' })).not.toBeInTheDocument()
  })

  it('pas de « Supprimer mes données » tant qu’ELS-40 n’est pas fait : aucun bouton mort', async () => {
    openDesktop('/compte')
    await within(column()).findByRole('heading', { level: 1, name: 'Mon compte' })
    expect(screen.queryByText('Supprimer mes données')).not.toBeInTheDocument()
  })

  it('le bouton rond porte l’anneau rose (aria-current) seulement dans la vue Compte', async () => {
    const user = userEvent.setup()
    openDesktop('/lieux')
    const avatar = await within(column()).findByRole('link', { name: 'Mon compte' })
    expect(avatar).not.toHaveAttribute('aria-current')

    await user.click(avatar)
    await within(column()).findByRole('heading', { level: 1, name: 'Mon compte' })
    expect(within(column()).getByRole('link', { name: 'Mon compte' })).toHaveAttribute('aria-current', 'page')

    await user.click(within(column()).getByRole('link', { name: 'Retour au passeport' }))
    await within(column()).findByRole('heading', { level: 1, name: 'Passeport' })
    expect(within(column()).getByRole('link', { name: 'Mon compte' })).not.toHaveAttribute('aria-current')
  })

  it('le mini-lecteur reste en bas de la vue Compte', async () => {
    const user = userEvent.setup()
    stubAudio()
    openDesktop('/lieux')
    await listenToCoolFm(user)

    await user.click(within(column()).getByRole('link', { name: 'Mon compte' }))
    const mini = await within(column()).findByRole('region', { name: 'Mini-lecteur' })
    expect(within(mini).getByText('Cool FM')).toBeInTheDocument()
  })
})

describe('Ordinateur : se déconnecter depuis la vue Compte', () => {
  it('la colonne passe sur Écoute, le bouton rond devient la silhouette, et la radio continue', async () => {
    const { play, pause } = stubAudio()
    const user = userEvent.setup()
    const fetchMock = openDesktop('/lieux')
    await listenToCoolFm(user)
    fireEvent(theAudio(), new Event('playing'))
    const audio = theAudio()

    await user.click(within(column()).getByRole('link', { name: 'Mon compte' }))
    await user.click(await within(column()).findByRole('button', { name: 'Se déconnecter' }))

    expect(callsTo(fetchMock, 'POST', '/auth/logout')).toHaveLength(1)
    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    const avatar = within(column()).getByRole('link', { name: 'Me connecter' })
    expect(avatar).toHaveAttribute('href', '/connexion')
    expect(avatar.querySelector('svg')).not.toBeNull()
    // La radio continue : le même élément audio, aucun nouveau play().
    expect(theAudio()).toBe(audio)
    expect(audio).toHaveAttribute('src', 'https://flux.example/cool')
    expect(play).toHaveBeenCalledTimes(1)
    expect(pause).not.toHaveBeenCalled()
    expect(within(column()).getByRole('button', { name: 'Mettre en pause Cool FM' })).toBeInTheDocument()
  })

  it('après la déconnexion, le focus va à la vue de la colonne, et non à la page entière', async () => {
    const user = userEvent.setup()
    openDesktop('/compte')
    await user.click(await within(column()).findByRole('button', { name: 'Se déconnecter' }))

    await within(column()).findByRole('region', { name: 'En écoute' })
    // Le bouton cliqué a disparu : sans cela, le focus retomberait sur
    // <body>, et le clavier repartirait du haut de la page.
    expect(document.activeElement).toBe(screen.getByRole('main'))
    expect(column()).toContainElement(document.activeElement)
  })

  it('une déconnexion ratée puis réussie mène quand même à la vue Écoute', async () => {
    const user = userEvent.setup()
    let attempt = 0
    openDesktop('/compte', {
      'POST /auth/logout': () => {
        attempt += 1
        return attempt === 1
          ? { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } }
          : { status: 204 }
      },
    })
    await user.click(await within(column()).findByRole('button', { name: 'Se déconnecter' }))
    await within(column()).findByRole('alert')

    await user.click(within(column()).getByRole('button', { name: 'Se déconnecter' }))

    expect(await within(column()).findByRole('region', { name: 'En écoute' })).toBeInTheDocument()
    expect(within(column()).getByRole('link', { name: 'Me connecter' })).toBeInTheDocument()
  })

  it('une déconnexion qui échoue est signalée, et le membre reste sur son compte', async () => {
    const user = userEvent.setup()
    openDesktop('/compte', {
      'POST /auth/logout': { status: 500, body: { error: { message: 'Erreur interne du serveur', details: [] } } },
    })
    await user.click(await within(column()).findByRole('button', { name: 'Se déconnecter' }))

    expect(await within(column()).findByRole('alert')).toHaveTextContent('Erreur interne du serveur')
    expect(within(column()).getByRole('heading', { level: 1, name: 'Mon compte' })).toBeInTheDocument()
    expect(within(column()).getByRole('link', { name: 'Mon compte' })).toBeInTheDocument()
  })

  it('sans compte, /compte ouvre toujours la vue Connexion dans la colonne (ELS-106)', async () => {
    openDesktop('/compte', { 'GET /auth/me': { status: 401, body: { error: { message: 'Connexion requise', details: [] } } } })
    expect(
      await within(column()).findByRole('heading', { level: 1, name: 'Fais tamponner ton passeport' }),
    ).toBeInTheDocument()
    // La vue Connexion a son rendu Atlas : son propre « Retour à l'écoute »,
    // sans celui de la colonne en double.
    expect(within(column()).getAllByRole('link', { name: 'Retour à l’écoute' })).toHaveLength(1)
  })
})
