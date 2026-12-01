// Rôle : la barre d'onglets en bas de l'écran du téléphone (composant
// « Barre d'onglets » des maquettes). Lieux, Thèmes, Passeport et Compte,
// dans l'ordre des maquettes. Depuis la refonte Atlas (ELS-97), elle n'est
// plus affichée sur ordinateur, où la colonne passeport la remplace
// (Layout.jsx) ; le tiroir du téléphone la remplacera à son tour (ELS-110).
import { NavLink } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { Icon } from './Icon.jsx'

// Ne reçoit rien. Renvoie la navigation principale. L'onglet Compte mène au
// compte du membre connecté, ou à la connexion s'il n'y a personne. Si l'API
// n'a pas pu dire qui est connecté (ELS-69), il mène au compte, qui affiche
// le message et « Réessayer » : on ne renvoie pas un membre vers la connexion.
export function TabBar() {
  const { user, loadError } = useAuth()
  const tabs = [
    // L'onglet Lieux reste actif dans le tableau d'un lieu (/lieux/3),
    // comme sur la maquette 02 : il ne demande pas une adresse exacte.
    { to: '/lieux', label: 'Lieux', icon: 'pin', end: false },
    // De même, Thèmes reste actif sur la page d'un thème (/themes/highlife).
    { to: '/themes', label: 'Thèmes', icon: 'music', end: false },
    // Passeport reste actif dans un pays (/passeport/NG). Sans compte, il
    // mène quand même à l'écran, qui invite à se connecter.
    { to: '/passeport', label: 'Passeport', icon: 'book', end: false },
    { to: user || loadError ? '/compte' : '/connexion', label: 'Compte', icon: 'user', end: true },
  ]

  return (
    <nav className="tab-bar" aria-label="Navigation principale">
      <ul>
        {tabs.map((tab) => (
          <li key={tab.label}>
            {/* NavLink ajoute aria-current="page" sur l'onglet de l'écran
                affiché : le lecteur d'écran annonce « page actuelle ». */}
            <NavLink to={tab.to} end={tab.end} className="tab">
              <Icon name={tab.icon} size={24} />
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
