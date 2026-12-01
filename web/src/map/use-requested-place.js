// Rôle : la ville demandée par une adresse /lieux/:id sur ordinateur, que
// desktop-redirects.jsx transmet dans l'état de navigation
// (state.placeId). Une des petites parties de l'état du choix sur la carte,
// assemblées par useMapChoiceState (map/use-map-choice.js), qui décide quoi
// en faire (choisir la ville, ramener le filtre à « Tout »).
import { useState } from 'react'
import { useLocation } from 'react-router'

// L'identifiant de ville porté par une navigation. Reçoit location.state
// (n'importe quoi : il vient de l'historique du navigateur) ; renvoie un
// entier, ou null.
function placeIdOf(state) {
  return Number.isInteger(state?.placeId) ? state.placeId : null
}

// Ne reçoit rien. Renvoie { initialPlaceId, askedPlaceId } :
// - initialPlaceId : la ville de l'adresse du premier affichage, ou null ;
// - askedPlaceId : la ville portée par une nouvelle navigation, pendant
//   l'affichage qui la découvre seulement, sinon null.
// Chaque navigation n'est lue qu'une fois (location.key change à chaque
// navigation, même vers la même adresse) : l'état est ajusté pendant
// l'affichage, le modèle « ajuster l'état quand une donnée change » de
// React. React refait aussitôt l'affichage, en gardant les changements
// d'état demandés par l'appelant pendant celui-ci.
export function useRequestedPlace() {
  const location = useLocation()
  const [initialPlaceId] = useState(() => placeIdOf(location.state))
  const [readLocationKey, setReadLocationKey] = useState(location.key)
  let askedPlaceId = null
  if (location.key !== readLocationKey) {
    setReadLocationKey(location.key)
    askedPlaceId = placeIdOf(location.state)
  }
  return { initialPlaceId, askedPlaceId }
}
