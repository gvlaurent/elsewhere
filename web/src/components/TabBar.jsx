// Rôle : la barre d'onglets en bas de l'écran (composant « Barre d'onglets »
// des maquettes). Lieux, Thèmes et Compte sont disponibles ; le passeport
// s'y ajoutera avec son écran.
import { NavLink } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { Icon } from './Icon.jsx'

// Ne reçoit rien. Renvoie la navigation principale. L'onglet Compte mène au
// compte du membre connecté, ou à la connexion s'il n'y a personne.
export function TabBar() {
  const { user } = useAuth()
  const tabs = [
    // end : « Lieux » n'est actif que sur l'accueil lui-même. Sans end,
    // « Thèmes » reste actif sur la page d'un thème (/themes/highlife).
    { to: '/', label: 'Lieux', icon: 'pin', end: true },
    { to: '/themes', label: 'Thèmes', icon: 'music' },
    { to: user ? '/compte' : '/connexion', label: 'Compte', icon: 'user', end: true },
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
