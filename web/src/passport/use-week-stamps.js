// Rôle : les deux crochets React qui alimentent les tampons de la semaine
// (components/WeekStamps.jsx), dans la vue Passeport (ELS-103) et sous la
// vue Écoute (ELS-116) : la liste des lieux pour choisir la ville d'un
// tampon sur la carte, et le moment en attente du visiteur. Sortis du
// composant par ELS-116 pour être partagés par les deux vues.
import { useContext, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { getPlaces } from '../api/places-api.js'
import { useApiData } from '../hooks/use-api-data.js'
import { KeepMomentContext } from '../player/keep-moment-context.js'
import { readPendingMoment } from '../player/pending-moment.js'

const NO_PLACES = []

// Ce qu'il faut aux tampons pour choisir leur ville sur la carte. Ne
// reçoit rien. Renvoie { places, placesReady, selectPlace } :
// - places : la liste publique des lieux (vide tant qu'elle n'est pas lue,
//   ou si elle ne peut pas l'être : les tampons restent alors sans clic) ;
// - placesReady : true quand la liste est lue. Une ville qui n'y est pas
//   est alors vraiment hors de la carte ; avant, on ne l'affirme pas ;
// - selectPlace(placeId) : choisit ce lieu sur la carte.
export function useStampPlaces() {
  const result = useApiData(getPlaces)
  const navigate = useNavigate()
  const placesReady = result.status === 'success'

  // Choisit un lieu sur la carte. Reçoit son identifiant. La carte lit
  // state.placeId à chaque navigation (PlacesDesktop) ; /lieux ouvre la
  // vue Écoute. Aucun play() : choisir n'est pas écouter.
  function selectPlace(placeId) {
    navigate('/lieux', { state: { placeId } })
  }

  return { places: placesReady ? result.data : NO_PLACES, placesReady, selectPlace }
}

// Le moment en attente du visiteur (sessionStorage), relu chaque fois que
// « Garder ce moment » change d'état : dans la vue Écoute, le tampon
// apparaît dès le toucher de « Tamponner ce moment », sans recharger. Ne
// reçoit rien ; renvoie le moment en attente, ou null.
export function usePendingMoment() {
  // useContext directement : hors de KeepMomentProvider (un test), le
  // moment est lu une fois, à l'ouverture.
  const keeping = useContext(KeepMomentContext)
  const status = keeping?.status
  const moment = keeping?.moment
  // useMemo : relu seulement quand l'état ou le moment change, pas à
  // chaque affichage. status et moment sont la raison de relire, même si
  // la lecture ne s'en sert pas.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => readPendingMoment(), [status, moment])
}
