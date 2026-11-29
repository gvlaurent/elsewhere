// Rôle : les deux adresses qui n'ont plus d'écran sur ordinateur (ELS-86,
// ADR-0021). Sur ordinateur, la page Lieux est l'écran unique : on y
// choisit un thème, un lieu et une radio, et le bandeau de lecture porte
// tout le lecteur. Une adresse ouverte directement (favori, lien partagé)
// ramène donc à /lieux, au lieu d'une page blanche :
// - /lieux/:id ramène à /lieux avec ce lieu choisi dans le menu « Lieu » ;
// - /lecteur ramène à /lieux.
// Sur téléphone, rien ne change : l'écran d'origine s'affiche. La largeur
// est suivie (useDesktop) : si la fenêtre passe de téléphone à ordinateur
// sur l'une de ces adresses, le même renvoi s'applique.
import { Navigate, useParams } from 'react-router'
import { useDesktop } from '../hooks/use-desktop.js'
import { PlaceBoardPage } from './PlaceBoardPage.jsx'
import { PlayerPage } from './PlayerPage.jsx'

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

// /lecteur. Ne reçoit rien. Sur ordinateur, renvoie un renvoi vers
// /lieux ; sur téléphone, l'écran Lecteur. Le renvoi arrive avant que
// l'écran Lecteur ne s'affiche : seul le bandeau de lecture envoie alors
// un moment en attente (useKeepMoment), jamais les deux.
export function PlayerRoute() {
  const isDesktop = useDesktop()
  if (!isDesktop) return <PlayerPage />
  return <Navigate to="/lieux" replace />
}
