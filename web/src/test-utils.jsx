// Rôle : outils partagés par les tests d'écrans. renderApp() affiche toute
// l'application à une adresse donnée, avec une fausse API : les tests
// vérifient ce que voit et fait le membre, sans lancer de serveur.
import { render } from '@testing-library/react'
import { BrowserRouter, MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import App from './App.jsx'
import { AuthProvider } from './auth/AuthProvider.jsx'

export const MEMBER = {
  id: 7,
  email: 'julien@exemple.fr',
  role: 'member',
  consentAt: '2026-11-11T20:58:00.000Z',
  createdAt: '2026-11-11T20:58:00.000Z',
}

const NOT_CONNECTED = { status: 401, body: { error: { message: 'Connexion requise', details: [] } } }

// Installe une fausse API. Reçoit un objet { 'POST /auth/login': { status, body } }.
// Une réponse peut aussi être une fonction qui renvoie (plus tard) { status,
// body } : le test imite ainsi une API lente, et voit l'état de chargement.
// Une route absente répond comme l'API quand personne n'est connecté : 401
// sur /auth/me. Renvoie le faux fetch, pour vérifier les appels reçus.
export function stubApi(routes = {}) {
  return installFakeFetch(routes, async () => routes['GET /auth/me'] ?? NOT_CONNECTED)
}

// Comme stubApi, mais GET /auth/me reste sans réponse jusqu'à ce que le
// test appelle answerMe({ status, body }) : on imite une API lente.
// Renvoie { fetchMock, answerMe }.
export function stubApiWithPendingMe(routes = {}) {
  let answerMe
  const pending = new Promise((resolve) => {
    answerMe = resolve
  })
  const fetchMock = installFakeFetch(routes, () => pending)
  return { fetchMock, answerMe }
}

// Remplace fetch. Reçoit les réponses par route et une fonction qui donne
// (plus ou moins vite) la réponse de GET /auth/me ; renvoie le faux fetch.
function installFakeFetch(routes, meAnswer) {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const key = `${options.method ?? 'GET'} ${url.replace(/^\/api/, '')}`
    const route = key === 'GET /auth/me' ? await meAnswer() : routes[key]
    if (!route) throw new Error(`Route non prévue par le test : ${key}`)
    const answer = typeof route === 'function' ? await route() : route
    if (answer.status === 204) return new Response(null, { status: 204 })
    return Response.json(answer.body, { status: answer.status })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

// Affiche l'application entière à l'adresse « path », comme le ferait
// main.jsx, mais avec un routeur en mémoire (pas de vraie barre d'adresse).
export function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

// Comme renderApp, mais avec le vrai historique du navigateur (celui de
// jsdom) : le test peut appuyer sur « retour » (window.history.back()) et
// lire window.location, comme une personne avec son navigateur (ELS-97).
// Reçoit l'adresse de départ ; l'historique repart d'elle.
export function renderAppInBrowser(path = '/') {
  window.history.replaceState(null, '', path)
  return render(
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>,
  )
}

// Remplace la lecture du son (ELS-25) : jsdom ne sait pas jouer un flux.
// Reçoit, en option, playError : l'erreur que play() doit renvoyer (son
// bloqué par le navigateur, par exemple). Renvoie { play, pause, load } :
// les faux play(), pause() et load(), pour vérifier quand le son a été
// lancé, mis en pause ou rechargé. Les faux sont retirés après chaque test
// (test-setup.js).
export function stubAudio({ playError } = {}) {
  const play = vi
    .spyOn(HTMLMediaElement.prototype, 'play')
    .mockImplementation(() => (playError ? Promise.reject(playError) : Promise.resolve()))
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})
  return { play, pause, load }
}

// Le seul élément audio de l'application (PlayerProvider).
export function theAudio() {
  return document.querySelector('audio')
}

// Le code pays du drapeau en pixels affiché dans un élément (ELS-78), ou
// null s'il n'y en a pas (petite antenne, ou rien). Reçoit l'élément.
export function flagOf(element) {
  return element.querySelector('img.pixel-flag')?.dataset.countryCode ?? null
}

// Raccourci : les appels reçus par la fausse API pour une route donnée.
export function callsTo(fetchMock, method, path) {
  return fetchMock.mock.calls.filter(
    ([url, options = {}]) => url === `/api${path}` && (options.method ?? 'GET') === method,
  )
}

// Simule window.matchMedia (absent de jsdom), qui répond aux requêtes CSS
// des crochets useDesktop et useFinePointer (ELS-79, ELS-80). Reçoit
// { desktop, finePointer } : true pour la version ordinateur (64rem de
// large et plus) et pour une souris. Toute autre requête répond false.
// Renvoie set({ desktop?, finePointer? }), qui change une réponse comme le
// navigateur (événement « change ») : fenêtre agrandie, souris branchée…
// Retiré après chaque test (vi.unstubAllGlobals, test-setup.js).
export function stubMedia({ desktop = false, finePointer = false } = {}) {
  const answers = { '(min-width: 64rem)': desktop, '(hover: hover) and (pointer: fine)': finePointer }
  const listeners = new Set()
  vi.stubGlobal('matchMedia', (media) => ({
    media,
    get matches() {
      return answers[media] ?? false
    },
    addEventListener: (type, listener) => listeners.add(listener),
    removeEventListener: (type, listener) => listeners.delete(listener),
  }))
  return function set(changes) {
    if ('desktop' in changes) answers['(min-width: 64rem)'] = changes.desktop
    if ('finePointer' in changes) answers['(hover: hover) and (pointer: fine)'] = changes.finePointer
    listeners.forEach((listener) => listener())
  }
}
