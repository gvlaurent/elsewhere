// Rôle : lit et vérifie les réglages des relais placés devant l'API
// (ELS-93, ADR-0025). En ligne, une demande passe par les relais de Render
// avant d'arriver à Express ; chacun ajoute à la fin de l'en-tête
// X-Forwarded-For l'adresse d'où il a reçu la demande. Ces réglages disent
// à app.js combien de ces relais croire, et s'il faut noter leur nombre
// (diagnostic). Lu une fois, au démarrage : une valeur invalide arrête le
// serveur au lieu de laisser une limite mal réglée tourner en silence.
import { z } from './zod.js';

// Plafond du nombre de relais. La mesure en ligne du 1er décembre 2026 a
// compté 6 relais par le site statique (ELS-102, ADR-0025) : 10 laisse de
// la marge si Render en ajoute, sans accepter un nombre absurde. Au-delà,
// c'est une faute de frappe.
export const MAX_TRUST_PROXY_HOPS = 10;

// Un seul message pour tout refus, qui dit les bornes acceptées.
const HOPS_MESSAGE = `un nombre entier de relais, de 0 à ${MAX_TRUST_PROXY_HOPS}`;

// Une variable vide vaut comme absente : Render et les fichiers .env
// peuvent laisser « NOM= » sans valeur.
const emptyAsMissing = (value) => (value === '' ? undefined : value);

const proxyEnv = z.object({
  // Des chiffres seulement : une conversion en nombre accepterait « 1e1 »
  // ou « 0x1 », et « true » est le réglage qui croirait le client.
  TRUST_PROXY_HOPS: z.preprocess(
    emptyAsMissing,
    z
      .string()
      .regex(/^\d+$/, { error: HOPS_MESSAGE })
      .transform(Number)
      .pipe(z.number().int().min(0, { error: HOPS_MESSAGE }).max(MAX_TRUST_PROXY_HOPS, { error: HOPS_MESSAGE }))
      .default(0),
  ),
  LOG_PROXY_HOPS: z.preprocess(
    emptyAsMissing,
    z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .default(false),
  ),
});

// Lit les réglages des relais dans les variables d'environnement.
// Reçoit env, un objet { NOM: 'valeur' } (process.env en ligne, un objet
// écrit à la main dans les tests). Renvoie { trustProxyHops, logProxyHops } :
// - trustProxyHops : nombre de relais dont on croit l'en-tête, 0 par défaut.
//   Sécurité : 0 ne croit personne, donc jamais une adresse écrite par le
//   client ; c'est la valeur sûre quand le nombre n'est pas réglé ;
// - logProxyHops : true pour noter le nombre d'adresses reçues, false par
//   défaut.
// Lève une erreur qui nomme la variable fautive si une valeur est invalide.
export function readProxyConfig(env) {
  const result = proxyEnv.safeParse({
    TRUST_PROXY_HOPS: env.TRUST_PROXY_HOPS,
    LOG_PROXY_HOPS: env.LOG_PROXY_HOPS,
  });
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join('.')} : ${issue.message}`)
      .join(' ; ');
    throw new Error(`Réglage des relais invalide (voir api/.env.example) : ${problems}`);
  }
  return {
    trustProxyHops: result.data.TRUST_PROXY_HOPS,
    logProxyHops: result.data.LOG_PROXY_HOPS,
  };
}
