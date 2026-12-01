// Rôle : la règle qui dit où revenir après une connexion ou une
// inscription réussie dans la colonne passeport (ELS-106, refonte Atlas).
//
// Le lien qui ouvre la vue Connexion (le bouton rond de PassportColumn.jsx,
// /compte sans compte) glisse dans l'état de navigation de React Router
// la vue de départ : { from: '/passeport' }. Cet état n'est pas dans
// l'adresse : on ne peut pas le fabriquer avec un lien envoyé par un tiers.
// On le vérifie quand même (défense en profondeur) : seule une adresse
// interne à Elsewhere est suivie, jamais un autre site.
//
// Fonction pure (sans React ni navigateur) : testée seule (return-to.test.js).

// La vue Écoute : le retour par défaut (ticket ELS-106).
const LISTEN_PATH = '/lieux'

// Les adresses de la vue Connexion elle-même : y revenir tournerait en rond.
const SIGN_IN_PATHS = ['/connexion', '/inscription']

// Reçoit la vue de départ lue dans l'état de navigation (n'importe quelle
// valeur : l'historique du navigateur peut contenir autre chose). Renvoie
// l'adresse où aller : la vue de départ si c'est une adresse interne, sinon
// la vue Écoute.
export function returnPathAfterSignIn(from) {
  if (typeof from !== 'string') return LISTEN_PATH
  // Sécurité : une adresse interne commence par un seul « / ». « //site »
  // et « /\site » seraient lus par le navigateur comme un autre site.
  if (!from.startsWith('/') || from.startsWith('//') || from.startsWith('/\\')) return LISTEN_PATH
  const pathname = from.split(/[?#]/)[0]
  if (SIGN_IN_PATHS.includes(pathname)) return LISTEN_PATH
  return from
}
