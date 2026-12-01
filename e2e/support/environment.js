// Rôle : les réglages communs des tests de bout en bout (ELS-28), écrits une
// seule fois : les ports réservés aux tests, et la présence de la base.
// Lu par playwright.config.js, par support/fixtures.js (saut des tests sans
// base) et par servers/start-api.js (port de l'API de test).
import { existsSync } from 'node:fs';

// Lit un port dans une variable d'environnement (ELS-117) : deux agents qui
// lancent le bout en bout en même temps, chacun dans son dossier, choisissent
// des ports différents au lieu de se disputer les mêmes.
// Reçoit le nom de la variable, le port par défaut, et les variables à lire
// (process.env, ou un objet écrit à la main dans les tests). Renvoie le port,
// un nombre. Lève une erreur qui nomme la variable si la valeur n'est pas un
// port possible, au lieu de démarrer sur un port inattendu.
export function readPort(name, fallback, env = process.env) {
  const value = env[name];
  // Absente ou vide (« E2E_API_PORT= » dans un .env) : le port par défaut.
  if (value === undefined || value === '') return fallback;
  // Chiffres seulement : Number('3100abc') donnerait NaN, mais parseInt
  // accepterait 3100 ; la règle stricte évite les surprises.
  const port = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} doit être un port entre 1 et 65535 (reçu : « ${value} »)`);
  }
  return port;
}

// Ports réservés aux tests, différents de ceux du développement (3000 et
// 5173) : on peut lancer les tests pendant que l'application tourne.
// Réglables par E2E_API_PORT et E2E_WEB_PORT (voir e2e/README.md).
export const API_PORT = readPort('E2E_API_PORT', 3100);
export const WEB_PORT = readPort('E2E_WEB_PORT', 4173);

// En local, l'adresse de la base est dans api/.env, comme pour l'API. En
// CI, DATABASE_URL vise la base PostgreSQL lancée par la CI (ci.yml,
// ADR-0028), et ce fichier n'existe pas. Sécurité : il n'est jamais
// affiché, seulement chargé dans les variables du processus.
const API_ENV_FILE = new URL('../../api/.env', import.meta.url);
if (!process.env.DATABASE_URL && existsSync(API_ENV_FILE)) process.loadEnvFile(API_ENV_FILE);

// Sans base, l'API de test ne peut pas démarrer : aucun serveur n'est lancé
// et chaque test se saute lui-même, avec un message, au lieu d'échouer.
export const hasDatabase = Boolean(process.env.DATABASE_URL);
