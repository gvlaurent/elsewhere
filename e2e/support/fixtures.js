// Rôle : les outils communs des tests de bout en bout (ELS-28). Chaque
// fichier de test importe test et expect d'ici, et non de @playwright/test,
// pour recevoir sans rien écrire :
// - le saut des tests quand la base manque (DATABASE_URL absente) ;
// - le son simulé (voir simulateAudio), et playedSources pour le lire ;
// - des raccourcis pour créer un membre ou garder un moment par l'API ;
// - passEntryScreen, qui passe l'écran d'entrée (ELS-78).
import { test as base, expect } from '@playwright/test';
import { hasDatabase } from './environment.js';
import { PLACES, TEST_PASSWORD, uniqueEmail } from './test-data.js';

export { expect };

const NO_DATABASE =
  'DATABASE_URL absente : tests de bout en bout sautés (voir api/.env.example et docs/plan-de-tests.md)';

// Les adresses des flux simulés (support/test-data.js) : domaine réservé
// .invalid, qui n'existe nulle part.
const SIMULATED_STREAMS = 'https://flux.e2e.invalid/**';

// Simule la lecture du son, pour les tests qui n'ont pas besoin de
// l'entendre. Reçoit la page ; ne renvoie rien.
// Pourquoi : un test ne peut pas dépendre d'une vraie radio (hors ligne,
// lente, autre morceau) et une machine de CI n'a pas de carte son. On
// remplace donc la méthode play() de tous les éléments <audio> de la page :
// elle note l'adresse du flux demandée (window.__e2eAudio.sources, que le
// test peut vérifier), répond « lecture acceptée » et envoie l'événement
// « playing », celui qu'envoie un vrai flux quand le son arrive. load() est
// remplacé aussi : le lecteur l'appelle pour recharger le direct (ELS-76),
// et Chromium télécharge alors le flux même avec preload="none". Tout le
// reste du lecteur (états, boutons, titre en cours, radio suivante) tourne
// sans changement. Le vrai élément audio, lui, est testé avec un vrai son
// dans securite-en-tetes.test.js.
async function simulateAudio(page) {
  // Le script est injecté avant celui de l'application, à chaque
  // chargement de page : React trouve un élément audio déjà « simulé ».
  await page.addInitScript(() => {
    window.__e2eAudio = { sources: [] };
    HTMLMediaElement.prototype.play = function simulatedPlay() {
      window.__e2eAudio.sources.push(this.src);
      // Asynchrone, comme un vrai flux : le son arrive après l'appel.
      setTimeout(() => this.dispatchEvent(new Event('playing')), 50);
      return Promise.resolve();
    };
    // Rien à charger : sans cela, le faux flux serait demandé, coupé par
    // page.route() plus bas, et l'élément déclarerait une panne.
    HTMLMediaElement.prototype.load = function simulatedLoad() {};
  });
  // Sécurité : si le navigateur essayait quand même de télécharger un flux
  // simulé, la requête serait coupée ici, sans jamais sortir de la machine.
  await page.route(SIMULATED_STREAMS, (route) => route.abort());
}

export const test = base.extend({
  // Option réglable par fichier : test.use({ simulatedAudio: false }) garde
  // le vrai lecteur audio du navigateur.
  simulatedAudio: [true, { option: true }],

  // Fixture automatique : vérifiée avant chaque test, sans être demandée.
  // Sans base, le test est marqué « sauté », avec la raison dans le rapport.
  skipWithoutDatabase: [
    // Contournement : Playwright exige que le premier paramètre d'une
    // fixture soit écrit entre accolades, même vide ; ESLint s'en méfie.
    // eslint-disable-next-line no-empty-pattern
    async ({}, use, testInfo) => {
      testInfo.skip(!hasDatabase, NO_DATABASE);
      await use();
    },
    { auto: true },
  ],

  // La page de chaque test, son simulé compris si l'option le demande.
  page: async ({ page, simulatedAudio }, use) => {
    if (simulatedAudio) await simulateAudio(page);
    await use(page);
  },
});

// Les adresses des flux que le lecteur a demandées, dans l'ordre (son
// simulé, voir simulateAudio). Reçoit la page ; renvoie un tableau
// d'adresses. Un seul endroit pour tous les fichiers de tests.
export function playedSources(page) {
  return page.evaluate(() => window.__e2eAudio.sources);
}

// Attend que les radios d'une ville soient lues (GET /api/places/:id/stations,
// le tableau du direct que la carte garde en cache). Pourquoi : un clic sur
// une ville ne lance le son que si ses radios sont déjà là (règle du son
// dans le geste, ADR-0027) ; on attend cet état, puis on clique une seule
// fois. Reçoit la page et le nom de la ville ; renvoie une promesse à créer
// AVANT le geste qui déclenche la lecture (ouverture de la page, survol,
// focus) : la ville n'est lue qu'une fois, ensuite elle vient du cache.
export function waitForBoard(page, placeName) {
  return page.waitForResponse(async (response) => {
    if (!/\/api\/places\/\d+\/stations$/.test(new URL(response.url()).pathname)) return false;
    const body = await response.json().catch(() => null);
    return body?.place?.name === placeName;
  });
}

// Crée un membre par l'API, avec le consentement, et le connecte dans le
// navigateur de la page (page.request partage les cookies de la page).
// Reçoit l'objet request d'une page et un préfixe d'e-mail ; renvoie
// { email, user }.
export async function registerMember(request, prefix) {
  const email = uniqueEmail(prefix);
  const response = await request.post('/api/auth/register', {
    data: { email, password: TEST_PASSWORD, consent: true },
  });
  expect(response.status()).toBe(201);
  const { user } = await response.json();
  return { email, user };
}

// Retrouve l'identifiant d'une station du jeu de données par son nom, comme
// l'interface : liste des lieux, puis tableau du direct du bon lieu.
// Reçoit un objet request et le nom de la station ; renvoie son id. Un nom
// absent du jeu de données, ou de l'API, fait échouer le test avec un
// message qui le nomme.
export async function findStationId(request, stationName) {
  const place = PLACES.find((candidate) => candidate.stations.some((s) => s.name === stationName));
  expect(place, `station « ${stationName} » absente de support/test-data.js`).toBeDefined();
  const { places } = await (await request.get('/api/places')).json();
  const placeId = places.find((candidate) => candidate.name === place.name)?.id;
  expect(placeId, `lieu « ${place.name} » absent de GET /api/places`).toBeDefined();
  const board = await (await request.get(`/api/places/${placeId}/stations`)).json();
  const stationId = board.stations.find((station) => station.name === stationName)?.id;
  expect(stationId, `station « ${stationName} » absente du tableau du direct`).toBeDefined();
  return stationId;
}

// Garde un moment par l'API pour le membre connecté sur cet objet request,
// sans titre vu (le serveur gardera donc « titre non transmis par la radio »).
// Reçoit un objet request et le nom de la station ; renvoie le moment créé.
export async function keepMomentViaApi(request, stationName) {
  const stationId = await findStationId(request, stationName);
  const response = await request.post('/api/moments', { data: { stationId } });
  expect(response.status()).toBe(201);
  return (await response.json()).moment;
}

// Passe l'écran d'entrée : celui qu'on voit en ouvrant Elsewhere par « / ».
// Reçoit la page ; ne renvoie rien. À appeler juste après page.goto('/').
// - Sur téléphone (ELS-78, ADR-0015), une fois par onglet : touche
//   l'antenne, comme un auditeur, puis attend l'écran des lieux. La
//   consigne, qui nomme le bouton, dit « Touchez » au doigt et « Cliquez
//   sur » à la souris (ELS-79) : les deux sont acceptées ici.
// - Sur ordinateur (64rem, soit 1024 px, et plus), depuis ELS-101 : la
//   carte est déjà là et la colonne montre le passeport fermé, dont le
//   premier clic lance une radio ; l'adresse reste « / » jusque-là. Pour
//   partir, comme avant, de la vue Écoute sans son, on vérifie la
//   couverture puis on ouvre /lieux : une adresse directe ne la montre pas. Le passeport fermé lui-même est
//   testé dans passeport-ferme.test.js.
export async function passEntryScreen(page) {
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    await expect(page.getByRole('heading', { level: 1, name: 'Elsewhere' })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/lieux');
    await expect(page.getByRole('region', { name: 'En écoute' })).toBeVisible();
    return;
  }
  await page.getByRole('button', { name: /^(Touchez|Cliquez sur) l’antenne pour commencer$/ }).click();
  await expect(page).toHaveURL(/\/lieux$/);
}
