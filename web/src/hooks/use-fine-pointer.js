// Rôle : dire à un écran si la personne utilise un pointeur fin qui
// survole (une souris, un pavé tactile) plutôt que le doigt (ELS-79,
// ADR-0016). L'écran d'entrée s'en sert pour écrire « Cliquez sur
// l'antenne » à la souris et « Touchez l'antenne » au doigt.
//
// La question est posée au navigateur par la même requête qu'en CSS
// (matchMedia), voir use-media-query.js.
import { useMediaQuery } from './use-media-query.js'

export const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)'

// Ne reçoit rien ; renvoie true si le pointeur principal est fin et
// survole (souris), false sinon (doigt, ou réponse inconnue).
export function useFinePointer() {
  return useMediaQuery(FINE_POINTER_QUERY)
}
