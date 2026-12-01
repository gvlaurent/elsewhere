// Rôle : la « liste d'entrée » du lecteur (ELS-25, F3). Ce sont les
// stations de l'écran d'où l'on a lancé la lecture : le tableau d'un lieu
// ou la page d'un thème. « Radio suivante » ne prend que dans cette liste,
// jamais une station venue d'ailleurs (ADR-0011).
//
// Une liste d'entrée a la forme :
// { kind: 'place' | 'theme', id (lieu seulement), name, path, stations,
//   themeSlug }
// - themeSlug : le thème d'entrée d'un moment gardé, sous une seule forme.
//   Pour un thème, son slug (ELS-26). Pour un lieu, le thème choisi dans
//   le filtre de la page Lieux sur ordinateur au lancement de la radio, ou
//   null (ELS-87, ADR-0021) ;
// - path : l'écran d'où l'on vient, pour le lien « ← Dakar » du lecteur ;
// - stations : [{ id, name, streamUrl, placeId, placeName, countryCode,
//   countryName, timezone }], ce dont le lecteur a besoin pour jouer,
//   afficher l'heure locale et le drapeau du pays (ELS-78). placeId sert à
//   savoir quelle ville vient d'être tamponnée sur la carte (ELS-100) ; il
//   vaut null quand l'API ne le donne pas (page d'un thème).

// Fabrique la liste d'entrée d'un lieu. Reçoit le lieu ({ id, name,
// countryCode, countryName, timezone }), ses stations telles que les
// renvoie l'API (sans lieu : il est le même pour toutes) et, en option, le
// slug du thème du filtre (ELS-87 : page Lieux de l'ordinateur ; null
// ailleurs). Renvoie la liste d'entrée.
export function placeEntry(place, stations, themeSlug = null) {
  return {
    kind: 'place',
    themeSlug,
    id: place.id,
    name: place.name,
    path: `/lieux/${place.id}`,
    stations: stations.map(({ id, name, streamUrl }) => ({
      id,
      name,
      streamUrl,
      placeId: place.id,
      placeName: place.name,
      countryCode: place.countryCode,
      countryName: place.countryName,
      timezone: place.timezone,
    })),
  }
}

// Fabrique la liste d'entrée d'un thème. Reçoit le thème ({ slug, name })
// et ses stations telles que les renvoie l'API (chacune avec son lieu et
// son fuseau). Renvoie la liste d'entrée ; son themeSlug servira à
// « Garder ce moment » (thème d'entrée du moment, ELS-26).
export function themeEntry(theme, stations) {
  return {
    kind: 'theme',
    themeSlug: theme.slug,
    name: theme.name,
    path: `/themes/${theme.slug}`,
    stations: stations.map(({ id, name, streamUrl, placeName, countryCode, countryName, timezone }) => ({
      id,
      name,
      streamUrl,
      // La route d'un thème ne donne pas l'identifiant du lieu : on ne le
      // devine pas.
      placeId: null,
      placeName,
      countryCode,
      countryName,
      timezone,
    })),
  }
}

// Donne la radio suivante. Reçoit les stations de la liste d'entrée et
// l'identifiant de la station en cours. Renvoie la station qui suit, en
// revenant au début après la dernière, ou null s'il n'y a aucune autre
// station à proposer.
export function nextStation(stations, currentId) {
  if (stations.length === 0) return null
  const index = stations.findIndex((station) => station.id === currentId)
  // Station absente de la liste (cas qui ne devrait pas arriver) : on
  // repart du début de la liste, sans jamais aller chercher ailleurs.
  if (index === -1) return stations[0]
  if (stations.length === 1) return null
  return stations[(index + 1) % stations.length]
}
