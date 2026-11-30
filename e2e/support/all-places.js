// Rôle : la vraie liste des lieux de départ (196 lieux importés, ELS-70,
// ADR-0019), servie aux tests de bout en bout qui en ont besoin. La base de
// test n'a que trois lieux : ces tests remplacent la seule réponse de
// GET /api/places (et le tableau du direct de chaque lieu) par cette liste,
// le reste de l'application tournant pour de vrai. Utilisé par
// drapeaux.test.js (ELS-85) et recherche-lieu.test.js (ELS-92).
import { STARTING_PLACES } from '../../api/src/config/starting-places.js';

// Les lieux tels que les renverrait l'API après l'importation, triés par
// pays en français puis par nom (comme le service des lieux). Chacun a
// 3 radios : ici, tous les lieux importés sont « en direct ».
const FRENCH_ORDER = new Intl.Collator('fr');
export const ALL_PLACES = STARTING_PLACES.map((place, index) => ({
  id: 1000 + index,
  name: place.name,
  countryCode: place.countryCode,
  countryName: place.countryName,
  timezone: place.timezone,
  latitude: place.latitude,
  longitude: place.longitude,
  stationCount: 3,
})).sort((a, b) => FRENCH_ORDER.compare(a.countryName, b.countryName) || FRENCH_ORDER.compare(a.name, b.name));

// Pourquoi : un test doit voir la vraie liste sans importer l'annuaire.
// Reçoit la page et, au besoin, une autre liste de lieux (ALL_PLACES par
// défaut) ; ne renvoie rien. Remplace la réponse de GET /api/places, et le
// tableau du direct de chaque lieu par une radio sans titre (jamais de faux
// titre).
export async function stubAllPlaces(page, places = ALL_PLACES) {
  await page.route('**/api/places', (route) => route.fulfill({ json: { places } }));
  await page.route(/\/api\/places\/\d+\/stations$/, (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/')[3]);
    const { name, countryCode, countryName, timezone } = places.find((candidate) => candidate.id === id);
    const place = { id, name, countryCode, countryName, timezone };
    const station = { id: 1, name: 'Radio de test', streamUrl: 'https://flux.e2e.invalid/test', homepageUrl: null, title: null };
    return route.fulfill({ json: { place, stations: [station] } });
  });
}
