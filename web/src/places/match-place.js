// Rôle : la comparaison de la recherche d'un lieu (ELS-92), sur la page
// Lieux du téléphone. Fonctions pures, sans React ni appel à l'API : la
// liste des lieux est déjà dans le navigateur (GET /api/places, avec le
// nom du pays en français), on la filtre sur place à chaque lettre tapée.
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

// Pourquoi : dire si un lieu correspond à la recherche. Reçoit un lieu
// ({ name, countryName }) et le texte du champ ; renvoie true si chaque mot
// se trouve dans le nom du lieu ou dans celui du pays. Une recherche vide
// garde le lieu. Un mot ne court pas d'un nom à l'autre : on cherche dans
// chacun séparément.
export function matchesPlace(place, query) {
  const name = simplify(place.name)
  const country = simplify(place.countryName)
  return queryWords(query).every((word) => name.includes(word) || country.includes(word))
}

// Pourquoi : la page filtre toute sa liste à chaque lettre. Reçoit la liste
// des lieux (dans l'ordre de l'API) et le texte du champ ; renvoie les
// lieux qui correspondent, dans le même ordre. Champ vide : la même liste,
// sans copie, pour ne rien recalculer.
export function filterPlaces(places, query) {
  if (queryWords(query).length === 0) return places
  return places.filter((place) => matchesPlace(place, query))
}
