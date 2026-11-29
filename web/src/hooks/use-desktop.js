// Rôle : dire à un écran s'il s'affiche dans la version ordinateur
// (ELS-80, ADR-0017). Le critère est la largeur, exactement celle du CSS
// qui fait passer la barre d'onglets en menu latéral (index.css, bloc
// « Version ordinateur », ADR-0016) : 64rem, soit 1024 px avec la taille de
// texte par défaut. En rem, il suit le zoom du navigateur : à 200 %, un
// écran de 1280 px reçoit la version téléphone, partout à la fois.
//
// Ce que la largeur décide en JavaScript (le CSS ne le peut pas) : la page
// des lieux avec la carte cliquable et les menus, l'écran d'entrée à
// chaque visite, le bandeau de lecture (PlayerBar, à la place du
// mini-lecteur), les renvois de /lieux/:id et /lecteur vers /lieux
// (desktop-redirects.jsx, ELS-86), ceux de /themes et /themes/:slug vers
// /lieux (même fichier, ELS-87) et l'onglet Thèmes retiré du menu
// (TabBar, ELS-87).
import { useMediaQuery } from './use-media-query.js'

export const DESKTOP_QUERY = '(min-width: 64rem)'

// Ne reçoit rien ; renvoie true au-delà de 64rem de large, false en
// dessous (ou si le navigateur ne sait pas répondre : on suppose alors un
// téléphone, la version la plus simple). Suit un changement de largeur.
export function useDesktop() {
  return useMediaQuery(DESKTOP_QUERY)
}
