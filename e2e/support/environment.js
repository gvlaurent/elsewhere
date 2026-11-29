// Rôle : les réglages communs des tests de bout en bout (ELS-28), écrits une
// seule fois : les ports réservés aux tests, et la présence de la base.
// Lu par playwright.config.js, par support/fixtures.js (saut des tests sans
// base) et par servers/start-api.js (port de l'API de test).
import { existsSync } from 'node:fs';

// Ports réservés aux tests, différents de ceux du développement (3000 et
// 5173) : on peut lancer les tests pendant que l'application tourne.
export const API_PORT = 3100;
export const WEB_PORT = 4173;

// En local, l'adresse de la base est dans api/.env, comme pour l'API. En
// CI, elle arrive par le secret DATABASE_URL. Sécurité : ce fichier n'est
// jamais affiché, seulement chargé dans les variables du processus.
const API_ENV_FILE = new URL('../../api/.env', import.meta.url);
if (!process.env.DATABASE_URL && existsSync(API_ENV_FILE)) process.loadEnvFile(API_ENV_FILE);

// Sans base, l'API de test ne peut pas démarrer : aucun serveur n'est lancé
// et chaque test se saute lui-même, avec un message, au lieu d'échouer.
export const hasDatabase = Boolean(process.env.DATABASE_URL);
