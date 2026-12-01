// Rôle : donner à des composants mémorisés (memo) une fonction stable, qui
// appelle pourtant toujours la dernière version du code. Utilisé par la
// règle du son de la carte (map/use-choose-or-play.js) et par les lignes de
// Mes moments (components/MomentsView.jsx) : sans lui, chaque nouvel état du
// lecteur (son qui part, titre lu) donnerait de nouvelles fonctions, et les
// 200 points de la carte ou toutes les lignes se redessineraient.
import { useCallback, useLayoutEffect, useRef } from 'react'

// Reçoit une fonction. Renvoie une fonction, la même à chaque affichage,
// qui appelle la dernière version reçue, avec les mêmes arguments, et
// renvoie ce qu'elle renvoie.
//
// La référence est mise à jour après chaque affichage, jamais pendant (React
// l'interdit). useLayoutEffect et non useEffect : il passe aussitôt
// l'affichage fait, avant tout clic possible, alors qu'un effet ordinaire
// peut être retardé (on l'a vu avec les fausses minuteries des tests). La
// fonction renvoyée reste synchrone : un play() appelé par elle part bien
// pendant le geste (règle Safari, ADR-0011).
export function useLatestCallback(callback) {
  const latestRef = useRef(callback)
  useLayoutEffect(() => {
    latestRef.current = callback
  })
  // La référence n'est lue qu'à l'appel, jamais pendant l'affichage.
  return useCallback((...args) => latestRef.current(...args), [])
}
