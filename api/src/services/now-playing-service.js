// Rôle : service du titre en cours relevé pendant l'écoute (ELS-71). Le
// lecteur de l'interface appelle GET /api/stations/:id/now-playing toutes
// les 30 secondes pendant qu'on écoute une station (décision de Gabriel du
// 29/11/2026) ; ce service décide s'il faut relire le flux, classe le texte
// reçu, l'enregistre et répond. Il ne connaît pas HTTP : une station
// introuvable lève une HttpError 404, traduite par la gestion d'erreurs
// centrale. Choix expliqués dans l'ADR-0010.
//
// Ses règles :
// - jamais de faux titre : seul un texte classé « Artiste – Titre » par
//   title-classifier.js est écrit ; sinon l'ancien titre est effacé ;
// - la réponse passe toujours par freshTitle (moins de 5 minutes) ;
// - une station relue il y a moins de 25 secondes n'est pas relue : la
//   valeur en base est renvoyée. Plusieurs auditeurs d'une même radio ne
//   déclenchent qu'une lecture ;
// - au plus quelques lectures de flux en même temps sur tout le serveur ;
//   au-delà, la valeur en base est renvoyée, plutôt qu'une erreur ou une
//   attente. La route est publique : elle ne doit pas pouvoir épuiser le
//   serveur ;
// - l'adresse lue est celle enregistrée en base, jamais une adresse reçue
//   du navigateur.
//
// La mémoire des relevés (quelle station a été lue, et quand ; quelle
// lecture est en cours) vit dans le service fabriqué par
// createNowPlayingService : createApp en fabrique un par application, et
// lui branche le client ICY, comme une commande branche le client Radio
// Browser sur le service d'importation.
import { HttpError } from '../errors/http-error.js';
import { findStationForNowPlaying, saveStationTitle } from '../repositories/stations-repository.js';
import { classifyTitle } from './title-classifier.js';
import { freshTitle } from './fresh-title.js';
import { limitConcurrencyOrSkip } from './limit-concurrency.js';

// Délai pendant lequel une station relue ne l'est pas de nouveau. Un peu
// moins que les 30 s entre deux appels du lecteur : un auditeur seul
// déclenche bien une lecture à chaque appel.
export const RECHECK_AFTER_MS = 25_000;

// Nombre maximal de lectures de flux en même temps sur tout le serveur.
// Une lecture dure 5 s au plus et lit 64 Ko au plus (icy-client.js) : 10
// lectures tiennent sans peine dans la petite machine gratuite de Render.
export const MAX_CONCURRENT_READS = 10;

const defaultRepositories = { findStationForNowPlaying, saveStationTitle };

// Met en forme la réponse, toujours à travers la règle des 5 minutes.
// Reçoit l'identifiant de la station, le titre et l'heure de sa lecture
// (tels qu'en base, ou tout juste lus), et l'instant présent. Renvoie
// { stationId, title, readAt } : title et readAt valent null ensemble.
function toNowPlaying(stationId, lastTitle, lastTitleReadAt, now) {
  const title = freshTitle(lastTitle, lastTitleReadAt, now);
  return { stationId, title, readAt: title === null ? null : new Date(lastTitleReadAt).toISOString() };
}

// Fabrique le service du titre en cours, avec sa mémoire des relevés.
// Reçoit :
// - readStreamTitle (obligatoire) : la lecture du texte d'un flux, fournie
//   par createApp (le client ICY) ou simulée par un test ; elle renvoie un
//   texte ou null, et ne rejette jamais ;
// et, en option, ce que les tests remplacent :
// - repositories : findStationForNowPlaying et saveStationTitle ;
// - clock : une fonction qui renvoie l'instant présent ;
// - maxConcurrentReads et recheckAfterMs : les deux réglages ci-dessus.
// Renvoie { getNowPlaying }.
export function createNowPlayingService({
  readStreamTitle,
  repositories = defaultRepositories,
  clock = () => new Date(),
  maxConcurrentReads = MAX_CONCURRENT_READS,
  recheckAfterMs = RECHECK_AFTER_MS,
} = {}) {
  // Identifiant de station → instant (en ms) de son dernier relevé fini,
  // avec ou sans titre. En mémoire : l'API tourne sur une seule machine,
  // et un redémarrage ne coûte qu'une lecture de plus par station.
  if (typeof readStreamTitle !== 'function') {
    throw new TypeError('createNowPlayingService : readStreamTitle est obligatoire');
  }
  const lastReadAt = new Map();
  // Identifiant de station → promesse de la lecture en cours : un second
  // auditeur arrivé pendant la lecture attend la même réponse.
  const readsInProgress = new Map();
  const tryRead = limitConcurrencyOrSkip(maxConcurrentReads);

  // Relit le flux d'une station, si une place est libre. Reçoit db et la
  // station lue en base ; renvoie la réponse { stationId, title, readAt }.
  async function refresh(db, station) {
    const outcome = await tryRead(async () => {
      // Asynchrone : jusqu'à 5 s d'attente du serveur de flux.
      const rawText = await readStreamTitle(station.streamUrl);
      const readAt = clock();
      const title = classifyTitle(rawText, station.name);
      await repositories.saveStationTitle(db, station.id, title, readAt);
      lastReadAt.set(station.id, readAt.getTime());
      return { title, readAt };
    });
    if (outcome.skipped) {
      // Toutes les places sont prises : la valeur en base, sans attendre.
      return toNowPlaying(station.id, station.lastTitle, station.lastTitleReadAt, clock());
    }
    return toNowPlaying(station.id, outcome.value.title, outcome.value.readAt, clock());
  }

  // Donne le titre en cours d'une station, en relisant son flux si besoin.
  // Reçoit db et l'identifiant de la station (entier déjà validé). Renvoie
  // { stationId, title, readAt } : title est « Artiste – Titre » ou null,
  // readAt l'heure ISO de la lecture qui a donné ce titre, ou null. Lève une
  // HttpError 404 si la station n'existe pas ou est masquée.
  async function getNowPlaying(db, stationId) {
    const station = await repositories.findStationForNowPlaying(db, stationId);
    // Une station masquée reçoit le même 404 qu'une station inconnue,
    // comme pour les moments (ADR-0009) : elle n'est plus proposée.
    if (!station || station.status === 'hidden') throw new HttpError(404, 'Station introuvable');

    const now = clock();
    const previous = lastReadAt.get(station.id);
    if (previous !== undefined && now.getTime() - previous < recheckAfterMs) {
      return toNowPlaying(station.id, station.lastTitle, station.lastTitleReadAt, now);
    }

    let pending = readsInProgress.get(station.id);
    if (!pending) {
      // Asynchrone : la promesse est rangée avant la moindre attente, donc
      // un second appel pour la même station la retrouve forcément.
      // finally la retire, que la lecture réussisse ou échoue.
      pending = refresh(db, station).finally(() => readsInProgress.delete(station.id));
      readsInProgress.set(station.id, pending);
    }
    return pending;
  }

  return { getNowPlaying };
}
