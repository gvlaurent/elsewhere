// Rôle : la règle qui dit quelle vue du passeport correspond à une adresse
// (refonte Atlas, ELS-97). Le passeport a cinq vues, une seule à la fois :
// Écoute, Passeport, Mes moments, Compte et Connexion. Sur ordinateur, elles
// s'affichent dans la colonne de droite (PassportColumn.jsx) ; sur
// téléphone, elles s'afficheront dans le tiroir (ELS-110), avec cette même
// règle.
//
// La vue n'est pas un état caché du composant : c'est l'adresse. Changer de
// vue, c'est donc naviguer (React Router) : l'adresse se met à jour sans
// recharger la page, et le bouton retour du navigateur revient à la vue
// précédente. Les anciennes adresses (/lieux/:id, /lecteur, /themes…)
// ramènent déjà à /lieux sur ordinateur (desktop-redirects.jsx) : elles
// comptent comme la vue Écoute.
//
// Fonction pure (sans React ni navigateur) : testée seule
// (passport-views.test.js).

// Le premier segment de l'adresse → la vue. « /compte » dépend de la
// connexion : voir viewForPath.
const VIEW_BY_SEGMENT = {
  // « / » : pour l'instant sans effet, car la route index (l'écran
  // d'entrée, EntryRoute) est hors de Layout et donc de la colonne. Rangé
  // dans Écoute d'avance : quand ELS-101 remplacera l'écran d'entrée, « / »
  // ouvrira l'Écoute, comme le veut le ticket.
  '': 'listen',
  lieux: 'listen',
  lecteur: 'listen',
  themes: 'listen',
  passeport: 'passport',
  moments: 'moments',
  connexion: 'login',
  inscription: 'login',
}

// Reçoit le chemin de l'adresse (« /passeport/NG ») et { isSignedIn } :
// un membre est-il connecté ? Renvoie le nom de la vue ('listen',
// 'passport', 'moments', 'account' ou 'login'), ou null pour une adresse
// qui n'a pas de vue (la page « introuvable »).
export function viewForPath(pathname, { isSignedIn }) {
  // Le premier segment seulement : « /passeport/NG » → « passeport ».
  // Comparaison exacte : « /passeports » ne devient pas « passeport ».
  const segment = pathname.split('/')[1] ?? ''
  if (segment === 'compte') return isSignedIn ? 'account' : 'login'
  return Object.hasOwn(VIEW_BY_SEGMENT, segment) ? VIEW_BY_SEGMENT[segment] : null
}

// Les vues qui ont déjà reçu leur rendu Atlas (refonte ELS-95) : elles
// posent elles-mêmes leurs pages claires sur le fond encre de la colonne,
// et leur propre lien de retour. Les autres reprennent encore un ancien
// écran : la colonne les pose sur une page claire, sous « Retour à
// l'écoute ». Chaque vue convertie s'ajoute ici en une ligne (ELS-104 pour
// Mes moments, ELS-106 pour Connexion) ; quand
// toutes y seront, cette liste et hasAtlasPage disparaîtront.
const ATLAS_PAGE_VIEWS = new Set([
  'listen', // ELS-100
  'account', // ELS-105
  'passport', // ELS-103 (la liste des pays et le détail d'un pays)
])

// Reçoit le nom d'une vue (celui que renvoie viewForPath, ou null).
// Renvoie true si la vue a déjà son rendu Atlas, false sinon.
export function hasAtlasPage(view) {
  return ATLAS_PAGE_VIEWS.has(view)
}
