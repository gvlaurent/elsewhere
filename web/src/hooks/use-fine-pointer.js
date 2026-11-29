// Rôle : dire à un écran si la personne utilise un pointeur fin qui
// survole (une souris, un pavé tactile) plutôt que le doigt (ELS-79,
// ADR-0016). L'écran d'entrée s'en sert pour écrire « Cliquez sur
// l'antenne » à la souris et « Touchez l'antenne » au doigt.
//
// La question est posée au navigateur par la même requête qu'en CSS
// (matchMedia). Un « crochet » React (hook) est une fonction qui donne une
// valeur à un composant et le redessine quand elle change.
import { useSyncExternalStore } from 'react'

const FINE_POINTER = '(hover: hover) and (pointer: fine)'

// La requête du navigateur, ou null s'il ne sait pas répondre (anciens
// navigateurs, faux navigateur jsdom des tests) : on suppose alors le doigt.
function pointerQuery() {
  return typeof window.matchMedia === 'function' ? window.matchMedia(FINE_POINTER) : null
}

// Abonne React aux changements de pointeur (une souris branchée sur une
// tablette, par exemple). Reçoit la fonction à appeler à chaque changement ;
// renvoie la fonction qui désabonne, appelée quand l'écran disparaît.
function subscribe(onChange) {
  const query = pointerQuery()
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

// La réponse actuelle du navigateur : true pour un pointeur fin.
function getSnapshot() {
  return pointerQuery()?.matches ?? false
}

// Ne reçoit rien ; renvoie true si le pointeur principal est fin et
// survole (souris), false sinon (doigt, ou réponse inconnue).
// useSyncExternalStore lit la valeur et redessine le composant quand elle
// change, sans écart entre deux lectures.
export function useFinePointer() {
  return useSyncExternalStore(subscribe, getSnapshot)
}
