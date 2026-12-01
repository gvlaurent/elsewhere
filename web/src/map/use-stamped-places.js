// Rôle : les villes déjà tamponnées de la carte Atlas (ELS-98) : celles où
// le membre connecté a gardé au moins un moment. La carte les dessine en
// cercle pointillé magenta. Sans compte, aucune.
//
// Elles viennent des moments du membre (GET /api/moments, route existante :
// aucune route nouvelle). Dès qu'un moment vient d'être gardé (« Garder ce
// moment », état partagé par KeepMomentProvider, posé dans AtlasShell pour
// entourer la carte et la colonne), les moments sont relus : la ville passe
// en pointillé sans recharger la page. Depuis ELS-100, cet état donne aussi
// keptPlaceId, l'identifiant du lieu du moment tout juste gardé : la ville
// est tamponnée aussitôt, sans attendre la réponse de la relecture.
import { useContext, useMemo, useState } from 'react'
import { getMoments } from '../api/moments-api.js'
import { AuthContext } from '../auth/auth-context.js'
import { useApiData } from '../hooks/use-api-data.js'
import { KeepMomentContext } from '../player/keep-moment-context.js'

// Aucune ville, toujours le même ensemble (pas de nouvel affichage inutile).
const NONE = new Set()

// La clé d'une ville tamponnée : son code pays et son nom, « KR|Séoul ».
// Limite connue : un moment ne garde pas l'identifiant du lieu, seulement
// une copie de son nom et de son pays (docs/donnees.md). Deux lieux du même
// nom dans le même pays seraient donc tamponnés ensemble ; cela n'arrive
// pas avec une capitale par pays (ADR-0019). Reçoit le code pays et le nom ;
// renvoie le texte.
export function stampKey(countryCode, placeName) {
  return `${countryCode}|${placeName}`
}

// Lit les moments du membre, ou rien sans membre. Reçoit la clé de lecture
// (null sans membre) ; renvoie la liste des moments, ou null. Définie hors
// du crochet : useApiData demande une fonction stable.
function loadMoments(key) {
  return key === null ? Promise.resolve(null) : getMoments()
}

// Reçoit les lieux de la carte (pour retrouver le pays et le nom du lieu de
// keptPlaceId). Renvoie un Set des clés stampKey des villes tamponnées.
// Hors des fournisseurs (une carte affichée seule, dans un test), il
// renvoie un ensemble vide au lieu de lever une erreur.
export function useStampedPlaces(places) {
  // useContext directement, et pas useAuth() ni useSharedKeepMoment() : ces
  // deux-là lèvent une erreur hors de leur fournisseur, alors qu'ici
  // l'absence veut simplement dire « rien de tamponné ».
  const user = useContext(AuthContext)?.user ?? null
  const keeping = useContext(KeepMomentContext)
  // Le dernier moment gardé déjà compté, et le numéro de la lecture.
  const [countedMoment, setCountedMoment] = useState(null)
  const [round, setRound] = useState(0)
  // Un nouveau moment vient d'être gardé : on relit les moments. Fait
  // pendant l'affichage, une fois par moment (le modèle « ajuster l'état
  // quand une donnée change » de React, comme dans PlacesDesktop.jsx).
  if (keeping?.status === 'kept' && keeping.moment !== countedMoment) {
    setCountedMoment(keeping.moment)
    setRound((current) => current + 1)
  }

  const moments = useApiData(loadMoments, user ? `${user.id}#${round}` : null)
  // Les dernières villes lues, avec le membre à qui elles appartiennent :
  // gardées pendant une relecture, pour que les cercles pointillés ne
  // clignotent pas, mais jamais montrées à un autre membre (déconnexion
  // puis connexion d'un autre compte sur la même page).
  const [stamped, setStamped] = useState({ userId: null, source: null, places: NONE })
  if (user && moments.status === 'success' && moments.data && moments.data !== stamped.source) {
    setStamped({
      userId: user.id,
      source: moments.data,
      places: new Set(moments.data.map((moment) => stampKey(moment.countryCode, moment.placeName))),
    })
  }

  // Une erreur de lecture (session expirée, panne) n'est pas montrée : les
  // villes restent simplement sans tampon. Les vues du passeport, elles,
  // disent l'erreur.
  const known = user && stamped.userId === user.id ? stamped.places : NONE
  // La ville du moment tout juste gardé (keptPlaceId, ELS-100), ajoutée
  // tout de suite si la relecture ne l'a pas encore donnée. useMemo : le
  // même ensemble tant que rien ne change (la carte ne redessine pas ses
  // points pour rien).
  const keptPlace = user ? places.find((place) => place.id === keeping?.keptPlaceId) : undefined
  return useMemo(() => {
    if (!keptPlace) return known
    const key = stampKey(keptPlace.countryCode, keptPlace.name)
    return known.has(key) ? known : new Set([...known, key])
  }, [known, keptPlace])
}
