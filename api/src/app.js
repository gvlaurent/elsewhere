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
import { readProxyConfig } from './config/proxy.js';
import { createLogProxyHops } from './middlewares/log-proxy-hops.js';
import { createMemoCache } from './services/memo-cache.js';

// Fabrique l'application. Reçoit { db }, le pool de connexions à la base :
// server.js passe celui de la vraie base, un test celui de sa base jetable.
// db peut manquer pour un test qui ne touche pas la base (santé, 404).
// Reçoit aussi, en option, nowPlaying : le service du titre en cours
// (ELS-71). Par défaut, createApp le fabrique et lui branche le vrai client
// ICY ; un test y passe un service dont le flux est simulé.
// Reçoit aussi env, les variables d'environnement (process.env par défaut,
// un objet écrit à la main dans un test) : on y lit le réglage des relais.
// Reçoit enfin, en option, memoCache : la mémoire courte des lieux et des
// thèmes (ELS-119, ADR-0029). Par défaut, une mémoire neuve de 5 minutes ;
// un test y passe une mémoire dont l'horloge est simulée.
// Renvoie l'application Express, prête à être mise à l'écoute. Lève une
// erreur si le réglage des relais est invalide : server.js s'arrête alors
// au démarrage (ELS-93).
export function createApp({
  db,
  nowPlaying = createNowPlayingService({ readStreamTitle: createIcyClient().readStreamTitle }),
  env = process.env,
  memoCache = createMemoCache(),
} = {}) {
  const app = express();
  const proxy = readProxyConfig(env);

  // Le pool est rangé dans app.locals : les contrôleurs et les middlewares
  // le retrouvent par req.app.locals.db et le passent aux services.
  app.locals.db = db;
  // Un service du titre en cours par application : sa mémoire des relevés
  // (cache de 25 s, lectures en cours, limite de lectures simultanées) est
  // commune à toutes les requêtes de cette application (ADR-0010).
  app.locals.nowPlaying = nowPlaying;
  // Une mémoire courte par application (ELS-119, ADR-0029) : les listes des
  // lieux et des thèmes y sont gardées 5 minutes, partagées par tous les
  // visiteurs. Rien de ce qui dépend du membre ni du direct n'y passe.
  app.locals.memoCache = memoCache;

  // Adresse du visiteur (req.ip), lue par la limite du titre en cours
  // (ELS-90). En ligne, l'API est derrière les relais de Render : la
  // connexion qui arrive à Express vient du dernier relais, et chaque relais
  // ajoute à la fin de X-Forwarded-For l'adresse d'où il a reçu la demande.
  // Avec N = TRUST_PROXY_HOPS relais, les N dernières entrées sont écrites
  // par eux, et Express prend la première d'entre elles (la N-ième en
  // partant de la fin) : l'adresse vue par le premier relais (ELS-93,
  // ADR-0025). Sécurité : ce que le client a écrit avant n'est jamais lu.
  // Par défaut (0), aucun relais n'est cru et req.ip est l'adresse de la
  // connexion ; on passe alors false, pour qu'express-rate-limit signale
  // dans le journal un X-Forwarded-For reçu sans relais réglé.
  app.set('trust proxy', proxy.trustProxyHops === 0 ? false : proxy.trustProxyHops);

  // Diagnostic temporaire, coupé par défaut (LOG_PROXY_HOPS) : pour les
  // seules demandes marquées ?relais=<étiquette>, note l'étiquette et le
  // nombre d'adresses de X-Forwarded-For, jamais les adresses.
  if (proxy.logProxyHops) {
    app.use(createLogProxyHops());
  }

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
