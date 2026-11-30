// Rôle : crée et configure l'application Express (middlewares, routes).
// Ne démarre aucun serveur : server.js s'en charge, ce qui permet aux tests
// d'utiliser l'application sans ouvrir de port.
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { createRoutes } from './routes/index.js';
import { notFound } from './middlewares/not-found.js';
import { errorHandler } from './middlewares/error-handler.js';
import { createNowPlayingService } from './services/now-playing-service.js';
import { createIcyClient } from './clients/icy-client.js';

// Fabrique l'application. Reçoit { db }, le pool de connexions à la base :
// server.js passe celui de la vraie base, un test celui de sa base jetable.
// db peut manquer pour un test qui ne touche pas la base (santé, 404).
// Reçoit aussi, en option, nowPlaying : le service du titre en cours
// (ELS-71). Par défaut, createApp le fabrique et lui branche le vrai client
// ICY ; un test y passe un service dont le flux est simulé.
// Renvoie l'application Express, prête à être mise à l'écoute.
export function createApp({
  db,
  nowPlaying = createNowPlayingService({ readStreamTitle: createIcyClient().readStreamTitle }),
} = {}) {
  const app = express();

  // Le pool est rangé dans app.locals : les contrôleurs et les middlewares
  // le retrouvent par req.app.locals.db et le passent aux services.
  app.locals.db = db;
  // Un service du titre en cours par application : sa mémoire des relevés
  // (cache de 25 s, lectures en cours, limite de lectures simultanées) est
  // commune à toutes les requêtes de cette application (ADR-0010).
  app.locals.nowPlaying = nowPlaying;

  // En ligne, l'API est derrière des relais (la réécriture /api/* du site
  // statique, puis le répartiteur de Render) : l'adresse qui se connecte à
  // Express est celle du dernier relais, la même pour tous les visiteurs.
  // « trust proxy » à true fait lire à Express l'adresse du visiteur dans
  // la première entrée de X-Forwarded-For (req.ip), pour la limite par
  // visiteur du titre en cours (ELS-90). Sécurité : cette entrée peut être
  // écrite par le client ; on ne s'en sert que pour cette limite, jamais
  // pour une autorisation (ADR-0023). Sans relais (tests, poste local),
  // req.ip reste l'adresse de la connexion.
  app.set('trust proxy', true);

  // En-têtes de sécurité (ELS-28, ADR-0013), branchés en premier pour
  // accompagner toutes les réponses, erreurs comprises. Sécurité :
  // - X-Content-Type-Options nosniff : le navigateur ne devine pas le type ;
  // - X-Frame-Options DENY : aucune réponse affichée dans le cadre d'un autre
  //   site (protection contre le « clickjacking ») ;
  // - Referrer-Policy strict-origin-when-cross-origin : la même que les pages
  //   de l'interface (render.yaml), une seule politique pour tout le site ;
  // - Strict-Transport-Security, et retrait de X-Powered-By.
  // Pas de politique de contenu (CSP) : l'API renvoie du JSON, que le
  // navigateur n'exécute pas ; et une CSP stricte rendrait illisible sa
  // page de documentation /api/docs/ (Swagger UI, ELS-29), qui écrit des
  // styles dans la page. La CSP de l'interface est dans render.yaml.
  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  // Lit les corps JSON envoyés par le navigateur. Sécurité : la taille est
  // bornée, pour qu'un corps énorme ne puisse pas saturer le serveur.
  app.use(express.json({ limit: '100kb' }));
  // Découpe l'en-tête Cookie en un objet req.cookies (nom → valeur).
  app.use(cookieParser());

  // Toutes les routes de l'API commencent par /api : l'interface React
  // les distingue ainsi de ses propres pages.
  app.use('/api', createRoutes());
  app.use('/api', notFound);

  // En dernier : toute erreur lancée plus haut arrive ici.
  app.use(errorHandler);

  return app;
}
