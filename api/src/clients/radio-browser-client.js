// Rôle : accès à l'annuaire externe Radio Browser (ELS-6), côté serveur
// seulement. Le navigateur ne lui parle jamais (C11) : l'API recopie les
// stations dans sa base, puis les sert depuis là.
//
// Ce module fait partie de la couche d'accès aux données, mais pour une
// source extérieure : il sait parler HTTP à Radio Browser et ramène des
// données brutes, sans décider lesquelles garder. Le tri (HTTPS, hors ligne,
// doublons, lieu) est une règle métier : il vit dans le service
// stations-import-service.js. Choix expliqués dans l'ADR-0005.
//
// Règles d'usage de Radio Browser respectées ici (docs/els-6-annuaire-stations.md) :
// - la liste des serveurs vient du DNS, elle est mélangée, et on passe au
//   serveur suivant en cas d'échec ; si le DNS n'en donne aucun, on se
//   replie sur all.api.radio-browser.info, le nom officiel qui les répartit ;
// - un User-Agent qui nomme l'application, sans aucune donnée personnelle ;
// - les stations sont identifiées par stationuuid et cherchées par code pays ;
// - si un serveur demande une pause (réponse 429 « trop de demandes » ou 503
//   avec l'en-tête Retry-After), on attend le temps demandé (60 s au plus)
//   avant de lui redemander, une seule fois (ELS-70).
import { resolveSrv } from 'node:dns/promises';
import { z } from '../config/zod.js';
// Nom envoyé à Radio Browser à chaque requête (générique, voir ce fichier).
import { USER_AGENT } from '../config/user-agent.js';

// Nom officiel de Radio Browser qui répartit les demandes entre ses
// serveurs. Utilisé seulement si la recherche DNS n'en trouve aucun.
const FALLBACK_SERVER = 'all.api.radio-browser.info';

// Délai maximal d'une requête, en millisecondes. Au-delà, on abandonne ce
// serveur et on passe au suivant.
const DEFAULT_TIMEOUT_MS = 10_000;

// Pause la plus longue qu'on accepte d'attendre quand un serveur la demande,
// en millisecondes. Au-delà, on attend 60 s seulement : une importation ne
// doit pas rester bloquée des heures.
const MAX_PAUSE_MS = 60_000;

// Attend le nombre de millisecondes donné. Asynchrone : renvoie une
// promesse tenue à la fin de l'attente.
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Lit la pause demandée par un serveur. Reçoit la réponse HTTP ; renvoie
// une durée en millisecondes (plafonnée à MAX_PAUSE_MS), ou null si le
// serveur n'en demande pas : statut autre que 429 ou 503, ou en-tête
// Retry-After absent ou illisible. Seule la forme en secondes est lue
// (« Retry-After: 2 ») ; une date reste illisible, et on passe au serveur
// suivant comme pour une panne.
function requestedPauseMs(response) {
  if (response.status !== 429 && response.status !== 503) return null;
  const header = response.headers.get('retry-after');
  if (!header || !/^\d+$/.test(header.trim())) return null;
  return Math.min(Number(header) * 1000, MAX_PAUSE_MS);
}

// Erreur levée quand aucun serveur de l'annuaire n'a répondu correctement.
// Le service la laisse remonter : rien n'est écrit en base, le cache garde
// ses stations d'avant.
export class RadioBrowserUnavailableError extends Error {
  constructor(message, { cause } = {}) {
    super(message, { cause });
    this.name = 'RadioBrowserUnavailableError';
  }
}

// Forme d'une station telle qu'on la garde. Les champs inconnus sont
// retirés (Zod ne garde que ceux décrits ici). Un champ absent ou du mauvais
// type devient une valeur vide (.catch) : la station sera alors écartée par
// le service, au lieu de faire échouer toute l'importation.
const stationSchema = z
  .object({
    stationuuid: z.string().catch(''),
    name: z.string().catch(''),
    url: z.string().catch(''),
    url_resolved: z.string().catch(''),
    homepage: z.string().catch(''),
    countrycode: z.string().catch(''),
    state: z.string().catch(''),
    lastcheckok: z.number().catch(0),
    votes: z.number().catch(0),
    // Étiquettes libres, séparées par des virgules (« highlife,ghana »).
    // L'importation en tire les thèmes de la station (ELS-24, ADR-0008).
    tags: z.string().catch(''),
  })
  // Un élément qui n'est même pas un objet devient une station vide.
  .catch(() => stationSchema.parse({}));

// La réponse entière doit être une liste ; sinon, ce serveur est jugé en panne.
const responseSchema = z.array(z.unknown());

// Trouve les serveurs de Radio Browser par le DNS, comme le demande sa
// documentation. Ne reçoit rien ; renvoie une liste de noms de serveurs
// (ex. de1.api.radio-browser.info). Asynchrone : interroge le réseau.
async function resolveServersFromDns() {
  const records = await resolveSrv('_api._tcp.radio-browser.info');
  return records.map((record) => record.name);
}

// Mélange une liste (algorithme de Fisher-Yates) sans modifier l'originale,
// pour répartir la charge entre les serveurs. Reçoit une liste, renvoie une
// nouvelle liste dans un ordre aléatoire.
function shuffleServers(servers) {
  const result = [...servers];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Fabrique un client de Radio Browser. Tout ce qui touche au réseau peut
// être remplacé, ce qui permet aux tests de simuler l'annuaire :
// - fetchImpl : la fonction fetch (par défaut, le fetch natif de Node 24) ;
// - resolveServers : la recherche des serveurs (par défaut, le DNS) ;
// - shuffle : le mélange des serveurs ;
// - timeoutMs : le délai maximal de chaque requête ;
// - sleep : l'attente d'une pause demandée par un serveur (simulée dans les
//   tests, pour ne pas attendre pour de vrai).
// Renvoie un objet { searchStationsByCountry }.
export function createRadioBrowserClient({
  fetchImpl = fetch,
  resolveServers = resolveServersFromDns,
  shuffle = shuffleServers,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  sleep = wait,
} = {}) {
  // Demande un chemin à un serveur. Reçoit le serveur et le chemin ;
  // renvoie la réponse HTTP. Asynchrone : AbortSignal.timeout annule la
  // requête si le serveur n'a pas répondu à temps, et fetch rejette alors
  // sa promesse.
  function request(server, path) {
    return fetchImpl(`https://${server}${path}`, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
  }

  // Interroge un chemin de l'API sur chaque serveur, jusqu'au premier qui
  // répond correctement. Reçoit le chemin (ex. /json/stations/…). Renvoie
  // le JSON reçu. Lève RadioBrowserUnavailableError si tous échouent.
  async function getJson(path) {
    let servers = [];
    try {
      servers = shuffle(await resolveServers());
    } catch {
      // DNS en échec : on passe au repli juste en dessous, sans s'arrêter.
    }
    // Repli : sans serveur trouvé, on vise le nom officiel qui répartit
    // lui-même les demandes entre les serveurs de Radio Browser.
    if (servers.length === 0) servers = [FALLBACK_SERVER];

    const failures = [];
    for (const server of servers) {
      try {
        let response = await request(server, path);
        // Le serveur demande une pause : on la respecte, puis on lui
        // redemande une seule fois. S'il refuse encore, on passe au suivant.
        const pauseMs = requestedPauseMs(response);
        if (pauseMs !== null) {
          await sleep(pauseMs);
          response = await request(server, path);
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        // response.json() lit le corps : il est couvert par le même délai.
        const body = responseSchema.parse(await response.json());
        return body;
      } catch (error) {
        failures.push(`${server} : ${error.message}`);
      }
    }
    throw new RadioBrowserUnavailableError(
      `Radio Browser injoignable (${failures.join(' ; ') || 'aucun serveur'})`,
    );
  }

  // Ramène toutes les stations d'un pays, sans les trier.
  // Reçoit un code pays ISO à deux lettres (NG). Renvoie une liste de
  // stations réduites aux champs utiles (voir stationSchema).
  async function searchStationsByCountry(countryCode) {
    // Sécurité : le code est collé dans l'adresse ; on n'accepte que deux
    // lettres, pour qu'il ne puisse pas changer le chemin demandé.
    if (!/^[A-Za-z]{2}$/.test(countryCode)) {
      throw new TypeError(`Code pays invalide : ${countryCode}`);
    }
    // hidebroken n'est pas demandé : le service écarte lui-même les
    // stations hors ligne, et peut ainsi les compter.
    // limit : sans elle, les serveurs de Radio Browser s'arrêtent à 1 000
    // stations (mesuré le 29/11/2026 : 1 000 stations françaises au lieu
    // de 2 837). 100 000 dépasse de loin le plus grand pays : toujours une
    // seule requête par pays, mais complète (ELS-70).
    const stations = await getJson(
      `/json/stations/bycountrycodeexact/${countryCode.toUpperCase()}?limit=100000`,
    );
    return stations.map((station) => stationSchema.parse(station));
  }

  return { searchStationsByCountry };
}
