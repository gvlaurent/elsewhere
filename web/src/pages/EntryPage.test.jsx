// Tests de l'écran d'entrée du téléphone (ELS-78, ADR-0015), repris du
// prototype : il s'affiche seulement quand on ouvre Elsewhere par « / »,
// une seule fois par séance. Sur ordinateur, depuis ELS-101, c'est le
// passeport fermé (ClosedPassport.test.jsx), à chaque ouverture (ELS-80). Son bouton (l'antenne) mène aux lieux, au doigt comme au
// clavier, sans lancer de son. Sa consigne suit le pointeur (ELS-79) :
// « Touchez » au doigt, « Cliquez sur » à la souris.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from '../App.jsx'
import { AuthProvider } from '../auth/AuthProvider.jsx'
import { renderApp, stubApi, stubAudio, stubMedia } from '../test-utils.jsx'

const PLACES = {
  'GET /places': {
    status: 200,
    body: {
      places: [{ id: 1, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar', stationCount: 7 }],
    },
  },
}

const ENTRY_BUTTON = { name: 'Touchez l’antenne pour commencer' }

// La sortie joue une courte animation avant d'ouvrir les lieux. jsdom ne
// joue pas les animations CSS : l'écran part alors par son repli (1,5 s).
// On laisse donc plus que la seconde d'attente habituelle de findBy.
const AFTER_EXIT = { timeout: 3000 }

// Signale la fin d'une animation CSS sur un élément, comme le navigateur.
// Contournement : jsdom ne connaît pas AnimationEvent. React se rabat
// alors sur le nom préfixé « webkitAnimationEnd », et fireEvent ignore
// animationName : on crée l'événement et on pose son nom à la main.
// Reçoit l'élément et le nom de l'animation ; ne renvoie rien.
function endAnimation(element, animationName) {
  const type = 'AnimationEvent' in window ? 'animationend' : 'webkitAnimationEnd'
  const event = new Event(type, { bubbles: true })
  Object.defineProperty(event, 'animationName', { value: animationName })
  fireEvent(element, event)
}

// Affiche l'état de l'adresse actuelle (location.state), pour vérifier ce
// que l'historique garde. Ne reçoit rien ; renvoie un petit texte.
function LocationStateProbe() {
  const { state } = useLocation()
  return <output data-testid="location-state">{JSON.stringify(state)}</output>
}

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

    // La coquille du téléphone : la page et le tiroir du passeport (ELS-110).
    expect(await screen.findByRole('region', { name: 'Passeport' })).toBeInTheDocument()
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
  it('la sortie ouvre les lieux dès la fin de son animation (animationend), sans attendre le repli', async () => {
    stubApi(PLACES)
    renderApp('/')
    await userEvent.click(await screen.findByRole('button', ENTRY_BUTTON))

    // Le navigateur signale la fin du zoom : les lieux s'ouvrent aussitôt,
    // bien avant le repli de 1,5 s (findBy n'attend ici qu'une seconde).
    endAnimation(document.querySelector('.entry'), 'entry-zoom-out')
    expect(await screen.findByRole('list', { name: 'Lieux en direct' })).toBeInTheDocument()
  })

  it('l’animation d’arrivée sur les lieux ne joue qu’à la sortie de l’écran d’entrée : rien ne reste dans l’historique', async () => {
    stubApi(PLACES)
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <App />
          <LocationStateProbe />
        </AuthProvider>
      </MemoryRouter>,
    )
    await userEvent.click(await screen.findByRole('button', ENTRY_BUTTON))
    await screen.findByRole('list', { name: 'Lieux en direct' }, AFTER_EXIT)

    // L'écran des lieux arrive avec l'animation…
    expect(screen.getByRole('main')).toHaveClass('screen--arrive')
    // … mais l'adresse /lieux de l'historique n'en garde aucune trace : un
    // rechargement ou un retour arrière ne la rejoue pas.
    // (L'effacement se fait dans un effet, juste après l'affichage.)
    await waitFor(() => expect(screen.getByTestId('location-state')).toHaveTextContent('null'))
    expect(screen.getByRole('main')).toHaveClass('screen--arrive')
    // Et la classe s'en va à la fin de l'animation.
    endAnimation(screen.getByRole('main'), 'screen-arrive')
    expect(screen.getByRole('main')).not.toHaveClass('screen--arrive')
  })

  it('à la souris, la consigne et le nom du bouton disent « Cliquez sur l’antenne » (ELS-79)', async () => {
    stubMedia({ finePointer: true })
    stubApi(PLACES)
    renderApp('/')

    expect(await screen.findByRole('button', { name: 'Cliquez sur l’antenne pour commencer' })).toBeInTheDocument()
    expect(screen.getByText('Cliquez sur l’antenne pour commencer')).toBeInTheDocument()
    expect(screen.queryByText(/Touchez/)).not.toBeInTheDocument()
  })

  it('au doigt, « Touchez l’antenne » ; la consigne suit un changement de pointeur (ELS-79)', async () => {
    const setMedia = stubMedia({ finePointer: false })
    stubApi(PLACES)
    renderApp('/')

    expect(await screen.findByRole('button', ENTRY_BUTTON)).toBeInTheDocument()
    expect(screen.queryByText(/Cliquez/)).not.toBeInTheDocument()

    act(() => setMedia({ finePointer: true }))
    expect(screen.getByRole('button', { name: 'Cliquez sur l’antenne pour commencer' })).toBeInTheDocument()
  })

  // --- Version ordinateur : le passeport fermé remplace l'antenne (ELS-101) ---
  // La couverture elle-même, et sa règle « à chaque ouverture par / »
  // (ELS-80), sont testées dans components/ClosedPassport.test.jsx.

  it('sur ordinateur, « / » ne montre plus l’antenne : la carte et le passeport fermé', async () => {
    stubMedia({ desktop: true, finePointer: true })
    stubApi({ ...PLACES, 'GET /places/1/stations': { status: 200, body: { place: PLACES['GET /places'].body.places[0], stations: [] } } })
    renderApp('/')

    expect(await screen.findByRole('region', { name: 'Carte des lieux' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /antenne pour commencer/ })).not.toBeInTheDocument()
  })

  it.each(['/lieux', '/passeport'])('sur ordinateur, ne s’affiche jamais sur un lien direct (%s)', async (path) => {
    stubMedia({ desktop: true, finePointer: true })
    stubApi(PLACES)
    renderApp(path)

    // La coquille de l'ordinateur : la colonne passeport (ELS-97).
    expect(await screen.findByRole('region', { name: 'Passeport' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /antenne pour commencer/ })).not.toBeInTheDocument()
  })

  it('sur ordinateur, ne s’affiche pas au retour à « / » depuis un autre écran (retour d’une connexion)', async () => {
    stubMedia({ desktop: true, finePointer: true })
    stubApi(PLACES)
    render(
      <MemoryRouter initialEntries={['/connexion', '/']} initialIndex={1}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    )

    // La coquille de l'ordinateur : la colonne passeport (ELS-97).
    expect(await screen.findByRole('region', { name: 'Passeport' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /antenne pour commencer/ })).not.toBeInTheDocument()
  })

  it('la largeur est lue à l’arrivée sur « / » : un téléphone qui a déjà vu l’écran ne le revoit pas', async () => {
    stubMedia({ desktop: false })
    stubApi(PLACES)
    sessionStorage.setItem('elsewhere.entrySeen', '1')
    renderApp('/')

    // La coquille du téléphone : la page et le tiroir du passeport (ELS-110).
    expect(await screen.findByRole('region', { name: 'Passeport' })).toBeInTheDocument()
    expect(screen.queryByRole('button', ENTRY_BUTTON)).not.toBeInTheDocument()
  })
})
