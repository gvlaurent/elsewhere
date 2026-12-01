// Rôle : la comparaison de la recherche d'un lieu (ELS-92), sur la page
// Lieux du téléphone, et de la recherche au-dessus de la carte de
// l'ordinateur (ELS-99, PlaceSearch.jsx), qui l'étend aux radios. Une seule
// logique pour les deux tailles d'écran. Fonctions pures, sans React ni
// appel à l'API : la liste des lieux est déjà dans le navigateur
// (GET /api/places, avec le nom du pays en français), on la filtre sur
// place à chaque lettre tapée.
//
// Règle : ni les accents, ni les majuscules, ni les espaces en trop ne
// comptent. Chaque mot tapé doit se trouver dans le nom du lieu ou dans le
// nom de son pays : « dak », « senegal » et « dakar senegal » trouvent
// tous Dakar (Sénégal).

// Pourquoi : « Bogotá » et « bogota » doivent se ressembler. Reçoit un
// texte ; renvoie ce texte sans accents et en minuscules.
// normalize('NFD') sépare chaque lettre accentuée en deux : la lettre, puis
// son accent (« á » devient « a » + « ´ »). L'expression \p{Diacritic}
// retire ensuite ces accents seuls. Le « ç » devient « c » de la même façon.
// Les apostrophes courbes (« Côte d’Ivoire » dans les données, celle que
// tape souvent un clavier de téléphone) deviennent l'apostrophe droite :
// les deux claviers trouvent le même pays.
function simplify(text) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .toLowerCase()
}

// Pourquoi : découper ce qu'a tapé l'auditeur en mots, sans les espaces en
// trop. Reçoit le texte du champ ; renvoie la liste des mots simplifiés
// (vide si le champ est vide ou ne contient que des espaces).
function queryWords(query) {
  return simplify(query).split(/\s+/).filter(Boolean)
}

// Pourquoi : le cœur de la comparaison, pour des mots déjà découpés. Reçoit
// un lieu ({ name, countryName }) et la liste des mots simplifiés ; renvoie
// true si chaque mot se trouve dans le nom du lieu ou dans celui du pays.
// Un mot ne court pas d'un nom à l'autre : on cherche dans chacun séparément.
function matchesWords(place, words) {
  return matchesTexts([place.name, place.countryName], words)
}

// Pourquoi : la même règle pour un lieu et pour une radio (ELS-99). Reçoit
// les textes où chercher (noms) et la liste des mots simplifiés ; renvoie
// true si chaque mot se trouve dans l'un de ces textes.
function matchesTexts(texts, words) {
  const simplified = texts.map(simplify)
  return words.every((word) => simplified.some((text) => text.includes(word)))
}

// Pourquoi : dire si un lieu correspond à la recherche. Reçoit un lieu et
// le texte du champ ; renvoie true si chaque mot tapé se trouve dans le nom
// du lieu ou dans celui du pays. Une recherche vide garde le lieu.
export function matchesPlace(place, query) {
  return matchesWords(place, queryWords(query))
}

// Pourquoi : la page filtre toute sa liste à chaque lettre. Reçoit la liste
// des lieux (dans l'ordre de l'API) et le texte du champ ; renvoie les
// lieux qui correspondent, dans le même ordre. La recherche est découpée
// en mots une seule fois, pas une fois par lieu. Champ vide : la même
// liste, sans copie, pour ne rien recalculer.
export function filterPlaces(places, query) {
  const words = queryWords(query)
  if (words.length === 0) return places
  return places.filter((place) => matchesWords(place, words))
}

// Le nombre de lettres à taper avant de proposer des suggestions (ELS-99) :
// une seule lettre trouverait presque toutes les villes.
const MIN_SEARCH_LETTERS = 2

// Le nombre de suggestions de chaque sorte : une liste courte, qui tient
// sous le champ sans défiler.
const MAX_SUGGESTIONS_PER_KIND = 5

// Pourquoi : la recherche de l'ordinateur ne propose rien avant 2 lettres.
// Reçoit le texte du champ ; renvoie true s'il compte au moins 2 lettres,
// espaces non comptés.
export function isSearchable(query) {
  return queryWords(query).join('').length >= MIN_SEARCH_LETTERS
}

// Pourquoi : trouver une radio par son nom, ou par sa ville et son pays
// (« lagos » montre les radios de Lagos). Reçoit les tableaux du direct
// déjà lus ([{ place, stations }]) et le texte du champ ; renvoie
// [{ place, station }], dans l'ordre des tableaux puis des radios. Une
// recherche vide ne trouve aucune radio.
export function filterStations(boards, query) {
  const words = queryWords(query)
  if (words.length === 0) return []
  return boards.flatMap(({ place, stations }) =>
    stations
      .filter((station) => matchesTexts([station.name, place.name, place.countryName], words))
      .map((station) => ({ place, station })),
  )
}

// Pourquoi : la liste de suggestions de la recherche de l'ordinateur
// (ELS-99). Reçoit les lieux visibles sur la carte, les tableaux du direct
// déjà lus et le texte du champ. Renvoie, à partir de 2 lettres, au plus 5
// villes puis au plus 5 radios : { key, kind: 'place', place } ou
// { key, kind: 'station', place, station }. Les villes viennent d'abord :
// les radios arrivent plus tard (lecture d'avance), et s'ajoutent après
// elles sans faire bouger la liste. key est stable d'une frappe à l'autre :
// la suggestion active est suivie par elle.
export function buildSuggestions(places, boards, query) {
  if (!isSearchable(query)) return []
  const placeItems = filterPlaces(places, query)
    .slice(0, MAX_SUGGESTIONS_PER_KIND)
    .map((place) => ({ key: `place-${place.id}`, kind: 'place', place }))
  const stationItems = filterStations(boards, query)
    .slice(0, MAX_SUGGESTIONS_PER_KIND)
    .map(({ place, station }) => ({ key: `station-${station.id}`, kind: 'station', place, station }))
  return [...placeItems, ...stationItems]
}
