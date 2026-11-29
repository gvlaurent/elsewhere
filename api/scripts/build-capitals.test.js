// Rôle : vérifie le script qui tire la liste des capitales de Natural Earth
// (build-capitals.js, ELS-70, ADR-0019), sur un petit extrait des fichiers
// sources rangé dans fixtures/ : aucun téléchargement pendant les tests.
// Couvre la règle de capitale, les pays à plusieurs capitales, les
// territoires sans code ISO, les noms en français, le fuseau et les alias.
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORRECTIONS, buildCapitals, capitalAliases, nearestTimezone, parseZoneTab, renderCapitalsModule } from './build-capitals.js';

// Lit les deux extraits : 16 lieux de Natural Earth et 13 lignes de zone.tab.
async function loadFixtures() {
  const geojson = JSON.parse(await readFile(new URL('./fixtures/natural-earth-extract.geojson', import.meta.url), 'utf8'));
  const zoneTab = await readFile(new URL('./fixtures/zone-extract.tab', import.meta.url), 'utf8');
  return { features: geojson.features, zones: parseZoneTab(zoneTab) };
}

// Le lieu d'un pays dans le résultat, ou undefined.
function capitalOf(result, countryCode) {
  return result.capitals.find((capital) => capital.countryCode === countryCode);
}

test('une seule capitale par pays, triée par code pays', async () => {
  const result = buildCapitals(await loadFixtures());

  assert.deepEqual(
    result.capitals.map((capital) => capital.countryCode),
    ['BO', 'CI', 'MX', 'NG', 'PT', 'SG', 'US'],
  );
});

test('la capitale est le lieu « Admin-0 capital » marqué ADM0CAP, hors capitale secondaire (CAPALT)', async () => {
  const result = buildCapitals(await loadFixtures());

  // Lagos est une « Admin-0 capital alt » : c'est Abuja.
  assert.equal(capitalOf(result, 'NG').name, 'Abuja');
  // Yamoussoukro porte CAPALT = 1 dans la source : c'est Abidjan.
  assert.equal(capitalOf(result, 'CI').name, 'Abidjan');
  // Hamilton (Bermudes) est une capitale de région, pas de pays.
  assert.equal(capitalOf(result, 'BM'), undefined);
});

test('plusieurs capitales dans la source : celle marquée ADM0CAP, puis la plus peuplée, et le cas est noté', async () => {
  const result = buildCapitals(await loadFixtures());

  assert.equal(capitalOf(result, 'BO').name, 'La Paz');
  assert.deepEqual(result.choices, [{ countryCode: 'BO', chosen: 'La Paz', setAside: ['Sucre'] }]);
});

test('une capitale que la source ne marque pas ADM0CAP reste la capitale si elle est seule (Juba)', () => {
  const juba = { FEATURECLA: 'Admin-0 capital', NAME: 'Juba', NAME_FR: 'Djouba', ADM0CAP: 0, CAPALT: 0, ISO_A2: 'SS', LATITUDE: 4.83, LONGITUDE: 31.58, POP_MAX: 1 };
  const result = buildCapitals({ features: [{ properties: juba }], zones: parseZoneTab('SS\t+0451+03137\tAfrica/Juba\n') });

  assert.equal(result.capitals[0].name, 'Djouba');
});

test('un territoire qui n\'a qu\'une capitale secondaire dans la source est écarté, et compté', () => {
  const birLehlou = { FEATURECLA: 'Admin-0 capital alt', NAME: 'Bir Lehlou', ADM0CAP: 0, CAPALT: 1, ISO_A2: 'EH', LATITUDE: 26.12, LONGITUDE: -9.57, POP_MAX: 1 };
  const result = buildCapitals({ features: [{ properties: birLehlou }], zones: parseZoneTab('EH\t+2709-01312\tAfrica/El_Aaiun\n') });

  assert.deepEqual(result.capitals, []);
  assert.deepEqual(result.excluded, [
    { name: 'Sahara occidental (EH)', reason: 'seulement une capitale secondaire dans la source : Bir Lehlou' },
  ]);
});

test('écartés et comptés : sans code ISO, seulement une capitale de région, absent de la source (ELS-70)', async () => {
  const result = buildCapitals(await loadFixtures());

  // Chaque code pays de zone.tab sans capitale retenue est nommé, avec sa
  // raison : la liste des pays se lit dans zone.tab, pas dans la source des
  // villes, pour qu'un pays absent de Natural Earth (Nauru) soit compté.
  assert.deepEqual(result.excluded, [
    { name: 'Pristina', reason: 'sans code pays ISO' },
    { name: 'Bermudes (BM)', reason: 'seulement une capitale de région dans la source : Hamilton' },
    { name: 'Nauru (NR)', reason: 'absent de la source' },
  ]);
});

test('un pays dont la source n\'a que des capitales de région est écarté, et compté (Palestine)', () => {
  const place = (NAME, FEATURECLA) => ({ FEATURECLA, NAME, ADM0CAP: 0, CAPALT: 0, ISO_A2: 'PS', LATITUDE: 31.9, LONGITUDE: 35.2, POP_MAX: 1 });
  const result = buildCapitals({
    features: [{ properties: place('Ramallah', 'Admin-0 region capital') }, { properties: place('Nablus', 'Populated place') }],
    zones: parseZoneTab('PS\t+3130+03428\tAsia/Gaza\nPS\t+313200+0350542\tAsia/Hebron\n'),
  });

  assert.deepEqual(result.excluded, [
    { name: 'Territoires palestiniens (PS)', reason: 'seulement une capitale de région dans la source : Ramallah' },
  ]);
});

test('un pays qui n\'a que des villes ordinaires dans la source est écarté, et compté', () => {
  const town = { FEATURECLA: 'Admin-1 capital', NAME: 'Avarua', ADM0CAP: 0, CAPALT: 0, ISO_A2: 'CK', LATITUDE: -21.2, LONGITUDE: -159.77, POP_MAX: 1 };
  const result = buildCapitals({ features: [{ properties: town }], zones: parseZoneTab('CK\t-2114-15946\tPacific/Rarotonga\n') });

  assert.deepEqual(result.excluded, [{ name: 'Îles Cook (CK)', reason: 'aucune capitale de pays dans la source' }]);
});

// --- Corrections écrites (ELS-70, relecture) ---

const NUR_SULTAN = {
  FEATURECLA: 'Admin-0 capital', NAME: 'Nur-Sultan', NAMEPAR: 'Astana', NAME_EN: 'Nur-Sultan', NAME_FR: 'Noursoultan',
  ADM0CAP: 1, CAPALT: 0, ISO_A2: 'KZ', ADM1NAME: 'Astana', LATITUDE: 51.18, LONGITUDE: 71.43, POP_MAX: 1,
};
const KAZAKH_ZONES = parseZoneTab('KZ\t+4315+07657\tAsia/Almaty\tmost of Kazakhstan\nKZ\t+5313+06337\tAsia/Qostanay\tQostanay/Kostanay/Kustanay\n');

test('la règle générale donnerait Asia/Qostanay et « Noursoultan » pour Astana : la correction écrite l\'emporte', () => {
  // Sans correction : la zone la plus proche et le nom de la source.
  const raw = buildCapitals({ features: [{ properties: NUR_SULTAN }], zones: KAZAKH_ZONES, corrections: {} });
  assert.equal(raw.capitals[0].timezone, 'Asia/Qostanay');
  assert.equal(raw.capitals[0].name, 'Noursoultan');

  const result = buildCapitals({ features: [{ properties: NUR_SULTAN }], zones: KAZAKH_ZONES });
  assert.equal(result.capitals[0].timezone, 'Asia/Almaty');
  assert.equal(result.capitals[0].name, 'Astana');
  // Les anciens noms restent des alias : des stations les portent encore.
  assert.deepEqual(result.capitals[0].stateAliases, ['Nur-Sultan', 'Astana', 'Noursoultan']);
  assert.deepEqual(result.corrected, [{ countryCode: 'KZ', reason: CORRECTIONS.KZ.reason }]);
});

test('chaque correction écrite donne sa raison, et un fuseau valide quand elle en donne un', () => {
  for (const [countryCode, correction] of Object.entries(CORRECTIONS)) {
    assert.match(countryCode, /^[A-Z]{2}$/);
    assert.ok(correction.reason.length > 20, countryCode);
    if (correction.timezone) {
      assert.doesNotThrow(() => new Intl.DateTimeFormat('fr', { timeZone: correction.timezone }), countryCode);
    }
  }
});

test('le pays est nommé en français par Intl, la ville par son nom français de la source', async () => {
  const result = buildCapitals(await loadFixtures());

  assert.equal(capitalOf(result, 'PT').countryName, new Intl.DisplayNames('fr', { type: 'region' }).of('PT'));
  assert.equal(capitalOf(result, 'PT').name, 'Lisbonne');
  assert.equal(capitalOf(result, 'MX').name, 'Mexico');
  // Deux espaces de suite dans la source (« Washington,  D.C. ») : une seule.
  assert.equal(capitalOf(result, 'US').name, 'Washington');
});

test('position à deux décimales et fuseau IANA valide, le plus proche de la capitale', async () => {
  const result = buildCapitals(await loadFixtures());

  for (const capital of result.capitals) {
    assert.equal(Math.round(capital.latitude * 100) / 100, capital.latitude, capital.name);
    assert.equal(Math.round(capital.longitude * 100) / 100, capital.longitude, capital.name);
    // Intl refuse un fuseau inconnu (RangeError).
    assert.doesNotThrow(() => new Intl.DateTimeFormat('fr', { timeZone: capital.timezone }), capital.name);
  }
  // Natural Earth donne « Europe/Athens » pour Lagos et rien pour d'autres
  // villes : le fuseau vient de zone.tab, pas de la source des villes.
  assert.equal(capitalOf(result, 'US').timezone, 'America/New_York');
  assert.equal(capitalOf(result, 'MX').timezone, 'America/Mexico_City');
  assert.equal(capitalOf(result, 'PT').timezone, 'Europe/Lisbon');
});

test('alias : nom local, anglais et français, sans doublon (accents et majuscules ignorés)', async () => {
  const result = buildCapitals(await loadFixtures());

  assert.deepEqual(capitalOf(result, 'PT').stateAliases, ['Lisbon', 'Lisboa', 'Lisbonne']);
  assert.deepEqual(capitalOf(result, 'NG').stateAliases, ['Abuja']);
});

test('alias écarté : le nom d\'une autre région du pays (l\'État de Washington, l\'État de México)', async () => {
  const result = buildCapitals(await loadFixtures());

  assert.deepEqual(capitalOf(result, 'US').stateAliases, ['Washington, D.C.']);
  assert.deepEqual(capitalOf(result, 'MX').stateAliases, ['Mexico City']);
});

test('alias écarté : le nom du pays ou d\'une autre région, sauf s\'il ne reste rien d\'autre', () => {
  const panama = capitalAliases(
    { NAME: 'Panama City', NAME_EN: 'Panama City', NAME_FR: 'Panama' },
    { countryCode: 'PA', otherRegions: new Set() },
  );
  assert.deepEqual(panama, ['Panama City']);

  const singapore = capitalAliases(
    { NAME: 'Singapore', NAME_EN: 'Singapore', NAME_FR: 'Singapour' },
    { countryCode: 'SG', otherRegions: new Set() },
  );
  // Cité-État : la ville est le pays.
  assert.deepEqual(singapore, ['Singapore', 'Singapour']);

  // Natural Earth range Wellington dans une autre région que celle qui
  // porte son nom : « Wellington » reste son seul alias.
  const wellington = capitalAliases(
    { NAME: 'Wellington', NAME_EN: 'Wellington', NAME_FR: 'Wellington' },
    { countryCode: 'NZ', otherRegions: new Set(['wellington']) },
  );
  assert.deepEqual(wellington, ['Wellington']);
});

test('alias écarté : moins de 4 lettres, ou mot courant dans les noms de stations', () => {
  const aliases = capitalAliases(
    { NAME: 'Ur', NAMEPAR: 'Radio', NAME_EN: 'City', NAME_FR: 'Urville' },
    { countryCode: 'FR', otherRegions: new Set() },
  );
  assert.deepEqual(aliases, ['Urville']);
});

test('le fuseau le plus proche parmi ceux du pays dans zone.tab', () => {
  const zones = parseZoneTab('US\t+404251-0740023\tAmerica/New_York\nUS\t+340308-1181434\tAmerica/Los_Angeles\n');
  assert.equal(nearestTimezone(zones, 'US', { latitude: 47.6, longitude: -122.3 }), 'America/Los_Angeles');
  assert.equal(nearestTimezone(zones, 'US', { latitude: 38.9, longitude: -77.01 }), 'America/New_York');
  assert.equal(nearestTimezone(zones, 'FR', { latitude: 48.86, longitude: 2.35 }), null);
});

test('le module produit est du JavaScript qui redonne la même liste', async () => {
  const result = buildCapitals(await loadFixtures());
  const source = renderCapitalsModule(result.capitals);

  assert.match(source, /^\/\/ Rôle : /);
  assert.match(source, /export const CAPITALS = Object\.freeze\(\[/);
  // On recharge le module produit, comme le ferait l'API.
  const module = await import(`data:text/javascript,${encodeURIComponent(source)}`);
  assert.deepEqual(module.CAPITALS, result.capitals);
});
