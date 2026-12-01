// Rôle : vérifie qu'une version en ligne d'Elsewhere marche, après chaque
// mise en ligne (ELS-30, docs/mise-en-production.md). Lancé à la main, pas
// en CI : il dépend d'Internet et de Render.
//
//   npm run verifier:en-ligne                   (la préproduction)
//   npm run verifier:en-ligne -- https://…      (une autre adresse)
//
// Il ne fait que des lectures (GET et HEAD) et n'a besoin d'aucun secret.
// Il attend d'abord le réveil de l'API (offre gratuite de Render), puis
// affiche un tableau « vérification / résultat » et sort en erreur (code 1)
// si une vérification échoue. La logique vit dans support/online-checks.js,
// testée sans réseau.
import { readFile } from 'node:fs/promises';
import { DEFAULT_BASE_URL, formatReport, readExpectedHeaders, runChecks, waitForApi } from '../support/online-checks.js';

// Chaque requête abandonne après 60 secondes : une API qui se réveille peut
// tenir la première réponse longtemps, mais jamais indéfiniment. Pendant
// l'attente du réveil, waitForApi donne en plus son propre délai (le temps
// qui reste sur 2 minutes) : le premier des deux arrête la requête.
const REQUEST_TIMEOUT_MS = 60_000;

// L'adresse vient du premier argument ; le « / » final est retiré pour
// écrire ensuite `${baseUrl}/api/…` sans double barre.
const baseUrl = (process.argv[2] ?? DEFAULT_BASE_URL).replace(/\/+$/, '');

// Le vrai fetch de Node, avec un délai maximal par requête.
const fetchWithTimeout = (url, options = {}) => {
  const ownTimeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  // AbortSignal.any : abandon dès que l'un des deux délais est écoulé.
  const signal = options.signal ? AbortSignal.any([options.signal, ownTimeout]) : ownTimeout;
  return fetch(url, { ...options, signal });
};

const renderYaml = await readFile(new URL('../../render.yaml', import.meta.url), 'utf8');
// Les en-têtes attendus sur la page d'accueil, et sur les fichiers de
// /assets/ (cache long, ELS-119).
const expectedHeaders = readExpectedHeaders(renderYaml, '/');
const expectedAssetHeaders = readExpectedHeaders(renderYaml, '/assets/');

console.log(`Vérification en ligne de ${baseUrl}, le ${new Date().toISOString()}`);
const awake = await waitForApi({
  baseUrl,
  fetch: fetchWithTimeout,
  onWait: (seconds) => console.log(`L'API ne répond pas encore (elle dort peut-être, offre gratuite de Render) : nouvel essai… (${seconds} s)`),
});
if (!awake) console.log("L'API ne s'est pas réveillée en 2 minutes : les vérifications suivantes vont le montrer.");

const results = await runChecks({ baseUrl, fetch: fetchWithTimeout, expectedHeaders, expectedAssetHeaders });
console.log(`\n${formatReport(results)}`);
// Code de sortie 1 si une vérification échoue : un autre outil (ou une
// personne) voit tout de suite que la version en ligne a un problème.
process.exitCode = results.every((result) => result.ok) ? 0 : 1;
