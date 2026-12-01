// Rôle : le bouton rond de l'en-tête du passeport (ELS-97, ELS-105), en
// haut à droite de la colonne de l'ordinateur et du tiroir du téléphone
// (ELS-110). Sorti de PassportColumn.jsx par ELS-110 pour servir aux deux
// conteneurs.
//
// C'est un lien (il change d'adresse), dessiné comme un bouton : vers le
// compte avec l'initiale de l'e-mail si l'on est connecté, vers la
// connexion avec une silhouette sinon. L'API ne connaît pas de prénom (un
// membre, c'est un e-mail), et on n'en invente pas.
import { Link } from 'react-router'
import { Icon } from './Icon.jsx'

// Reçoit le membre connecté (ou null) et isSignedIn ; isCurrent : true
// quand la vue Compte est ouverte ; from : la vue de départ, transmise à la
// connexion pour y revenir après le succès (ELS-106). Renvoie le lien.
export function PassportAccountButton({ user, isSignedIn, isCurrent, from }) {
  const initial = user?.email?.charAt(0).toUpperCase()
  return (
    <Link
      to={isSignedIn ? '/compte' : '/connexion'}
      state={isSignedIn ? undefined : { from }}
      className="passport-column__account"
      aria-label={isSignedIn ? 'Mon compte' : 'Me connecter'}
      // aria-current="page" dit au lecteur d'écran « page actuelle », et
      // index.css y accroche l'anneau rose : un seul repère pour les deux.
      aria-current={isCurrent ? 'page' : undefined}
    >
      {/* L'initiale est décorative : le nom du lien est dans aria-label. */}
      {initial ? <span aria-hidden="true">{initial}</span> : <Icon name="user" size={22} />}
    </Link>
  )
}
