// Rôle : service des thèmes (F2, ELS-24). Il porte les règles de l'entrée
// par thème, sans connaître HTTP :
// - la liste est fermée, dans l'ordre de config/themes.js ; un thème hors
//   de cette liste n'existe pas (404) ;
// - on ne montre et ne compte que les stations actives (une station masquée
//   par un admin n'est plus proposée) ;
// - jamais de faux titre : le titre passe par freshTitle (moins de 5 min) ;
// - un thème vide propose un thème voisin qui a des stations, jamais une
//   station au hasard (theme-rules.js).
// Le contrôleur l'appelle ; il appelle le repository des thèmes.
import { THEMES, findThemeBySlugInList } from '../config/themes.js';
import { HttpError } from '../errors/http-error.js';
import {
  countActiveStationsByTheme,
  findActiveStationsByTheme,
} from '../repositories/themes-repository.js';
import { findNeighborWithStations } from './theme-rules.js';
import { freshTitle } from './fresh-title.js';
import { NO_MEMO_CACHE } from './memo-cache.js';

// Liste les thèmes avec leur nombre de stations actives.
// Reçoit db et, en option, { memo } : la mémoire courte de l'application
// (ELS-119, ADR-0029), qui garde la liste sous la clé « themes » ; sans
// elle (NO_MEMO_CACHE), chaque appel relit la base. Renvoie [{ slug, name,
// stationCount }], les 11 thèmes dans l'ordre de la liste fermée, y compris
// les thèmes vides (0). Les stations d'un thème (getThemeWithStations) ne
// passent jamais par la mémoire : titres frais.
export async function listThemes(db, { memo = NO_MEMO_CACHE } = {}) {
  return memo.remember('themes', async () => {
    const counts = await countActiveStationsByTheme(db);
    return THEMES.map((theme) => toThemeSummary(theme, counts));
  });
}

// Donne un thème et ses stations, et un voisin si le thème est vide.
// Reçoit db, le slug et, en option, { now } : l'instant présent, pour la
// règle des 5 minutes (les tests peuvent le fixer).
// Renvoie { theme, stations, neighbor } :
// - theme : { slug, name, stationCount } ;
// - stations : [{ id, name, streamUrl, homepageUrl, placeName, countryCode,
//   countryName, timezone, givesTitles, title }], title valant null quand
//   il est « indisponible » ; givesTitles (true, false ou null, ELS-89) dit
//   à l'interface quelles stations relire à l'ouverture (ELS-90) ;
//   countryCode sert au drapeau de la station (ELS-78) ;
//   le fuseau du lieu sert au lecteur, qui affiche l'heure locale (ELS-25) ;
// - neighbor : { slug, name, stationCount } si le thème n'a aucune station
//   et qu'un thème de sa chaîne de voisins en a, sinon null.
// Lève une HttpError 404 si le slug n'est pas dans la liste fermée.
export async function getThemeWithStations(db, slug, { now = new Date() } = {}) {
  const theme = findThemeBySlugInList(slug);
  if (!theme) throw new HttpError(404, 'Thème introuvable');

  const rows = await findActiveStationsByTheme(db, slug);
  const stations = rows.map(({ lastTitle, lastTitleReadAt, ...station }) => ({
    ...station,
    title: freshTitle(lastTitle, lastTitleReadAt, now),
  }));

  // Le compte des stations de chaque thème ne sert qu'à choisir le voisin :
  // il n'est demandé à la base que si le thème est vide.
  let neighbor = null;
  if (stations.length === 0) {
    const counts = await countActiveStationsByTheme(db);
    const found = findNeighborWithStations(slug, counts);
    if (found) neighbor = toThemeSummary(found, counts);
  }

  return {
    // Le compte suit la liste renvoyée, pour que l'écran ne puisse jamais
    // annoncer un autre nombre que celui des stations affichées.
    theme: { slug: theme.slug, name: theme.name, stationCount: stations.length },
    stations,
    neighbor,
  };
}

// Réduit un thème de la liste à ce que l'API renvoie.
// Reçoit le thème ({ slug, name, … }) et les comptes par slug ; renvoie
// { slug, name, stationCount }.
function toThemeSummary({ slug, name }, counts) {
  return { slug, name, stationCount: counts[slug] ?? 0 };
}
