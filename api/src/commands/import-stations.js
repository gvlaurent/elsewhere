// Rôle : commande qui remplit le cache des stations (ELS-22), lancée à la
// main depuis api/ :
//
//   npm run stations:import
//   npm run stations:import -- --sans-test-des-titres   (import seul)
//   npm run stations:import -- --titres-seulement       (test des titres seul)
//
// Elle importe les stations des lieux de départ (config/starting-places.js :
// six lieux choisis et la capitale de chaque pays, environ 200 lieux,
// ELS-70) depuis Radio Browser, puis affiche un bilan chiffré, ce qu'elle a
// gardé et écarté, avec la raison, et combien de stations porte chaque
// thème (ELS-24). Ensuite, elle teste le flux de chaque station « à
// tester » pour savoir si elle donne ses titres (ELS-89, ADR-0022) : une
// vingtaine de minutes la première fois, pour environ 2 600 stations.
// Elle ne contient aucune règle : elle branche le vrai client de
// l'annuaire, le vrai lecteur ICY et le vrai pool de la base sur les
// services, puis met leurs rapports en forme. La tâche de chaque nuit
// (ELS-37) appellera les mêmes services.
import { createPool } from '../db/pool.js';
import { createRadioBrowserClient } from '../clients/radio-browser-client.js';
import { createIcyClient } from '../clients/icy-client.js';
import { importStations } from '../services/stations-import-service.js';
import {
  checkStationTitles,
  summarizeStationTitles,
  TITLES_CHECK_READ_LIMITS,
} from '../services/titles-check-service.js';
import { STARTING_PLACES } from '../config/starting-places.js';
import { DISCARD_REASONS } from '../services/station-selection.js';

// Met en forme le rapport du service pour le terminal.
// Reçoit le rapport { places, countries, themes } de importStations.
// Renvoie un texte de plusieurs lignes : d'abord le bilan (pays demandés,
// lieux avec au moins une station, stations gardées, ELS-70) et les lieux
// restés sans station, puis une ligne par lieu, une par pays, une par
// thème, et les totaux.
export function formatImportReport({ places, countries, themes }) {
  const withStations = places.filter((place) => place.kept > 0);
  const withoutStations = places.filter((place) => place.kept === 0);
  const kept = places.reduce((sum, place) => sum + place.kept, 0);
  const lines = [
    `Bilan : ${countries.length} pays demandés à Radio Browser, ` +
      `${withStations.length} lieux sur ${places.length} avec au moins une station, ${kept} stations gardées.`,
    // Un lieu sans station reste en base, mais GET /api/places ne le
    // renvoie pas : il n'apparaît nulle part dans l'interface.
    `Lieux sans station (${withoutStations.length}), absents de l'écran des lieux : ` +
      (withoutStations.map((place) => `${place.name} (${place.countryCode})`).join(', ') || 'aucun'),
    '',
    'Stations par lieu :',
  ];
  let totalDiscarded = 0;

  for (const place of places) {
    const discarded = Object.values(place.discarded).reduce((sum, n) => sum + n, 0);
    totalDiscarded += discarded;
    const reasons = Object.entries(DISCARD_REASONS).map(([key, label]) => `${label} : ${place.discarded[key]}`).join(', ');
    lines.push(
      `- ${place.name} (${place.countryCode}) : ${place.kept} gardées ` +
        `(${place.inserted} nouvelles, ${place.updated} mises à jour, ${place.unchanged} inchangées), ` +
        `${discarded} écartées (${reasons})`,
    );
  }

  lines.push('', 'Stations sans lieu, par pays :');
  for (const country of countries) {
    totalDiscarded += country.unknownPlace + country.invalid;
    lines.push(
      `- ${country.countryCode} : ${country.received} reçues de Radio Browser, ` +
        `${country.unknownPlace} lieu inconnu, ${country.invalid} invalides`,
    );
  }

  lines.push('', 'Stations par thème :');
  for (const theme of themes) {
    lines.push(`- ${theme.name} : ${theme.stations}`);
  }

  lines.push('', `Total : ${kept} stations gardées, ${totalDiscarded} écartées.`);
  return lines.join('\n');
}

// Options de la commande (ELS-89), utiles pour les essais :
// --sans-test-des-titres importe sans tester les flux (quelques secondes) ;
// --titres-seulement teste les flux sans redemander l'annuaire.
const SKIP_TITLES = '--sans-test-des-titres';
const TITLES_ONLY = '--titres-seulement';

// Lit les options passées après « npm run stations:import -- ».
// Reçoit la liste des arguments (process.argv sans ses deux premiers).
// Renvoie { runImport, runTitlesCheck } : les deux étapes à lancer.
// Lève une Error pour une option inconnue, ou les deux options ensemble.
export function parseImportOptions(args) {
  for (const arg of args) {
    if (arg !== SKIP_TITLES && arg !== TITLES_ONLY) throw new Error(`Option inconnue : ${arg}`);
  }
  const skipTitles = args.includes(SKIP_TITLES);
  const titlesOnly = args.includes(TITLES_ONLY);
  if (skipTitles && titlesOnly) {
    throw new Error(`${SKIP_TITLES} et ${TITLES_ONLY} ne vont pas ensemble`);
  }
  return { runImport: !titlesOnly, runTitlesCheck: !skipTitles };
}

// Fabrique la lecture d'un flux pour le test des titres, avec ses limites
// passées explicitement (5 s et 64 Ko, TITLES_CHECK_READ_LIMITS). Reçoit, en
// option, la fabrique du lecteur ICY (remplacée par les tests). Renvoie la
// fonction readStreamTitle(streamUrl) du lecteur.
export function createTitlesReader(createClient = createIcyClient) {
  return createClient({ ...TITLES_CHECK_READ_LIMITS }).readStreamTitle;
}

// Met en forme le bilan des titres pour le terminal. Reçoit { check,
// summary } : check est le rapport de checkStationTitles ({ tested,
// givesTitles }), ou null si le test a été sauté ; summary celui de
// summarizeStationTitles. Renvoie un texte de plusieurs lignes : les
// stations testées pendant cette exécution, le total en base, puis une
// ligne par lieu de départ (« donnent leurs titres » sur « stations »).
export function formatTitlesReport({ check, summary }) {
  const { total } = summary;
  const lines = [
    check === null
      ? `Test des titres sauté (${SKIP_TITLES}).`
      : `Test des titres : ${check.tested} stations testées pendant cette exécution, ` +
        `dont ${check.givesTitles} donnent leurs titres.`,
    `En tout : ${total.givesTitles} stations sur ${total.stations} donnent leurs titres ` +
      `(${total.untested} pas encore testées).`,
    'Six lieux de départ :',
  ];
  for (const place of summary.startingPlaces) {
    const untested = place.untested > 0 ? ` (${place.untested} pas encore testées)` : '';
    lines.push(`- ${place.name} (${place.countryCode}) : ${place.givesTitles} sur ${place.stations}${untested}`);
  }
  return lines.join('\n');
}

// Lancé directement (npm run stations:import) plutôt qu'importé par un
// test : on importe pour de bon, on teste les titres, puis on ferme la
// connexion à la base.
if (import.meta.main) {
  let options;
  try {
    options = parseImportOptions(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  const pool = createPool();
  try {
    if (options.runImport) {
      const report = await importStations(pool, {
        client: createRadioBrowserClient(),
        places: STARTING_PLACES,
      });
      console.log(formatImportReport(report));
    }
    // Après l'import, hors de sa transaction : chaque test est enregistré
    // aussitôt. Une commande arrêtée à la main (Ctrl+C) garde les stations
    // déjà testées, et la suivante reprend avec celles qui restent. Si la
    // base coupe, le test s'arrête à la première écriture ratée : plus
    // aucun flux n'est lu, et la commande sort en quelques secondes (le
    // temps que finissent les lectures déjà parties, 5 s au plus).
    let check = null;
    if (options.runTitlesCheck) {
      console.log('\nTest des titres en cours (une vingtaine de minutes la première fois)…');
      check = await checkStationTitles(pool, { readStreamTitle: createTitlesReader() });
    }
    console.log(`\n${formatTitlesReport({ check, summary: await summarizeStationTitles(pool) })}`);
  } catch (error) {
    // Seul le message est affiché : ni pile d'appels, ni adresse de la base.
    // L'import est tout ou rien ; le test des titres garde ce qu'il a déjà
    // enregistré.
    console.error('Commande échouée :', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
