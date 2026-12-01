// Rôle : une mémoire courte dans le serveur (ELS-119, ADR-0029). Elle
// garde, pendant quelques minutes, le résultat d'une lecture de la base qui
// change presque jamais : la liste des lieux (GET /api/places, par thème)
// et celle des thèmes (GET /api/themes). Le premier visiteur paie la
// lecture ; les suivants reçoivent la même réponse sans attendre la base.
//
// Elle est créée une fois par application (createApp la range dans
// app.locals.memoCache, comme le pool db) ; les contrôleurs la passent aux
// services des lieux et des thèmes, qui décident seuls ce qui est gardé et
// la forme des clés. Elle ne connaît ni HTTP ni la base : elle reçoit une
// clé et une fonction de lecture. Ce qui doit rester frais (tableau du direct, titres,
// tirage au hasard, tout ce qui dépend du membre) n'y passe jamais.
//
// Trois règles, testées dans memo-cache.test.js :
// - une réponse est gardée MEMO_TTL_MS, puis relue à la demande suivante ;
// - une erreur n'est jamais gardée : la demande suivante réessaie ;
// - deux demandes en même temps, mémoire vide, ne font qu'une lecture :
//   la seconde attend la promesse de la première au lieu d'en lancer une.
//
// Pas de limite de taille : les clés viennent d'une liste fermée (« sans
// thème » et les 11 thèmes, ADR-0008). Le service des lieux vérifie le
// thème avant d'appeler la mémoire : un thème inventé lève sa 404 sans
// jamais créer de clé (testé dans places-service.test.js).

// Durée de la mémoire : 5 minutes. Une seule source, lue par les tests et
// citée par la documentation (docs/architecture.md, ADR-0029). Un import
// de stations ou une station masquée se voient donc au plus 5 minutes
// plus tard.
export const MEMO_TTL_MS = 5 * 60 * 1000;

// Fabrique une mémoire vide. Reçoit, en option, { ttlMs, now } : la durée
// de vie d'une réponse (MEMO_TTL_MS par défaut) et l'horloge (Date.now par
// défaut ; les tests passent une fausse horloge pour ne pas attendre).
// Renvoie { remember, size }.
export function createMemoCache({ ttlMs = MEMO_TTL_MS, now = Date.now } = {}) {
  // Les réponses gardées : clé → { value, expiresAt }.
  const entries = new Map();
  // Les lectures en cours : clé → promesse, partagée par les demandes qui
  // arrivent pendant qu'elle tourne.
  const pending = new Map();

  // Donne la réponse d'une clé : celle gardée si elle n'a pas expiré,
  // sinon celle de load(), gardée ensuite. Reçoit la clé (texte) et load,
  // une fonction sans argument qui renvoie la valeur ou une promesse.
  // Renvoie une promesse de la valeur ; rejetée si load échoue.
  // La valeur est partagée entre les demandes : l'appelant ne la modifie
  // pas (les contrôleurs ne font que l'envoyer en JSON).
  function remember(key, load) {
    const entry = entries.get(key);
    if (entry && now() < entry.expiresAt) return Promise.resolve(entry.value);
    // Expirée : on l'oublie, la lecture ci-dessous la remplacera.
    entries.delete(key);

    const running = pending.get(key);
    if (running) return running;

    // Asynchrone : la réponse n'est gardée qu'en cas de succès ; dans tous
    // les cas, la lecture en cours est retirée, pour que la demande
    // suivante relise.
    const loading = startLoad(load)
      .then((value) => {
        entries.set(key, { value, expiresAt: now() + ttlMs });
        return value;
      })
      .finally(() => pending.delete(key));
    pending.set(key, loading);
    return loading;
  }

  // Le nombre de réponses gardées (expirées comprises tant qu'on ne les a
  // pas redemandées). Sert aux tests qui vérifient la borne de la mémoire.
  function size() {
    return entries.size;
  }

  return { remember, size };
}

// Une « mémoire » qui ne garde rien : chaque demande relit. C'est la valeur
// par défaut des services, appelés sans mémoire par les tests et les
// commandes (import) ; seule l'API leur passe la vraie mémoire.
export const NO_MEMO_CACHE = { remember: (key, load) => startLoad(load), size: () => 0 };

// Lance la lecture tout de suite et renvoie toujours une promesse. Reçoit
// load ; renvoie sa promesse, ou une promesse rejetée si load lève une
// erreur avant d'avoir renvoyé sa promesse. Les services passent des
// fonctions async, dont les erreurs sont déjà des promesses rejetées ; le
// try/catch protège seulement contre une fonction de lecture ordinaire
// (non async) qui lèverait tout de suite : remember rejette alors, au lieu
// de lever, comme toujours.
function startLoad(load) {
  try {
    return Promise.resolve(load());
  } catch (error) {
    return Promise.reject(error);
  }
}
