// Rôle : le tirage au hasard lu d'avance, partagé par « Surprends-moi »
// (sous la carte, PlacesDesktop.jsx, jusqu'à ELS-99) et « Ailleurs » (vue
// Écoute, ListenView.jsx, ELS-100). Sorti de PlacesDesktop.jsx par ELS-100
// pour ne pas être recopié.
//
// Pourquoi « d'avance » (règle Safari, ELS-65) : Safari, sur Mac comme sur
// iPhone, refuse un son lancé après une attente. Or le tirage demande un
// appel réseau (GET /api/places/random, ELS-70, ADR-0019). On fait donc cet
// appel AVANT le clic, dès l'affichage du bouton : au clic, la radio est
// déjà connue, et player.play() part pendant le clic lui-même, sans aucun
// await. Juste après, un nouveau tirage est lu pour le clic suivant.
import { useCallback, useEffect, useState } from 'react'
import { getRandomStation } from '../api/places-api.js'

// Reçoit le slug d'un thème, ou null pour tirer dans le monde entier
// (« Ailleurs » passe toujours null). Le tirage est relu dès que le thème
// change. Renvoie { status, draw, renew } :
// - status : 'loading' (lecture en cours), 'ready' (draw est le tirage
//   { place, stations, stationId }, ou null si aucune radio n'est en
//   direct) ou 'error' (le tirage n'a pas pu être lu) ;
// - renew() : lit un nouveau tirage, à appeler après chaque clic, pour que
//   le suivant tombe ailleurs.
export function useRandomDraw(themeSlug) {
  // round : le numéro du tirage demandé ; renew l'augmente, ce qui relance
  // la lecture. request réunit le thème et ce numéro : un nouveau thème ou
  // un nouveau numéro relance la lecture (dépendance de useEffect).
  const [round, setRound] = useState(0)
  const request = `${themeSlug ?? ''}#${round}`
  const [result, setResult] = useState({ request: null, status: 'loading', draw: null })

  useEffect(() => {
    // Asynchrone : si un autre tirage est demandé avant la réponse (autre
    // thème, nouveau clic), ou si le bouton disparaît, celle-ci est ignorée.
    let isCurrent = true
    getRandomStation(themeSlug).then(
      (draw) => isCurrent && setResult({ request, status: 'ready', draw }),
      () => isCurrent && setResult({ request, status: 'error', draw: null }),
    )
    return () => {
      isCurrent = false
    }
  }, [themeSlug, request])

  const renew = useCallback(() => setRound((current) => current + 1), [])
  // La réponse porte sur un tirage précédent : on est en chargement.
  if (result.request !== request) return { status: 'loading', draw: null, renew }
  return { ...result, renew }
}

// Ce qui est écrit à côté d'un bouton de tirage quand il n'est pas prêt,
// par état de la lecture d'avance (lié au bouton par aria-describedby).
export const DRAW_WAIT_TEXT = {
  loading: 'Préparation du tirage…',
  error: 'Le tirage n’a pas pu être préparé.',
}
