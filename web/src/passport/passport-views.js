// Rôle : la règle qui dit quelle vue du passeport correspond à une adresse
// (refonte Atlas, ELS-97). Le passeport a cinq vues, une seule à la fois :
// Écoute, Passeport, Mes moments, Compte et Connexion. Sur ordinateur, elles
// s'affichent dans la colonne de droite (PassportColumn.jsx) ; sur
// téléphone, dans le tiroir (PassportDrawer.jsx, ELS-110), avec cette même
// règle. La hauteur du tiroir s'en déduit (drawer-heights.js).
//
// La vue n'est pas un état caché du composant : c'est l'adresse. Changer de
// vue, c'est donc naviguer (React Router) : l'adresse se met à jour sans
// recharger la page, et le bouton retour du navigateur revient à la vue
// précédente. Les anciennes adresses (/lieux/:id, /lecteur, /themes…)
// ramènent déjà à /lieux sur ordinateur (desktop-redirects.jsx) : elles
// comptent comme la vue Écoute.
//
// Depuis ELS-104, les cinq vues ont toutes leur rendu Atlas : chacune pose
// elle-même son lien de retour et ses pages claires sur le fond encre de la
// colonne. La liste des vues « déjà converties » (hasAtlasPage) a donc
// disparu avec la dernière, Mes moments.
//
// Fonction pure (sans React ni navigateur) : testée seule
// (passport-views.test.js).

// Le premier segment de l'adresse → la vue. « /compte » dépend de la
// connexion : voir viewForPath.
const VIEW_BY_SEGMENT = {
  // « / » : la vue Écoute. Depuis ELS-101, la route index est dans Layout ;
  // sur ordinateur, la colonne y montre d'abord le passeport fermé, puis,
  // au premier son, « / » renvoie vers /lieux (EntryRoute).
  '': 'listen',
  lieux: 'listen',
  lecteur: 'listen',
  themes: 'listen',
  passeport: 'passport',
  moments: 'moments',
  connexion: 'login',
  inscription: 'login',
}

// Les cinq vues, une fois chacune : celles des adresses, plus le Compte
// (que « /compte » ouvre pour un membre connecté, voir viewForPath).
export const ALL_VIEWS = [...new Set([...Object.values(VIEW_BY_SEGMENT), 'account'])]

// Le nom de chaque vue, tel que la colonne l'annonce au lecteur d'écran
// quand elle change de vue (zone aria-live de PassportColumn.jsx, ELS-107).
// Écrit ici, à côté de la règle des adresses : une seule source.
const VIEW_NAMES = {
  listen: 'Écoute',
  passport: 'Passeport',
  moments: 'Mes moments',
  account: 'Mon compte',
  login: 'Connexion',
}

// Reçoit une vue (ce que renvoie viewForPath, null compris) ; renvoie son
// nom à annoncer, ou « Page introuvable » pour une adresse sans vue.
export function viewName(view) {
  return VIEW_NAMES[view] ?? 'Page introuvable'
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
