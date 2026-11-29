// Rôle : poser au navigateur une question de « media query » (la même
// syntaxe qu'en CSS : largeur de l'écran, type de pointeur…) depuis un
// composant React, et le redessiner quand la réponse change. Partagé par
// useFinePointer (ELS-79) et useDesktop (ELS-80).
//
// Un « crochet » React (hook) est une fonction qui donne une valeur à un
// composant et le redessine quand elle change.
import { useCallback, useSyncExternalStore } from 'react'

// La requête du navigateur, ou null s'il ne sait pas répondre (anciens
// navigateurs, faux navigateur jsdom des tests). Reçoit la requête CSS.
function mediaQueryList(query) {
  return typeof window.matchMedia === 'function' ? window.matchMedia(query) : null
}

// Reçoit une requête CSS, par exemple « (min-width: 64rem) ». Renvoie true
// si elle est vraie maintenant, false sinon (ou si le navigateur ne sait
// pas répondre). Suit les changements : fenêtre agrandie, souris branchée…
export function useMediaQuery(query) {
  // Abonne React aux changements de la réponse. Reçoit la fonction à
  // appeler à chaque changement ; renvoie celle qui désabonne, appelée
  // quand l'écran disparaît. useCallback : la même fonction tant que la
  // requête ne change pas, sinon React se réabonnerait à chaque affichage.
  const subscribe = useCallback(
    (onChange) => {
      const list = mediaQueryList(query)
      list?.addEventListener('change', onChange)
      return () => list?.removeEventListener('change', onChange)
    },
    [query],
  )
  // useSyncExternalStore lit la valeur et redessine le composant quand
  // elle change, sans écart entre deux lectures.
  return useSyncExternalStore(subscribe, () => mediaQueryList(query)?.matches ?? false)
}
