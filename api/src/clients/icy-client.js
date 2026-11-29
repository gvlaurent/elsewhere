// Rôle : lecteur des métadonnées ICY d'un flux de station, côté serveur
// (ELS-71). Les serveurs de flux glissent, à intervalle régulier dans le son,
// un petit texte StreamTitle='Artiste - Titre'; : ce client ouvre le flux,
// saute le son jusqu'au premier bloc de métadonnées, en extrait ce texte,
// puis coupe la connexion. Il ne télécharge jamais plus que le nécessaire.
//
// Ce module fait partie de la couche d'accès aux données, pour une source
// extérieure, comme radio-browser-client.js : il ramène un texte brut et ne
// décide pas si c'est un vrai titre. Le tri est une règle métier, dans
// services/title-classifier.js. Choix expliqués dans l'ADR-0010.
//
// Format ICY : le client demande les métadonnées avec l'en-tête
// « Icy-MetaData: 1 » ; le serveur répond « icy-metaint: N ». Le flux est
// alors : N octets de son, 1 octet de longueur L, L × 16 octets de texte
// (complétés par des octets nuls), N octets de son, etc.
//
// Promesse de ce module : readStreamTitle ne lève jamais d'erreur. Flux
// HLS, OGG, sans ICY, muet, lent, en erreur ou mal formé : il renvoie null
// (« pas de titre »), jamais une exception qui remonterait en 500.
import https from 'node:https';
import { USER_AGENT } from '../config/user-agent.js';

// Délai maximal de toute la lecture (connexion, redirections, son sauté),
// en millisecondes. Une station envoie son titre dès la connexion, ou
// jamais (retest d'ELS-5) : attendre plus longtemps n'apporte rien.
const DEFAULT_TIMEOUT_MS = 5_000;

// Nombre maximal d'octets lus dans un flux (65 536). Le premier bloc de
// métadonnées doit y tenir en entier : un serveur dont icy-metaint + 1 +
// 4 080 (octet de longueur, puis bloc le plus long) dépasse ce nombre est
// abandonné d'emblée, c'est-à-dire un icy-metaint de plus de 61 455
// octets de son. La plupart annoncent 8 192 ou 16 000 octets.
const DEFAULT_MAX_BYTES = 64 * 1024;

// Taille maximale d'un bloc de métadonnées : l'octet de longueur vaut au
// plus 255, multiplié par 16.
const MAX_METADATA_BYTES = 255 * 16;

const DEFAULT_MAX_REDIRECTS = 3;

// Ouvre une requête GET en HTTPS. Reçoit l'adresse et les options ; renvoie
// la requête de Node (elle émet 'response' ou 'error'). Le certificat du
// serveur est vérifié, comme pour toute requête HTTPS de Node. On passe par
// node:https plutôt que fetch : certains serveurs répondent « ICY 200 OK »,
// une ligne d'état que fetch refuse et que le module http de Node accepte.
function defaultHttpGet(url, options) {
  return https.get(url, options);
}

// Les flux qu'on ne sait pas lire : HLS (listes .m3u8, métadonnées
// transportées autrement) et OGG (métadonnées dans le conteneur, pas d'ICY).
// Reçoit le type de contenu annoncé ; renvoie true si on abandonne.
function isUnsupportedContentType(contentType) {
  return /mpegurl|ogg|opus/i.test(String(contentType ?? ''));
}

// Extrait le texte de StreamTitle d'un bloc de métadonnées. Reçoit les
// octets du bloc ; renvoie le texte (non vide) ou null.
function extractStreamTitle(block) {
  // Contournement : l'ICY ne dit pas son encodage. On essaie l'UTF-8
  // strict (fatal : une suite d'octets invalide lève une erreur), et sinon
  // on lit en latin-1, l'autre encodage courant des vieux serveurs.
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(block);
  } catch {
    text = block.toString('latin1');
  }
  text = text.replace(/\0+$/, '');
  // Le titre peut contenir une apostrophe (« Don't go ») : il se termine
  // au premier « '; » suivi de la fin du bloc ou d'un autre champ
  // (StreamUrl=…), pas à la première apostrophe.
  const match = text.match(/StreamTitle='(.*?)';(?=\s*$|[A-Za-z]+=)/s);
  const title = match?.[1].trim();
  return title ? title : null;
}

// Fabrique un lecteur ICY. Tout ce qui touche au réseau peut être remplacé,
// ce qui permet aux tests de simuler un serveur de flux :
// - httpGet : la fonction qui ouvre une requête (par défaut https.get) ;
// - timeoutMs : le délai maximal d'une lecture ;
// - maxBytes : le nombre maximal d'octets lus dans un flux ;
// - maxRedirects : le nombre maximal de redirections suivies.
// Renvoie un objet { readStreamTitle }.
export function createIcyClient({
  httpGet = defaultHttpGet,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxBytes = DEFAULT_MAX_BYTES,
  maxRedirects = DEFAULT_MAX_REDIRECTS,
} = {}) {
  // Lit le texte StreamTitle du premier bloc de métadonnées d'un flux.
  // Reçoit l'adresse du flux, celle enregistrée en base pour la station.
  // Renvoie (promesse) le texte brut, ou null s'il n'y en a pas. Ne rejette
  // jamais.
  function readStreamTitle(streamUrl) {
    return new Promise((resolve) => {
      let settled = false;
      // La requête et la réponse en cours ; un événement d'une ancienne
      // requête (avant une redirection) est ignoré.
      let currentRequest = null;
      let currentResponse = null;

      // Termine la lecture une seule fois : annule le minuteur, coupe la
      // connexion, rend le résultat. Les appels suivants sont sans effet.
      function finish(title) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        currentResponse?.destroy();
        currentRequest?.destroy();
        resolve(title);
      }

      // Asynchrone : un seul minuteur couvre toute la lecture. S'il sonne
      // avant la fin, la connexion est coupée et on renvoie « pas de titre ».
      const timer = setTimeout(() => finish(null), timeoutMs);

      // Saute le son jusqu'au premier bloc de métadonnées et le lit. Reçoit
      // la réponse et la valeur d'icy-metaint. Rien du son n'est gardé :
      // on compte seulement les octets à sauter.
      function readFirstMetadata(response, metaint) {
        let audioToSkip = metaint;
        let metadataLength = null; // inconnue tant que l'octet de longueur n'est pas lu
        const metadataChunks = [];
        let metadataReceived = 0;

        response.on('data', (chunk) => {
          if (settled || response !== currentResponse) return;
          let rest = chunk;
          if (audioToSkip >= rest.length) {
            audioToSkip -= rest.length;
            return;
          }
          rest = rest.subarray(audioToSkip);
          audioToSkip = 0;
          if (metadataLength === null) {
            metadataLength = rest[0] * 16;
            rest = rest.subarray(1);
            if (metadataLength === 0) return finish(null); // bloc vide : pas de titre
          }
          metadataChunks.push(rest);
          metadataReceived += rest.length;
          if (metadataReceived >= metadataLength) {
            const block = Buffer.concat(metadataChunks).subarray(0, metadataLength);
            finish(extractStreamTitle(block));
          }
        });
        response.on('end', () => finish(null));
      }

      // Ouvre une adresse et traite la réponse ; se rappelle elle-même pour
      // suivre une redirection. Reçoit l'adresse et le nombre de
      // redirections encore permises.
      function open(url, redirectsLeft) {
        let parsed;
        try {
          parsed = new URL(url);
        } catch {
          return finish(null);
        }
        // Sécurité : seulement HTTPS, au départ comme après une redirection.
        // Le cache ne contient que des flux https:// (ADR-0005), et un
        // serveur de flux ne peut pas nous renvoyer vers une adresse en clair.
        if (parsed.protocol !== 'https:') return finish(null);
        if (/\.m3u8?$/i.test(parsed.pathname)) return finish(null);

        let request;
        try {
          request = httpGet(parsed.href, {
            headers: { 'Icy-MetaData': '1', 'User-Agent': USER_AGENT },
          });
        } catch {
          return finish(null);
        }
        currentRequest = request;
        request.on('error', () => {
          if (request === currentRequest) finish(null);
        });

        request.on('response', (response) => {
          if (settled || request !== currentRequest) {
            response.destroy();
            return;
          }
          currentResponse = response;
          response.on('error', () => {
            if (response === currentResponse) finish(null);
          });

          const { statusCode, headers } = response;
          if (statusCode >= 300 && statusCode < 400 && headers.location) {
            // On coupe cette connexion avant d'ouvrir la suivante.
            response.destroy();
            request.destroy();
            if (redirectsLeft === 0) return finish(null);
            let next;
            try {
              next = new URL(headers.location, parsed).href;
            } catch {
              return finish(null);
            }
            return open(next, redirectsLeft - 1);
          }
          if (statusCode !== 200 || isUnsupportedContentType(headers['content-type'])) {
            return finish(null);
          }

          const metaintText = String(headers['icy-metaint'] ?? '');
          const metaint = /^\d+$/.test(metaintText) ? Number(metaintText) : 0;
          // Sans icy-metaint (ou 0), le serveur n'envoie pas de métadonnées.
          // Trop grand : on lirait plus que maxBytes avant le premier bloc.
          if (metaint === 0 || metaint + 1 + MAX_METADATA_BYTES > maxBytes) return finish(null);
          readFirstMetadata(response, metaint);
        });
      }

      open(streamUrl, maxRedirects);
    });
  }

  return { readStreamTitle };
}
