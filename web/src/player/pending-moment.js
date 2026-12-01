// Rôle : le « moment en attente » de « Garder ce moment » sans compte
// (ELS-26, F5, maquette 08). Quand un visiteur touche « Garder ce
// moment », on note le moment ici, le temps qu'il crée son compte ou se
// connecte ; l'écran du lecteur l'envoie ensuite à l'API, sans ressaisie,
// puis l'efface (ADR-0011).
//
// Pourquoi sessionStorage : il survit au passage d'un écran à l'autre et à
// un rechargement de la page, mais disparaît quand on ferme l'onglet. Un
// moment oublié ne reste donc pas des jours sur l'appareil. Il ne contient
// rien de secret : une station, un thème, un titre.

const STORAGE_KEY = 'elsewhere.pendingMoment'

// Garde le moment en attente. Reçoit { stationId, stationName, placeId,
// placeName, countryCode, localTime, themeSlug, seenTitle }. countryCode et
// localTime (l'heure sur place au toucher, ELS-103) ne servent qu'au tampon
// du visiteur dans la vue Passeport : l'API ne les reçoit jamais
// (keepMoment n'envoie que stationId, themeSlug et seenTitle), et le
// serveur calcule lui-même l'heure du moment gardé. Renvoie true si c'est fait, false si le
// navigateur refuse le stockage (certaines navigations privées).
export function savePendingMoment(moment) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(moment))
    return true
  } catch {
    return false
  }
}

// Relit le moment en attente. Ne reçoit rien. Renvoie le moment, ou null
// s'il n'y en a pas ou si son contenu n'est pas valable.
export function readPendingMoment() {
  let saved
  try {
    saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY))
  } catch {
    // JSON abîmé, ou stockage refusé par le navigateur.
    return null
  }
  // Sécurité : le stockage peut être modifié à la main. On ne garde qu'un
  // contenu de la bonne forme ; l'API revérifie tout de toute façon.
  if (!saved || !Number.isInteger(saved.stationId) || saved.stationId <= 0) return null
  return {
    stationId: saved.stationId,
    stationName: textOrNull(saved.stationName),
    // Le lieu (ELS-100), pour la ville tamponnée sur la carte : un entier
    // positif, sinon null.
    placeId: Number.isInteger(saved.placeId) && saved.placeId > 0 ? saved.placeId : null,
    placeName: textOrNull(saved.placeName),
    // Le pays et l'heure sur place (ELS-103) : seulement de la bonne forme,
    // sinon null. Le code devient une adresse de drapeau : jamais « ../x ».
    countryCode: typeof saved.countryCode === 'string' && /^[A-Z]{2}$/.test(saved.countryCode) ? saved.countryCode : null,
    localTime:
      typeof saved.localTime === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(saved.localTime)
        ? saved.localTime
        : null,
    themeSlug: textOrNull(saved.themeSlug),
    seenTitle: textOrNull(saved.seenTitle),
  }
}

// Efface le moment en attente, une fois envoyé. Ne reçoit rien.
export function clearPendingMoment() {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Stockage refusé : il n'y avait rien à effacer.
  }
}

// Renvoie la valeur si c'est du texte, sinon null.
function textOrNull(value) {
  return typeof value === 'string' ? value : null
}

// Nom court d'un moment, pour les messages : « Cool FM, Lagos ». Reçoit le
// moment ; renvoie le texte.
export function describeMoment(moment) {
  return [moment.stationName, moment.placeName].filter(Boolean).join(', ')
}
