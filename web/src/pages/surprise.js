// Rôle : le tirage au hasard de « Surprends-moi », sur la page des lieux de
// la version ordinateur (ELS-80, ADR-0017) : un lieu qui a des radios en
// direct, puis une de ses radios. Fonctions pures, sans React : la fonction
// de hasard est reçue en paramètre (Math.random dans l'application, une
// fonction simulée dans les tests), donc chaque tirage se vérifie.

// Tire un élément d'une liste. Reçoit la liste et random, une fonction qui
// renvoie un nombre de 0 (compris) à 1 (exclu), comme Math.random. Renvoie
// l'élément tiré, ou null si la liste est vide.
export function pickAtRandom(items, random) {
  if (items.length === 0) return null
  // Math.min : une fonction simulée qui renverrait 1 donnerait un indice
  // hors de la liste ; on reste sur le dernier élément.
  const index = Math.min(Math.floor(random() * items.length), items.length - 1)
  return items[index]
}

// Les lieux candidats : ceux qui ont au moins une radio en direct. Reçoit
// les lieux de GET /api/places ; renvoie ceux dont stationCount est
// positif. (L'API ne renvoie déjà que ceux-là ; on ne s'y fie pas pour un
// tirage qui lance le son.)
export function surprisePlaces(places) {
  return places.filter((place) => place.stationCount > 0)
}
