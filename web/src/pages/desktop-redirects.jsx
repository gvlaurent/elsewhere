// Rôle : les adresses qui n'ont plus d'écran sur ordinateur (ELS-86 et
// ELS-87, ADR-0021). Sur ordinateur, on choisit un thème, un lieu et une
// radio sur la carte, et la vue Écoute de la colonne passeport (ELS-97)
// porte tout le lecteur. Une adresse ouverte directement (favori, lien partagé)
// ramène donc à /lieux, au lieu d'une page blanche :
// - /lieux/:id ramène à /lieux avec ce lieu choisi sur la carte ;
// - /lecteur ramène à /lieux ;
// - /themes ramène à /lieux, et /themes/:slug à /lieux avec ce thème
//   choisi dans le filtre des thèmes (ELS-87 ; les puces au-dessus de la
//   carte depuis ELS-99).
// Sur téléphone, l'écran d'origine s'affiche, sauf pour /lecteur : depuis
// ELS-110, le lecteur est la vue Écoute du tiroir du passeport, et
// /lecteur ramène à /lieux avec le tiroir ouvert à mi-hauteur. La largeur
// est suivie (useDesktop) : si la fenêtre passe de téléphone à ordinateur
// sur l'une de ces adresses, le même renvoi s'applique.
import { Navigate, useParams } from 'react-router'
import { isThemeSlug } from '../api/themes-api.js'
import { useDesktop } from '../hooks/use-desktop.js'
import { PlaceBoardPage } from './PlaceBoardPage.jsx'
import { ThemePage } from './ThemePage.jsx'
import { ThemesPage } from './ThemesPage.jsx'

// /lieux/:id. Ne reçoit rien (l'identifiant vient de l'adresse). Sur
// ordinateur, renvoie un renvoi vers /lieux qui porte le lieu à choisir
// dans l'état de navigation (state.placeId, lu par PlacesDesktop) ; sur
// téléphone, le tableau du direct du lieu.
export function PlaceBoardRoute() {
  const isDesktop = useDesktop()
  const { id } = useParams()
  if (!isDesktop) return <PlaceBoardPage />
  // Sécurité : l'identifiant vient de la barre d'adresse. Seuls des
  // chiffres sont transmis ; sinon, /lieux sans lieu choisi. PlacesDesktop
  // vérifie en plus que le lieu est dans la liste chargée.
  const state = /^\d+$/.test(id) ? { placeId: Number(id) } : null
  // replace : le retour arrière ne ramène pas à l'adresse qui renvoie.
  return <Navigate to="/lieux" replace state={state} />
}

// /lecteur. Ne reçoit rien. Renvoie un renvoi vers /lieux : sur
// ordinateur, la vue Écoute de la colonne ; sur téléphone, la même vue
// dans le tiroir, à mi-hauteur (state.drawer, ELS-110, ADR-0030). replace :
// le retour arrière ne ramène pas à l'adresse qui renvoie. Le renvoi
// arrive avant tout écran : seul KeepMomentProvider, toujours monté dans
// la coquille, envoie un moment en attente, une seule fois.
export function PlayerRoute() {
  const isDesktop = useDesktop()
  return <Navigate to="/lieux" replace state={isDesktop ? null : { drawer: 'half' }} />
}

// /themes. Ne reçoit rien. Sur ordinateur, renvoie un renvoi vers /lieux,
// où les puces de thèmes remplacent la liste des thèmes (ELS-87, ELS-99) ; sur
// téléphone, la liste des thèmes.
export function ThemesRoute() {
  const isDesktop = useDesktop()
  if (!isDesktop) return <ThemesPage />
  return <Navigate to="/lieux" replace />
}

// /themes/:slug. Ne reçoit rien (le slug vient de l'adresse). Sur
// ordinateur, renvoie un renvoi vers /lieux qui porte le thème à choisir
// dans l'état de navigation (state.themeSlug, lu par PlacesDesktop) ; sur
// téléphone, la page du thème.
export function ThemeRoute() {
  const isDesktop = useDesktop()
  const { slug } = useParams()
  if (!isDesktop) return <ThemePage />
  // Sécurité : le slug vient de la barre d'adresse. Seule une forme de slug
  // est transmise (isThemeSlug, themes-api.js) ; PlacesDesktop vérifie en plus qu'il est dans la liste
  // des thèmes de l'API.
  const state = isThemeSlug(slug) ? { themeSlug: slug } : null
  return <Navigate to="/lieux" replace state={state} />
}

