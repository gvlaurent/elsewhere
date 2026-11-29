// Rôle : la barre d'onglets en bas de l'écran (composant « Barre d'onglets »
// des maquettes). Lieux, Thèmes, Passeport et Compte, dans l'ordre des
// maquettes. Sur ordinateur (ELS-79, ADR-0016), la même barre devient le
// menu latéral, par le CSS seulement : mêmes liens, mêmes icônes, même
// ordre, précédés du logo et du nom Elsewhere. Seule exception, depuis
// ELS-87 (ADR-0021) : sur ordinateur, l'onglet Thèmes disparaît, car le
// filtre « Thème » de la page Lieux le remplace.
import { NavLink } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { useDesktop } from '../hooks/use-desktop.js'
import { Icon } from './Icon.jsx'
import { WaveLogo } from './PixelArt.jsx'

// Ne reçoit rien. Renvoie la navigation principale. L'onglet Compte mène au
// compte du membre connecté, ou à la connexion s'il n'y a personne. Si l'API
// n'a pas pu dire qui est connecté (ELS-69), il mène au compte, qui affiche
// le message et « Réessayer » : on ne renvoie pas un membre vers la connexion.
export function TabBar() {
  const { user, loadError } = useAuth()
  const isDesktop = useDesktop()
  const allTabs = [
    // L'onglet Lieux reste actif dans le tableau d'un lieu (/lieux/3),
    // comme sur la maquette 02 : il ne demande pas une adresse exacte.
    { to: '/lieux', label: 'Lieux', icon: 'pin', end: false },
    // De même, Thèmes reste actif sur la page d'un thème (/themes/highlife).
    // desktopHidden : onglet absent sur ordinateur (ELS-87, ADR-0021), où
    // le filtre « Thème » de la page Lieux le remplace et où /themes ramène
    // à /lieux (desktop-redirects.jsx).
    { to: '/themes', label: 'Thèmes', icon: 'music', end: false, desktopHidden: true },
    // Passeport reste actif dans un pays (/passeport/NG). Sans compte, il
    // mène quand même à l'écran, qui invite à se connecter.
    { to: '/passeport', label: 'Passeport', icon: 'book', end: false },
    { to: user || loadError ? '/compte' : '/connexion', label: 'Compte', icon: 'user', end: true },
  ]
  // Sur ordinateur, on retire les onglets marqués desktopHidden.
  const tabs = isDesktop ? allTabs.filter((tab) => !tab.desktopHidden) : allTabs

  return (
    <nav className="tab-bar" aria-label="Navigation principale">
      {/* Le logo et le nom, en tête du menu latéral de l'ordinateur. Sur
          téléphone, ils sont cachés (display: none, donc tus aussi par le
          lecteur d'écran) : l'écran des lieux les montre déjà. */}
      <p className="tab-bar__brand">
        <WaveLogo />
        Elsewhere
      </p>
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
