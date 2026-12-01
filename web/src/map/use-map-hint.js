// Rôle : l'indice écrit sur la carte Atlas pour la ville choisie dont le son
// n'a pas pu partir (« Choisis-la encore pour écouter », ou aucune radio en
// direct, ELS-98). Une des petites parties de l'état du choix sur la carte,
// assemblées par useMapChoiceState (map/use-map-choice.js).
import { useState } from 'react'
import { SECOND_CLICK_HINT } from './map-text.js'

// Ne reçoit rien. Renvoie { setMapHint, shownHintFor } :
// - setMapHint({ placeId, text }) ou setMapHint(null), où text est
//   SECOND_CLICK_HINT (radios pas encore lues au moment du geste) ou
//   NO_RADIO_HINT (aucune radio en direct dans cette ville) ;
// - shownHintFor(place, board) : l'indice à montrer pour la ville choisie
//   (ou null) et la lecture de ses radios, ou null.
export function useMapHint() {
  const [mapHint, setMapHint] = useState(null)

  // L'indice ne vaut que pour la ville choisie. Si la ville attend un second
  // geste mais que ses radios n'ont pas pu être lues, le message d'erreur
  // remplace « Choisis-la encore ».
  function shownHintFor(place, board) {
    if (mapHint === null || mapHint.placeId !== place?.id) return null
    if (mapHint.text === SECOND_CLICK_HINT && board.status === 'error') return null
    return mapHint
  }

  return { setMapHint, shownHintFor }
}
