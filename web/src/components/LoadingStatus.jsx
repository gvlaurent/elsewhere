// Rôle : le texte d'attente de la liste des lieux du téléphone (ELS-119) :
// « Chargement… », puis, après 3 s, « Le serveur se réveille… » (le texte
// et le délai vivent dans hooks/use-loading-message.js, partagé avec la
// carte de l'ordinateur). Une région role="status" : le lecteur d'écran
// annonce le changement de texte sans couper ce qu'il lit. Aucune
// animation : rien à couper quand l'appareil demande moins de mouvement.
import { useLoadingMessage } from '../hooks/use-loading-message.js'

// Ne reçoit rien : on ne l'affiche que pendant le chargement. Renvoie le
// paragraphe d'état, avec le texte du moment.
export function LoadingStatus() {
  return <p role="status">{useLoadingMessage(true)}</p>
}
