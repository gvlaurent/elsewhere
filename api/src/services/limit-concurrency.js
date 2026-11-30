// Rôle : petit outil des services qui limite le nombre de tâches
// asynchrones lancées en même temps ; les suivantes attendent leur tour,
// comme une file à un guichet. Il sert au hachage des mots de passe
// (password-hashing.js), qui réserve beaucoup de mémoire à chaque calcul,
// et au test des titres à l'import (titles-check-service.js, ELS-89), qui
// lit les flux des stations dix à la fois.
// Une variante sans file, limitConcurrencyOrSkip, refuse tout de suite la
// tâche de trop : elle borne les lectures de flux du titre en cours (ELS-71).

// Nombre maximal de lectures de flux de stations en même temps, partagé par
// le titre en cours (now-playing-service.js, ELS-71) et le test des titres
// (titles-check-service.js, ELS-89). Une lecture dure 5 s au plus et lit
// 64 Ko au plus (icy-client.js) : 10 lectures tiennent sans peine dans la
// petite machine gratuite de Render. Chaque service a son propre limiteur :
// les deux plafonds s'additionnent s'ils tournent sur la même machine
// (à régler avec la tâche de chaque nuit, ELS-37 ; ADR-0022).
export const MAX_CONCURRENT_STREAM_READS = 10;

// Fabrique un limiteur. Reçoit le nombre maximal de tâches simultanées.
// Renvoie une fonction run(task) : task est une fonction asynchrone ; run
// la lance dès qu'une place est libre et renvoie (promesse) son résultat,
// ou son erreur.
export function limitConcurrency(max) {
  let running = 0;
  const waiting = []; // fonctions qui réveillent les tâches en attente

  return async function run(task) {
    // Asynchrone : si toutes les places sont prises, on attend qu'une tâche
    // finisse et nous réveille. Boucle plutôt que « if » : une place libérée
    // peut avoir été reprise entre le réveil et notre tour.
    while (running >= max) {
      await new Promise((resolve) => waiting.push(resolve));
    }
    running += 1;
    try {
      return await task();
    } finally {
      // Même si la tâche a échoué, sa place est rendue et la suivante part.
      running -= 1;
      waiting.shift()?.();
    }
  };
}

// Fabrique un limiteur sans file d'attente. Reçoit le nombre maximal de
// tâches simultanées. Renvoie une fonction tryRun(task) : si une place est
// libre, elle lance task et renvoie (promesse) { skipped: false, value },
// value étant le résultat de la tâche, ou rejette avec son erreur ; si
// toutes les places sont prises, elle renvoie tout de suite
// { skipped: true }, sans lancer la tâche. Sert quand attendre serait pire
// que renoncer : l'appelant a une réponse de repli (ADR-0010).
export function limitConcurrencyOrSkip(max) {
  let running = 0;

  return async function tryRun(task) {
    // Pas d'await avant ce test et l'incrément : JavaScript n'exécute qu'un
    // bout de code à la fois, deux appels ne peuvent pas prendre la même place.
    if (running >= max) return { skipped: true };
    running += 1;
    try {
      return { skipped: false, value: await task() };
    } finally {
      running -= 1;
    }
  };
}
