// Rôle : la règle « Cette semaine, N villes » de la vue Passeport (ELS-103,
// refonte Atlas). À partir des moments du membre (GET /api/moments, déjà
// du plus récent au plus ancien), elle garde ceux des 7 derniers jours et
// en fait un tampon par ville. Aucune nouvelle table ni route : les
// tampons sont lus dans l'historique existant (ELS-20).
//
// « Cette semaine » = les 7 derniers jours glissants : un moment compte si
// l'instant où il a été gardé (keptAt, en UTC) date d'au plus 7 × 24
// heures (la borne est comprise). Ce n'est pas la semaine du calendrier
// (lundi → dimanche) : le lundi matin, la vue ne se viderait pas d'un coup.
//
// Un moment daté dans le futur compte aussi. Cela arrive quand l'horloge
// de l'appareil retarde sur celle du serveur, qui date les moments
// (keptAt). C'est sans risque : la date vient du serveur, jamais du
// navigateur, et un tel moment est forcément tout récent.
//
// Depuis ELS-116, la même règle sert aussi sous la vue Écoute : un moment
// tout juste tamponné y apparaît aussitôt (withJustKept), sans attendre la
// relecture de GET /api/moments.
//
// Fonctions pures (sans React ni navigateur, « maintenant » est reçu) :
// testées seules (week-stamps.test.js).

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000

// La clé d'une ville : le code du pays et le nom, « SN:Dakar ». Le pays
// sépare deux villes de même nom (Santiago du Chili et d'Espagne). Elle
// sert aussi de clé au dessin du tampon (stamp-style.js) : une ville garde
// le même tampon, quel que soit le moment qui l'a fait entrer. C'est la
// seule clé de ville de l'interface (ELS-116) : la carte s'en sert aussi
// pour ses villes déjà tamponnées (map/use-stamped-places.js). Le
// séparateur « : » ne doit pas changer, sinon le dessin des tampons
// changerait.
// Limite connue : un moment ne garde pas l'identifiant de son lieu,
// seulement une copie de son nom et de son pays (docs/donnees.md). Deux
// lieux du même nom dans le même pays auraient donc la même clé ; cela
// n'arrive pas avec une capitale par pays (ADR-0019).
export function cityKey(countryCode, placeName) {
  return `${countryCode}:${placeName}`
}

// Retrouve un lieu de la carte à partir du pays et du nom d'une ville. Sorti
// de WeekStamps.jsx par ELS-104 : les lignes de Mes moments s'en servent
// aussi. Reçoit la liste des lieux (GET /api/places), le code du pays et le
// nom. Renvoie le lieu, ou null s'il n'est pas sur la carte.
// Limites connues, assumées (un moment ne garde pas l'identifiant de son
// lieu, seulement des copies de son nom et de son pays) :
// - deux lieux du même nom dans un même pays : le premier de la liste
//   gagne (aucun cas aujourd'hui : un lieu par capitale, ADR-0019) ;
// - ville renommée depuis le moment, ou sans radio en direct (l'API ne
//   liste que les lieux qui en ont) : null.
export function findCityPlace(places, countryCode, placeName) {
  return places.find((place) => place.countryCode === countryCode && place.name === placeName) ?? null
}

// Reçoit les moments du membre (du plus récent au plus ancien, comme
// l'API les renvoie) et l'instant présent en millisecondes. Renvoie les
// tampons de la semaine, de la ville la plus récente à la plus ancienne :
// [{ key, placeName, countryCode, countryName, localTime, momentId }], où
// localTime est l'heure sur place du moment le plus récent dans cette
// ville.
export function weekStamps(moments, now) {
  const since = now - WEEK_MS
  const stamps = new Map()
  for (const moment of moments) {
    const keptAt = Date.parse(moment.keptAt)
    // Date illisible : on ne devine pas, le moment ne compte pas.
    if (Number.isNaN(keptAt) || keptAt < since) continue
    const key = cityKey(moment.countryCode, moment.placeName)
    // Le premier moment vu d'une ville est son plus récent (ordre de l'API).
    if (stamps.has(key)) continue
    stamps.set(key, {
      key,
      placeName: moment.placeName,
      countryCode: moment.countryCode,
      countryName: moment.countryName,
      localTime: moment.localTime,
      momentId: moment.id,
    })
  }
  return [...stamps.values()]
}

// Place en tête le tampon du moment tout juste gardé (« Tamponner ce
// moment », ELS-116), sans attendre que la relecture de GET /api/moments
// le renvoie. Reçoit les tampons (ceux de weekStamps) et le moment tel que
// « Garder ce moment » l'a noté au toucher ({ placeName, countryCode,
// localTime… }, use-keep-moment.js), ou null. Renvoie les tampons :
// - la même liste si rien n'est à ajouter (aucun moment, moment sans ville
//   ni pays, ou ville déjà en tête parce que la relecture l'a donnée) ;
// - sinon, une nouvelle liste, la ville en tête et retirée de plus bas.
// L'heure sur place est celle notée au toucher ; la relecture la remplace
// par celle du serveur.
export function withJustKept(stamps, kept) {
  // Jamais de ville inventée : sans nom ou sans pays, rien n'est ajouté.
  if (!kept?.placeName || !kept.countryCode) return stamps
  const key = cityKey(kept.countryCode, kept.placeName)
  if (stamps[0]?.key === key) return stamps
  const stamp = {
    key,
    placeName: kept.placeName,
    countryCode: kept.countryCode,
    // Le nom du pays n'est pas noté au toucher : il n'est pas affiché sur
    // un tampon, on ne le devine pas.
    countryName: null,
    localTime: kept.localTime ?? null,
    // Pas encore d'identifiant : le serveur le donne à la relecture.
    momentId: null,
  }
  return [stamp, ...stamps.filter((other) => other.key !== key)]
}
