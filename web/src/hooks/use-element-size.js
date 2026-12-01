// Rôle : mesurer la taille d'un élément à l'écran, et la suivre quand la
// fenêtre change (ELS-98). La carte Atlas en a besoin pour regrouper les
// villes trop proches en pixels (map/map-markers.js) : le regroupement
// change quand la carte grandit ou rapetisse.
import { useCallback, useState } from 'react'

// Une taille inconnue, toujours la même : avant la première mesure, ou dans
// un navigateur sans ResizeObserver (et dans les tests, qui n'ont pas de
// mise en page).
const UNKNOWN = Object.freeze({ width: 0, height: 0 })

// Ne reçoit rien. Renvoie [ref, size] :
// - ref : à poser sur l'élément (ref={ref}) ; c'est une « ref fonction »,
//   appelée par React avec l'élément à son arrivée, et avec null à son
//   départ ;
// - size : { width, height } en pixels, ou 0 × 0 tant qu'on ne sait pas.
export function useElementSize() {
  const [size, setSize] = useState(UNKNOWN)

  // useCallback : la même fonction à chaque affichage, sinon React
  // débrancherait puis rebrancherait l'observateur à chaque fois.
  const ref = useCallback((element) => {
    if (!element || typeof ResizeObserver === 'undefined') return undefined
    // ResizeObserver prévient à chaque changement de taille de l'élément
    // (fenêtre redimensionnée, colonne qui change), sans sonder en boucle.
    // Les tailles sont arrondies au pixel : un changement d'une fraction
    // de pixel ne recalcule pas les 200 points.
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width)
      const height = Math.round(entry.contentRect.height)
      setSize((current) => (current.width === width && current.height === height ? current : { width, height }))
    })
    observer.observe(element)
    // React 19 : une ref fonction peut renvoyer son propre nettoyage,
    // appelé quand l'élément quitte la page.
    return () => observer.disconnect()
  }, [])

  return [ref, size]
}
