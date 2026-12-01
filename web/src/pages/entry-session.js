// Rôle : la règle d'affichage de l'écran d'entrée (ELS-78, ADR-0015 ;
// ELS-80, ADR-0017 ; ELS-101, ADR-0026 §9). L'entrée n'est pas la même
// selon la largeur : sur téléphone, l'antenne en pixel art du prototype
// (EntryPage.jsx) ; sur ordinateur (64rem de large et plus, useDesktop),
// depuis ELS-101, le passeport fermé (ClosedPassport.jsx), à côté de la
// carte. La règle, elle, est commune : l'entrée ne s'affiche que quand on
// ouvre Elsewhere par « / », jamais sur un lien direct (/lieux/3,
// /passeport…), jamais quand on revient à « / » depuis un autre écran
// (retour d'une connexion, par exemple). Sur téléphone, une seule fois par
// séance ; sur ordinateur, à chaque ouverture par « / », choix de Gabriel
// (ELS-80).
//
// « Séance » = l'onglet du navigateur : sessionStorage est vidé quand on
// ferme l'onglet, et n'est pas partagé avec les autres onglets.

const ENTRY_SEEN_KEY = 'elsewhere.entrySeen'

// React Router donne la clé « default » à la toute première adresse de
// l'application, celle que le navigateur a chargée. Toute adresse atteinte
// ensuite, par un lien ou par le code, reçoit une clé tirée au hasard.
const FIRST_LOCATION_KEY = 'default'

// Dit s'il faut montrer l'écran d'entrée. Reçoit la clé de l'adresse
// actuelle (useLocation().key) et { isDesktop } : true dans la version
// ordinateur (useDesktop), lue une seule fois, à l'arrivée sur « / ».
// Renvoie un booléen. Appelée seulement pour l'adresse « / » (App.jsx).
export function shouldShowEntry(locationKey, { isDesktop = false } = {}) {
  if (locationKey !== FIRST_LOCATION_KEY) return false
  // Sur ordinateur, l'écran est montré à chaque ouverture : la séance n'est
  // pas consultée. Il reste noté vu (markEntrySeen) : si la fenêtre passe
  // ensuite en largeur de téléphone, il ne revient pas dans la séance.
  if (isDesktop) return true
  return !hasSeenEntry()
}

// Retient, pour cet onglet, que l'écran d'entrée a été montré. Ne reçoit
// rien ; ne renvoie rien.
export function markEntrySeen() {
  try {
    sessionStorage.setItem(ENTRY_SEEN_KEY, '1')
  } catch {
    // Contournement : un navigateur qui refuse le stockage (navigation
    // privée stricte) lève une erreur. L'écran se remontrera alors à la
    // prochaine ouverture par « / » : c'est sans gravité.
  }
}

// Lit si l'écran d'entrée a déjà été montré dans cet onglet. Renvoie un
// booléen ; false si le stockage est refusé.
function hasSeenEntry() {
  try {
    return sessionStorage.getItem(ENTRY_SEEN_KEY) === '1'
  } catch {
    return false
  }
}
