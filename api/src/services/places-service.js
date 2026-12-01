// Rôle : service des lieux, du tableau du direct (F1, ELS-23) et du tirage
// de « Surprends-moi » (ELS-70). Porte les règles métier de ces écrans :
// - une station n'affiche son titre que s'il a été lu il y a moins de
//   5 minutes (freshTitle), sinon null, que l'interface écrit « titre
//   indisponible » ;
// - les lieux sont triés par pays en français, puis par nom (Intl.Collator) ;
// - le tirage prend au hasard un lieu qui a des radios, puis une de ses
//   radios (drawRandomStation) ;
// - le filtre par thème (ELS-86, ADR-0021), facultatif sur les trois : un
//   thème hors de la liste fermée lève une 404 « Thème introuvable ».
// Il ne connaît pas HTTP : il lève une HttpError 404 pour un lieu inconnu
// ou un tirage sans radio, que la gestion d'erreurs centrale traduit en
// réponse.
//
// Mémoire courte (ELS-119, ADR-0029) : seule listPlaces passe par la
// mémoire qu'on lui fournit (memo, la mémoire de l'application) ; c'est ici
// que se décident ce qui est gardé et la forme des clés. Le tableau du
// direct et le tirage n'y passent jamais : titres frais, jamais de faux titre.
//
// Chaque fonction reçoit en dernier { repositories } (et, pour le tirage,
// random) : les vraies fonctions d'accès aux données par défaut, des
// fonctions simulées dans les tests, qui vérifient ainsi la règle sans base.
import { HttpError } from '../errors/http-error.js';
import { findThemeBySlugInList } from '../config/themes.js';
import { freshTitle } from './fresh-title.js';
import { findPlaceById, findPlacesWithActiveStations } from '../repositories/places-repository.js';
import { findActiveStationsByPlace } from '../repositories/stations-repository.js';
import { NO_MEMO_CACHE } from './memo-cache.js';

const DEFAULT_REPOSITORIES = { findPlacesWithActiveStations, findPlaceById, findActiveStationsByPlace };

// Compare deux textes comme un dictionnaire français : « Égypte » se range
// à E, et non après Z comme dans un tri par codes de caractères (celui de
// la base). Créé une seule fois : un Collator coûte cher à fabriquer.
const FRENCH_ORDER = new Intl.Collator('fr');

// Vérifie le thème du filtre (ELS-86). Reçoit son slug, ou null sans
// filtre. Ne renvoie rien ; lève une HttpError 404 si le thème n'est pas
// dans la liste fermée (la liste fait foi, ADR-0008 : pas besoin de la
// base), comme GET /api/themes/:slug/stations.
function checkTheme(themeSlug) {
  if (themeSlug !== null && !findThemeBySlugInList(themeSlug)) throw new HttpError(404, 'Thème introuvable');
}

// Liste les lieux à montrer : ceux qui ont au moins une station active.
// Reçoit db et, en option, { themeSlug, repositories } : avec un thème, ne
// garde que les lieux qui ont au moins une station active de ce thème, et
// stationCount ne compte qu'elles (ELS-86). Renvoie [{ id, name,
// countryCode, countryName, timezone, latitude, longitude, stationCount }],
// triés par pays en français, puis par nom de lieu (ELS-70 : avec environ
// 200 lieux, on cherche d'abord son pays) ; la position vaut null pour un
// lieu sans position, qui n'a pas d'antenne sur la carte (ELS-80).
// Le tri est fait ici, une fois pour tous les écrans, et non par
// l'interface à chaque affichage.
// L'heure locale n'est pas calculée ici : le navigateur la calcule avec le
// fuseau, et la tient à jour chaque minute (ADR-0007).
// Reçoit aussi, en option, memo : la mémoire courte de l'application
// (ELS-119) ; sans elle (NO_MEMO_CACHE), chaque appel relit la base. La
// liste est gardée sous la clé « places:<thème> » (« places: » sans thème).
// Le thème est vérifié avant la mémoire : un thème inventé lève sa 404 sans
// jamais créer de clé, et la mémoire ne peut pas grossir.
export async function listPlaces(
  db,
  { themeSlug = null, repositories = DEFAULT_REPOSITORIES, memo = NO_MEMO_CACHE } = {},
) {
  checkTheme(themeSlug);
  return memo.remember(`places:${themeSlug ?? ''}`, async () => {
    const places = await repositories.findPlacesWithActiveStations(db, { themeSlug });
    // toSorted : une copie triée, la liste reçue reste telle quelle.
    return places.toSorted(
      (a, b) => FRENCH_ORDER.compare(a.countryName, b.countryName) || FRENCH_ORDER.compare(a.name, b.name),
    );
  });
}

// Tire un élément d'une liste. Reçoit la liste et random, une fonction qui
// renvoie un nombre de 0 (compris) à 1 (exclu), comme Math.random. Renvoie
// l'élément tiré, ou undefined si la liste est vide.
function pickAtRandom(items, random) {
  // Math.min : une fonction simulée qui renverrait 1 donnerait un indice
  // hors de la liste ; on reste sur le dernier élément.
  return items[Math.min(Math.floor(random() * items.length), items.length - 1)];
}

// « Surprends-moi » (ELS-70, ADR-0019) : tire au hasard un lieu qui a des
// radios en direct, puis une de ses radios. Un lieu d'abord, puis une
// radio : chaque lieu a la même chance, qu'il ait 3 radios ou 300.
// Reçoit db et, en option, { themeSlug, repositories, random, now } :
// themeSlug limite le tirage aux radios de ce thème (ELS-86) ; random est
// la fonction de hasard (Math.random par défaut, simulée dans les tests).
// Renvoie { place, stations, stationId } : le tableau du direct du lieu
// tiré (même forme et même règle du titre que getPlaceBoard, pour que
// « Radio suivante » reste dans ce lieu) et l'identifiant de la radio tirée.
// Lève une HttpError 404 si aucune radio n'est en direct (dans le thème),
// ou si le thème est inconnu.
export async function drawRandomStation(
  db,
  { themeSlug = null, repositories = DEFAULT_REPOSITORIES, random = Math.random, now = new Date() } = {},
) {
  checkTheme(themeSlug);
  const places = await repositories.findPlacesWithActiveStations(db, { themeSlug });
  const noStation = new HttpError(404, 'Aucune radio en direct pour l’instant');
  if (places.length === 0) throw noStation;

  const place = pickAtRandom(places, random);
  const board = await getPlaceBoard(db, place.id, { themeSlug, repositories, now });
  // Entre les deux lectures, la dernière radio du lieu a pu être masquée.
  if (board.stations.length === 0) throw noStation;
  return { ...board, stationId: pickAtRandom(board.stations, random).id };
}

// Prépare le tableau du direct d'un lieu. Reçoit db, l'identifiant du lieu
// (entier déjà validé) et, en option, { themeSlug, repositories, now } :
// themeSlug ne garde que les stations de ce thème (ELS-86) ; now est
// l'instant présent, fixé par les tests. Renvoie { place, stations }, où
// chaque station est { id, name, streamUrl, homepageUrl, givesTitles,
// title } : title vaut null quand le titre est indisponible ; givesTitles
// (true, false ou null, ELS-89) dit à l'interface quelles stations relire
// dès l'ouverture de l'écran (ELS-90, ADR-0023). Lève une HttpError 404 si le
// thème ou le lieu n'existe pas.
export async function getPlaceBoard(
  db,
  placeId,
  { themeSlug = null, repositories = DEFAULT_REPOSITORIES, now = new Date() } = {},
) {
  checkTheme(themeSlug);
  const place = await repositories.findPlaceById(db, placeId);
  if (!place) throw new HttpError(404, 'Lieu introuvable');

  const rows = await repositories.findActiveStationsByPlace(db, placeId, { themeSlug });
  // Jamais de faux titre : le titre brut et son heure de lecture ne
  // sortent pas du service, seul le résultat de freshTitle part au client.
  const stations = rows.map(({ id, name, streamUrl, homepageUrl, givesTitles, lastTitle, lastTitleReadAt }) => ({
    id,
    name,
    streamUrl,
    homepageUrl,
    givesTitles,
    title: freshTitle(lastTitle, lastTitleReadAt, now),
  }));
  return { place, stations };
}
