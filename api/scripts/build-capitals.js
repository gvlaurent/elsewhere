// Rôle : fabrique la liste des capitales des pays (ELS-70, ADR-0019), que
// l'importation des stations ajoute aux lieux de départ
// (src/config/starting-places.js). Elle écrit un fichier de données
// versionné, src/config/capitals.js : l'API ne lit que ce fichier, et
// l'importation ne télécharge jamais rien.
//
// Ce script n'est PAS lancé par l'API ni par les tests : on ne le relance
// que pour changer de version des sources. Comme web/scripts/build-pixel-art.js,
// il ne va jamais sur le réseau : les deux fichiers sources sont téléchargés
// à part, puis donnés en argument.
//
// Sources, toutes deux dans le domaine public :
// 1. Natural Earth, « populated places » 1:10m, version 5.1.2
//    (https://www.naturalearthdata.com/), pour la liste des capitales, leur
//    nom (anglais, local, français) et leur position :
//    https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_populated_places.geojson
// 2. zone.tab de la base des fuseaux horaires de l'IANA (tzdata), pour le
//    fuseau : le champ TIMEZONE de Natural Earth est faux pour plusieurs
//    villes (Lagos y est en « Europe/Athens », Colombo en
//    « America/Sao_Paulo ») et vide pour d'autres (Moscou, Damas).
//    Fichier livré avec tzdata (/usr/share/zoneinfo/zone.tab), ou
//    https://data.iana.org/time-zones/ dans l'archive tzdata.
//
// Lancement, depuis api/ :
//   node scripts/build-capitals.js chemin/ne_10m_populated_places.geojson chemin/zone.tab
//
// Aucune dépendance : seulement Node.js (Intl donne les noms des pays en
// français).
import { readFile, writeFile } from 'node:fs/promises';
import process from 'node:process';
import { normalizeText } from '../src/lib/normalize-text.js';

const OUTPUT_FILE = new URL('../src/config/capitals.js', import.meta.url);

// Noms des pays, en français et en anglais, tirés des données de
// l'internationalisation de Node (CLDR) : aucun nom n'est écrit à la main.
const FRENCH_REGIONS = new Intl.DisplayNames('fr', { type: 'region' });
const ENGLISH_REGIONS = new Intl.DisplayNames('en', { type: 'region' });

// Un alias plus court que ceci est écarté : trois lettres se retrouvent
// dans trop de noms de stations (la comparaison se fait par « contient »).
const MIN_ALIAS_LETTERS = 4;

// Mots très fréquents dans les noms de stations : un alias égal à l'un
// d'eux rattacherait n'importe quelle station du pays. Écrits normalisés
// (sans accent, en minuscules), comme les alias comparés.
const COMMON_STATION_WORDS = new Set(['radio', 'city', 'music', 'love', 'hits', 'gold', 'star', 'live', 'online']);

// Corrections écrites à la main, appliquées APRÈS la règle générale,
// chacune avec sa raison (ELS-70, relecture de la PR #53 ; ADR-0019). Une
// clé par code pays ; name et timezone sont facultatifs. On n'y ajoute
// jamais une capitale : seulement une valeur que la règle générale donne
// fausse, et qu'une source citée permet de corriger.
// Vérification faite pour tous les pays à plusieurs fuseaux : seul le
// Kazakhstan sortait faux (liste dans la PR #53).
export const CORRECTIONS = Object.freeze({
  KZ: Object.freeze({
    name: 'Astana',
    timezone: 'Asia/Almaty',
    reason:
      'zone.tab range la capitale dans Asia/Almaty (« most of Kazakhstan ») ; la zone la plus proche, ' +
      'Asia/Qostanay, ne couvre que la région de Qostanay. La ville a repris le nom d\'Astana en 2022 ' +
      '(Natural Earth 5.1.2 dit encore « Noursoultan »).',
  }),
});

// Lit zone.tab (base tz de l'IANA). Reçoit le texte du fichier. Renvoie une
// liste [{ countryCode, latitude, longitude, timezone }], une par ligne
// utile : chaque ligne donne un pays, la position de la ville qui nomme le
// fuseau (au format ISO 6709 : ±DDMM±DDDMM ou ±DDMMSS±DDDMMSS) et le fuseau.
export function parseZoneTab(text) {
  return text
    .split('\n')
    .filter((line) => line.trim() && !line.startsWith('#'))
    .map((line) => {
      const [countryCode, coordinates, timezone] = line.split('\t');
      // Deux blocs signés : la latitude (2 chiffres de degrés), puis la
      // longitude (3 chiffres de degrés), chacun suivi des minutes et,
      // parfois, des secondes.
      const [, latitude, longitude] = coordinates.match(/^([+-]\d+)([+-]\d+)$/);
      return {
        countryCode,
        latitude: iso6709ToDegrees(latitude, 2),
        longitude: iso6709ToDegrees(longitude, 3),
        timezone,
      };
    });
}

// Convertit un bloc ISO 6709 (« +0627 », « -0740023 ») en degrés décimaux.
// Reçoit le texte et le nombre de chiffres des degrés (2 ou 3). Renvoie un
// nombre.
function iso6709ToDegrees(text, degreeDigits) {
  const sign = text.startsWith('-') ? -1 : 1;
  const digits = text.slice(1);
  const degrees = Number(digits.slice(0, degreeDigits));
  const minutes = Number(digits.slice(degreeDigits, degreeDigits + 2));
  const seconds = Number(digits.slice(degreeDigits + 2) || 0);
  return sign * (degrees + minutes / 60 + seconds / 3600);
}

// Choisit le fuseau d'une ville : parmi les fuseaux de son pays dans
// zone.tab, celui dont la ville de référence est la plus proche. Un pays
// à un seul fuseau n'a pas de choix ; les États-Unis, le Mexique ou la
// Russie en ont plusieurs. Reçoit les lignes de zone.tab (parseZoneTab),
// le code pays et la position { latitude, longitude }. Renvoie le nom IANA
// du fuseau, ou null si le pays n'en a aucun.
export function nearestTimezone(zones, countryCode, { latitude, longitude }) {
  let best = null;
  for (const zone of zones) {
    if (zone.countryCode !== countryCode) continue;
    // Distance approchée sur une carte « à plat », corrigée de la latitude
    // (un degré de longitude rétrécit vers les pôles) : assez juste pour
    // comparer des villes d'un même pays.
    const dx = (zone.longitude - longitude) * Math.cos((latitude * Math.PI) / 180);
    const dy = zone.latitude - latitude;
    const distance = dx * dx + dy * dy;
    if (!best || distance < best.distance) best = { timezone: zone.timezone, distance };
  }
  return best?.timezone ?? null;
}

// Met un nom de la source au propre : espaces autour retirés, plusieurs
// espaces de suite ramenés à une (« Washington,  D.C. »). Reçoit un texte,
// null ou undefined ; renvoie un texte, vide si rien.
function cleanName(name) {
  return (name ?? '').replace(/\s+/g, ' ').trim();
}

// Calcule les alias d'une capitale : les textes cherchés dans la région
// (« state ») puis le nom d'une station de Radio Browser, règle « la région
// d'abord, sinon le nom » (ADR-0005), inchangée.
// Reçoit les champs de Natural Earth (NAME, NAMEPAR : le nom local quand il
// diffère, NAME_EN, NAME_FR) et { countryCode, otherRegions } : otherRegions
// est l'ensemble des noms normalisés des autres régions du pays.
// Renvoie la liste des alias, dans l'ordre local, anglais, français, sans
// doublon (accents et majuscules ignorés), après avoir écarté :
// 1. toujours, un alias de moins de 4 lettres, ou un mot courant des noms
//    de stations ;
// 2. un alias ambigu, sauf s'il ne reste rien d'autre : le nom du pays, en
//    français ou en anglais (« Panama » rattacherait tout le pays), ou celui
//    d'une autre région du pays (« Washington » désigne aussi l'État de
//    Washington, et « Mexico » l'État de México). Pour une cité-État
//    (Singapour), la ville est le pays : son nom reste.
export function capitalAliases(properties, { countryCode, otherRegions }) {
  const countryNames = new Set([FRENCH_REGIONS.of(countryCode), ENGLISH_REGIONS.of(countryCode)].map(normalizeText));
  const seen = new Set();
  const candidates = [];

  for (const field of ['NAME', 'NAMEPAR', 'NAME_EN', 'NAME_FR']) {
    const alias = cleanName(properties[field]);
    const key = normalizeText(alias);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    // \p{L} : une lettre de n'importe quel alphabet ; espaces et signes
    // ne comptent pas.
    const letters = key.match(/\p{L}/gu)?.length ?? 0;
    if (letters < MIN_ALIAS_LETTERS || COMMON_STATION_WORDS.has(key)) continue;
    candidates.push({ alias, isAmbiguous: countryNames.has(key) || otherRegions.has(key) });
  }

  const specific = candidates.filter((candidate) => !candidate.isAmbiguous);
  return (specific.length > 0 ? specific : candidates).map((candidate) => candidate.alias);
}

// Tire la liste des capitales des deux sources.
// Reçoit { features, zones } : les lieux du GeoJSON de Natural Earth
// (features, chacun avec ses champs dans properties) et les lignes de
// zone.tab (parseZoneTab).
// Renvoie {
//   capitals : un lieu par pays, trié par code pays : { name, countryCode,
//     countryName, timezone, latitude, longitude, stateAliases } ;
//   excluded : ce qui est écarté, [{ name, reason }] : une capitale sans
//     code ISO (« Pristina »), puis chaque code pays de zone.tab qui n'a
//     pas de capitale retenue (« Nauru (NR) »), avec la raison ;
//   choices : les pays où la source donne plusieurs capitales,
//     [{ countryCode, chosen, setAside }] ;
//   corrected : les corrections écrites appliquées, [{ countryCode, reason }] }.
// La liste des pays de référence est celle des codes de zone.tab (tous les
// codes ISO 3166 qui ont un fuseau, territoires compris) : un pays absent
// de Natural Earth, comme Nauru, est ainsi compté au lieu d'être oublié.
// Règle de capitale (celle de la source) : FEATURECLA « Admin-0 capital »
// (et non « Admin-0 capital alt ») et CAPALT = 0 (pas une capitale
// secondaire). S'il en reste plusieurs dans un pays : d'abord celle que la
// source marque ADM0CAP = 1 (capitale du pays), puis la plus peuplée
// (POP_MAX), puis la première par nom, pour un résultat toujours identique.
// ADM0CAP n'est pas exigé : la source l'oublie pour Juba (Soudan du Sud),
// seule capitale de son pays.
// En option, corrections (CORRECTIONS par défaut ; un test passe {} pour
// voir la règle générale seule).
export function buildCapitals({ features, zones, corrections = CORRECTIONS }) {
  const places = features.map((feature) => feature.properties);

  // Les régions de chaque pays (ADM1NAME), normalisées, pour la règle des
  // alias. Tirées de tous les lieux du fichier, pas seulement des capitales.
  const regionsByCountry = new Map();
  for (const place of places) {
    if (!place.ADM1NAME) continue;
    if (!regionsByCountry.has(place.ISO_A2)) regionsByCountry.set(place.ISO_A2, new Set());
    regionsByCountry.get(place.ISO_A2).add(normalizeText(place.ADM1NAME));
  }

  const excluded = [];
  const byCountry = new Map();
  for (const place of places) {
    if (place.FEATURECLA !== 'Admin-0 capital' || place.CAPALT !== 0) continue;
    // Intl renvoie le code lui-même pour un code qu'il ne connaît pas.
    const isKnownCountry = /^[A-Z]{2}$/.test(place.ISO_A2) && FRENCH_REGIONS.of(place.ISO_A2) !== place.ISO_A2;
    if (!isKnownCountry) {
      excluded.push({ name: cleanName(place.NAME), reason: 'sans code pays ISO' });
      continue;
    }
    if (!byCountry.has(place.ISO_A2)) byCountry.set(place.ISO_A2, []);
    byCountry.get(place.ISO_A2).push(place);
  }

  const choices = [];
  const corrected = [];
  const capitals = [];
  for (const countryCode of [...byCountry.keys()].sort()) {
    // [...] : copie, pour trier sans toucher à la liste d'origine.
    const [chosen, ...setAside] = [...byCountry.get(countryCode)].sort(
      (a, b) => b.ADM0CAP - a.ADM0CAP || b.POP_MAX - a.POP_MAX || cleanName(a.NAME).localeCompare(cleanName(b.NAME)),
    );
    if (setAside.length > 0) {
      choices.push({ countryCode, chosen: cleanName(chosen.NAME), setAside: setAside.map((place) => cleanName(place.NAME)) });
    }

    // Arrondi à deux décimales, comme les six lieux de départ (ADR-0017).
    const position = { latitude: round2(chosen.LATITUDE), longitude: round2(chosen.LONGITUDE) };
    const timezone = nearestTimezone(zones, countryCode, position);
    if (!timezone) {
      excluded.push({ name: cleanName(chosen.NAME), reason: 'sans fuseau dans zone.tab' });
      continue;
    }

    const regions = new Set(regionsByCountry.get(countryCode));
    // La région de la capitale elle-même n'est pas « une autre région ».
    regions.delete(normalizeText(chosen.ADM1NAME ?? ''));

    const capital = {
      name: cleanName(chosen.NAME_FR) || cleanName(chosen.NAME),
      countryCode,
      countryName: FRENCH_REGIONS.of(countryCode),
      timezone,
      ...position,
      stateAliases: capitalAliases(chosen, { countryCode, otherRegions: regions }),
    };
    // La correction écrite passe après la règle générale ; les alias, eux,
    // restent ceux de la source (d'anciens noms y figurent encore).
    const correction = corrections[countryCode];
    if (correction) {
      if (correction.name) capital.name = correction.name;
      if (correction.timezone) capital.timezone = correction.timezone;
      corrected.push({ countryCode, reason: correction.reason });
    }
    capitals.push(capital);
  }

  excluded.push(...countriesWithoutCapital(places, zones, new Set(capitals.map((capital) => capital.countryCode))));
  return { capitals, excluded, choices, corrected };
}

// Nomme chaque pays de référence (code de zone.tab) qui n'a pas de capitale
// retenue, avec la raison tirée de la source. Reçoit les lieux de Natural
// Earth, les lignes de zone.tab et l'ensemble des codes retenus. Renvoie
// [{ name: « Nauru (NR) », reason }], triés par code pays. Raisons :
// - seulement une capitale secondaire dans la source (Sahara occidental) ;
// - seulement une capitale de région dans la source : la source les range
//   sous un autre pays (Palestine, Bermudes, Hong Kong…) ;
// - aucune capitale de pays dans la source (des villes, aucune capitale) ;
// - absent de la source (Nauru, Anguilla…).
function countriesWithoutCapital(places, zones, retained) {
  const codes = [...new Set(zones.map((zone) => zone.countryCode))].filter((code) => !retained.has(code)).sort();
  return codes.map((code) => {
    const own = places.filter((place) => place.ISO_A2 === code);
    // Les noms des lieux d'une classe donnée, sans doublon, dans l'ordre du fichier.
    const namesOf = (featureClass) => [
      ...new Set(own.filter((place) => place.FEATURECLA === featureClass).map((place) => cleanName(place.NAME))),
    ].join(', ');
    let reason = 'absent de la source';
    if (namesOf('Admin-0 capital alt')) reason = `seulement une capitale secondaire dans la source : ${namesOf('Admin-0 capital alt')}`;
    else if (namesOf('Admin-0 region capital')) reason = `seulement une capitale de région dans la source : ${namesOf('Admin-0 region capital')}`;
    else if (own.length > 0) reason = 'aucune capitale de pays dans la source';
    return { name: `${FRENCH_REGIONS.of(code)} (${code})`, reason };
  });
}

// Arrondit à deux décimales. Reçoit un nombre ; renvoie un nombre.
function round2(value) {
  return Math.round(value * 100) / 100;
}

// Écrit le texte du module src/config/capitals.js. Reçoit la liste des
// capitales (buildCapitals) ; renvoie le texte JavaScript, avec son en-tête.
export function renderCapitalsModule(capitals) {
  const header = [
    '// Rôle : la capitale de chaque pays (ELS-70, ADR-0019), un lieu par pays,',
    '// que la liste des lieux de départ (starting-places.js) ajoute aux six',
    '// lieux choisis par Gabriel. L\'importation des stations les lit tous.',
    '//',
    '// FICHIER PRODUIT : ne pas le modifier à la main. Il est écrit par',
    '// scripts/build-capitals.js à partir de Natural Earth (populated places',
    '// 1:10m, v5.1.2, domaine public) pour la liste, les noms et la position,',
    '// et de zone.tab (base tz de l\'IANA, domaine public) pour le fuseau. Le',
    '// nom du pays vient d\'Intl.DisplayNames (fr). Règles : voir le script.',
    '//',
    '// Object.freeze : la liste ne peut pas être modifiée par erreur ailleurs.',
  ].join('\n');
  // JSON est aussi du JavaScript valide : une capitale par ligne reste
  // lisible dans une relecture de pull request.
  const lines = capitals.map((capital) => `  ${JSON.stringify(capital)},`);
  return `${header}\nexport const CAPITALS = Object.freeze([\n${lines.join('\n')}\n]);\n`;
}

// Lancé directement (node scripts/build-capitals.js …) plutôt qu'importé
// par un test : on lit les deux sources, on écrit le module et on affiche
// un rapport chiffré.
if (import.meta.main) {
  const [geojsonPath, zoneTabPath] = process.argv.slice(2);
  if (!geojsonPath || !zoneTabPath) {
    console.error('Usage : node scripts/build-capitals.js ne_10m_populated_places.geojson zone.tab');
    process.exit(1);
  }
  const geojson = JSON.parse(await readFile(geojsonPath, 'utf8'));
  const zones = parseZoneTab(await readFile(zoneTabPath, 'utf8'));
  const { capitals, excluded, choices, corrected } = buildCapitals({ features: geojson.features, zones });

  await writeFile(OUTPUT_FILE, renderCapitalsModule(capitals));
  console.log(`${capitals.length} capitales écrites dans src/config/capitals.js.`);
  console.log(`${excluded.length} écartés (sans capitale retenue) :`);
  for (const entry of excluded) console.log(`- ${entry.name} : ${entry.reason}`);
  for (const { countryCode, reason } of corrected) console.log(`Correction écrite, ${countryCode} : ${reason}`);
  for (const choice of choices) {
    console.log(`- ${choice.countryCode} : ${choice.chosen} gardée, ${choice.setAside.join(', ')} écartée(s) (plusieurs capitales dans la source).`);
  }
  const withoutAlias = capitals.filter((capital) => capital.stateAliases.length === 0);
  console.log(`${withoutAlias.length} capitale(s) sans alias : ${withoutAlias.map((capital) => capital.name).join(', ') || 'aucune'}.`);
}
