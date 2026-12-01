// Rôle : dire à un écran s'il s'affiche dans la version ordinateur
// (ELS-80, ADR-0017). Le critère est la largeur : 64rem, soit 1024 px avec
// la taille de texte par défaut (le point de rupture d'ADR-0016). En rem,
// il suit le zoom du navigateur : à 200 %, un écran de 1280 px reçoit la
// version téléphone, partout à la fois.
//
// Ce que la largeur décide en JavaScript (le CSS ne le peut pas) : la
// coquille Atlas de l'ordinateur (Layout.jsx et AtlasShell.jsx, ELS-97 :
// la carte et la colonne passeport à la place des onglets et du
// mini-lecteur), la vue Écoute à l'adresse /lieux (PlacesPage), l'écran
// d'entrée à chaque visite, les renvois de /lieux/:id et /lecteur vers
// /lieux (desktop-redirects.jsx, ELS-86) et ceux de /themes et
// /themes/:slug vers /lieux (même fichier, ELS-87).
import { useMediaQuery } from './use-media-query.js'

export const DESKTOP_QUERY = '(min-width: 64rem)'

// Ne reçoit rien ; renvoie true au-delà de 64rem de large, false en
// dessous (ou si le navigateur ne sait pas répondre : on suppose alors un
// téléphone, la version la plus simple). Suit un changement de largeur.
export function useDesktop() {
  return useMediaQuery(DESKTOP_QUERY)
}
