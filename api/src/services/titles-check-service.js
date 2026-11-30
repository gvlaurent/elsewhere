// Rôle : service du test des titres, lancé après l'import des stations
// (ELS-89, ADR-0022). ELS-5 a montré qu'une station envoie son titre dès la
// connexion, ou jamais : on lit donc une fois le flux de chaque station « à
// tester », et on range dans la base si elle donne ses titres (oui ou non).
// Le ticket suivant (ELS-90) s'en servira pour ne relire que les stations
// « oui » et montrer leurs titres dès l'ouverture d'un lieu.
//
// Il réutilise les briques du titre en cours (ADR-0010), sans les changer :
// - le lecteur ICY (clients/icy-client.js) : 5 secondes et 64 Ko par flux
//   au plus, jamais d'erreur (null = pas de titre) ;
// - la classification stricte (title-classifier.js) : « jamais de faux
//   titre » ; un flux qui n'envoie que des textes refusés compte comme
//   « non », comme un flux injoignable ;
// - le limiteur avec file d'attente (limit-concurrency.js) : 10 lectures en
//   même temps au plus, les autres attendent leur tour.
// Il ne connaît pas HTTP : la commande npm run stations:import l'appelle
// aujourd'hui, la tâche de chaque nuit (ELS-37) l'appellera demain.
import {
  countTitlesByPlace,
  findStationsToCheckTitles,
  saveStationTitle,
  saveTitlesCheck,
} from '../repositories/stations-repository.js';
import { classifyTitle } from './title-classifier.js';
import { limitConcurrency } from './limit-concurrency.js';
import { MAX_CONCURRENT_READS } from './now-playing-service.js';
import { CURATED_PLACES } from '../config/starting-places.js';

// Délai avant de retester une station, en jours, pour « oui » comme pour
// « non » (choix du 30/11/2026, ADR-0022). Un mois suit les changements
// d'une radio (nouveau serveur de flux, métadonnées coupées) sans relire
// chaque nuit 2 600 flux qui, le plus souvent, n'ont pas bougé.
export const TITLES_RECHECK_AFTER_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

const defaultRepositories = { findStationsToCheckTitles, saveTitlesCheck, saveStationTitle };

// Teste le flux de chaque station à tester (jamais testée, ou testée il y a
// plus de 30 jours) et enregistre le résultat. Reçoit db (le pool : chaque
// écriture est indépendante, un test interrompu garde ce qui est fait) et :
// - readStreamTitle (obligatoire) : la lecture du texte d'un flux (le
//   client ICY, ou une simulation dans les tests) ;
// et, en option, ce que les tests remplacent : repositories, clock (l'heure
// présente), maxConcurrentReads (10 par défaut, comme ELS-71).
// Renvoie (promesse) { tested, givesTitles } : le nombre de stations testées
// pendant cette exécution, et combien d'entre elles donnent leurs titres.
export async function checkStationTitles(db, {
  readStreamTitle,
  repositories = defaultRepositories,
  clock = () => new Date(),
  maxConcurrentReads = MAX_CONCURRENT_READS,
} = {}) {
  if (typeof readStreamTitle !== 'function') {
    throw new TypeError('checkStationTitles : readStreamTitle est obligatoire');
  }
  const checkedBefore = new Date(clock().getTime() - TITLES_RECHECK_AFTER_DAYS * DAY_MS);
  const stations = await repositories.findStationsToCheckTitles(db, checkedBefore);
  const run = limitConcurrency(maxConcurrentReads);

  // Teste une station : lit son flux, classe le texte, enregistre « oui »
  // ou « non ». Renvoie true si elle donne ses titres.
  async function checkOne(station) {
    let rawText;
    try {
      // Asynchrone : jusqu'à 5 s d'attente du serveur de flux.
      rawText = await readStreamTitle(station.streamUrl);
    } catch {
      // Le client ICY promet de ne jamais rejeter ; si un lecteur le fait
      // quand même, la station compte comme « non » et le test continue.
      rawText = null;
    }
    const checkedAt = clock();
    const title = classifyTitle(rawText, station.name);
    const givesTitles = title !== null;
    await repositories.saveTitlesCheck(db, station.id, givesTitles, checkedAt);
    // Un titre accepté est un vrai relevé : il devient le dernier titre de
    // la station, comme pendant l'écoute (now-playing-service.js). Un
    // « non » n'efface rien : un ancien titre s'éteint seul après 5 minutes.
    if (givesTitles) await repositories.saveStationTitle(db, station.id, title, checkedAt);
    return givesTitles;
  }

  // Asynchrone : toutes les stations sont mises en file d'un coup, et le
  // limiteur n'en laisse partir que dix à la fois.
  const results = await Promise.all(stations.map((station) => run(() => checkOne(station))));
  return { tested: results.length, givesTitles: results.filter(Boolean).length };
}

// Fait le bilan des titres pour le rapport d'import, que le test ait été
// lancé ou non. Reçoit db et, en option, { startingPlaces } (les six lieux
// de départ de config/starting-places.js par défaut). Renvoie (promesse)
// { total: { stations, givesTitles, untested }, startingPlaces: [{ name,
// countryCode, stations, givesTitles, untested }] }, les lieux dans l'ordre
// de la configuration (zéros pour un lieu pas encore importé).
export async function summarizeStationTitles(db, { startingPlaces = CURATED_PLACES } = {}) {
  const counts = await countTitlesByPlace(db);
  const total = { stations: 0, givesTitles: 0, untested: 0 };
  for (const place of counts) {
    total.stations += place.stations;
    total.givesTitles += place.givesTitles;
    total.untested += place.untested;
  }
  const byKey = new Map(counts.map((place) => [`${place.countryCode}|${place.name}`, place]));
  return {
    total,
    startingPlaces: startingPlaces.map(({ name, countryCode }) => (
      byKey.get(`${countryCode}|${name}`)
        ?? { name, countryCode, stations: 0, givesTitles: 0, untested: 0 }
    )),
  };
}
