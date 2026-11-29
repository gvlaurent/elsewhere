// Rôle : lit la documentation de l'API, api/openapi.yaml (ELS-29), écrite à
// la main au format OpenAPI 3.1 (ADR-0014). Ce fichier est le seul à
// savoir où elle se trouve et comment la lire : la route de documentation
// la sert, et openapi.test.js la compare aux routes réellement montées.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

// Chemin du document, calculé depuis ce fichier (api/src/config/) et non
// depuis le dossier où l'on a lancé node : il est le même en local, en CI
// et chez Render.
const DOCUMENT_URL = new URL('../../openapi.yaml', import.meta.url);

// Lit et analyse le document. Ne reçoit rien ; renvoie le document sous
// forme d'objet JavaScript (le YAML converti), neuf à chaque appel : un
// appelant qui le modifierait ne changerait pas celui des autres.
// Lecture synchrone : elle n'a lieu qu'une fois, quand createApp fabrique
// l'application, jamais pendant le traitement d'une requête. Un YAML mal
// formé lève une erreur : l'API refuse alors de démarrer, et les tests
// échouent, plutôt que de servir une documentation cassée.
export function loadOpenApiDocument() {
  return parse(readFileSync(DOCUMENT_URL, 'utf8'));
}
