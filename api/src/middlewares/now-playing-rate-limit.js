// Rôle : middleware qui limite, pour chaque visiteur, les demandes du titre
// en cours (GET /api/stations/:id/now-playing, ELS-90, ADR-0023). Cette
// route est publique et peut faire ouvrir un flux de radio par l'API : sans
// limite, un seul visiteur pourrait la demander en boucle. Branché en
// premier sur la route, avant la validation : une demande mal formée compte
// aussi.
//
// Il s'ajoute aux protections du service (ADR-0010), qui restent la vraie
// barrière du serveur : une lecture par station toutes les 25 secondes au
// plus, et 10 lectures de flux simultanées au plus.
import { rateLimit } from 'express-rate-limit';
import { HttpError } from '../errors/http-error.js';

const WINDOW_MS = 60 * 1000; // une minute

// Demandes permises par minute et par adresse IP. Assez pour ouvrir un lieu
// riche (l'interface demande au plus 60 titres par écran, use-live-titles.js)
// et écouter en même temps (une demande toutes les 30 s), trop peu pour
// épuiser le serveur. Exporté pour que les tests vérifient la valeur.
export const NOW_PLAYING_MAX_PER_MINUTE = 120;

// Fabrique le limiteur. Ne reçoit rien ; renvoie un middleware Express.
// Chaque appel crée un compteur neuf, en mémoire : chaque application en
// fabrique un (stations-routes.js), ce qui isole aussi chaque test. Limite
// connue : le compteur repart à zéro quand le serveur redémarre.
export function createNowPlayingRateLimit() {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit: NOW_PLAYING_MAX_PER_MINUTE,
    // Clé par défaut : req.ip, l'adresse du visiteur. Derrière les relais
    // de Render, Express la lit dans X-Forwarded-For grâce au réglage
    // « trust proxy » d'app.js.
    // Sécurité, limite connue (ADR-0023) : « trust proxy » à true prend la
    // première adresse de cet en-tête, qu'un client peut écrire lui-même ;
    // un script peut donc changer d'adresse à chaque demande. La limite
    // freine un usage abusif ordinaire ; le plafond de 10 lectures du
    // service protège le serveur dans tous les cas. On coupe donc le
    // contrôle de la bibliothèque qui refuse ce réglage, choisi exprès.
    validate: { trustProxy: false },
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Le refus suit le chemin de toutes les erreurs : format commun de l'API.
    handler: (req, res, next) => {
      next(new HttpError(429, 'Trop de demandes de titres. Réessaie dans une minute.'));
    },
  });
}
