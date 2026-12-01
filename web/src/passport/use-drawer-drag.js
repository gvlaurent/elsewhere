// Rôle : le glissement de la poignée du tiroir du téléphone (ELS-110,
// ADR-0030), écrit à la main avec les Pointer Events du navigateur, sans
// librairie. Les Pointer Events réunissent le doigt, le stylet et la
// souris sous les mêmes événements (pointerdown, pointermove, pointerup).
//
// Pendant le geste, le tiroir suit le doigt (offset) ; au lâcher, la
// règle pure de drawer-heights.js (dragDirection) dit si le geste compte,
// et dans quel sens. Le glissement n'est jamais le seul moyen : la poignée
// est aussi un vrai bouton (PassportDrawer.jsx).
import { useRef, useState } from 'react'
import { dragDirection } from './drawer-heights.js'

// Au-delà de ce déplacement (en pixels), le geste n'est plus un toucher :
// le clic que le navigateur envoie au lâcher est ignoré.
const TAP_SLOP = 6

// Reçoit onDrag(direction), appelé au lâcher d'un glissement qui compte
// ('up' ou 'down'). Renvoie { offset, handlers, consumeDrag } :
// - offset : le déplacement en cours, en pixels (négatif vers le haut),
//   0 hors d'un geste ;
// - handlers : les gestionnaires d'événements à poser sur la poignée ;
// - consumeDrag() : true si le clic qui arrive suit un glissement (à
//   ignorer), et remet ce repère à zéro.
export function useDrawerDrag(onDrag) {
  const [offset, setOffset] = useState(0)
  // Le début du geste ({ y, time }), ou null hors d'un geste. Une
  // référence : elle change sans redessiner le tiroir.
  const startRef = useRef(null)
  const draggedRef = useRef(false)

  function onPointerDown(event) {
    // Le bouton principal seulement (le doigt, ou le clic gauche).
    if (event.button !== 0) return
    startRef.current = { y: event.clientY, time: event.timeStamp }
    draggedRef.current = false
    // Capture : les événements suivants arrivent à la poignée même si le
    // doigt la quitte pendant le geste. Absente de jsdom (tests) : ?.
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function onPointerMove(event) {
    const start = startRef.current
    if (!start) return
    setOffset(event.clientY - start.y)
  }

  // Fin du geste. Reçoit l'événement et cancelled : true si le navigateur
  // a interrompu le geste (pointercancel), qui ne compte alors pas.
  function finish(event, cancelled) {
    const start = startRef.current
    if (!start) return
    startRef.current = null
    setOffset(0)
    const deltaY = event.clientY - start.y
    if (Math.abs(deltaY) > TAP_SLOP) draggedRef.current = true
    if (cancelled) return
    const direction = dragDirection({ deltaY, durationMs: event.timeStamp - start.time })
    if (direction) onDrag(direction)
  }

  function consumeDrag() {
    const wasDrag = draggedRef.current
    draggedRef.current = false
    return wasDrag
  }

  return {
    offset,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (event) => finish(event, false),
      onPointerCancel: (event) => finish(event, true),
    },
    consumeDrag,
  }
}
