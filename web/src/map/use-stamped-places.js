// Rôle : les villes déjà tamponnées de la carte Atlas (ELS-98) : celles où
// le membre connecté a gardé au moins un moment. La carte les dessine en
// cercle pointillé magenta. Sans compte, aucune.
//
// Elles viennent des moments du membre (GET /api/moments, route existante :
// aucune route nouvelle), lus par useMemberMoments (passport/), qui les
// relit dès qu'un moment vient d'être gardé : la ville passe en pointillé
// sans recharger la page. Depuis ELS-100, « Garder ce moment » donne aussi
// keptPlaceId, l'identifiant du lieu du moment tout juste gardé : la ville
// est tamponnée aussitôt, sans attendre la réponse de la relecture.
//
// Depuis ELS-116, la clé d'une ville est cityKey (passport/week-stamps.js,
// « SN:Dakar »), la même que celle des tampons de la semaine : une seule
// clé de ville dans toute l'interface.
import { useMemo } from 'react'
import { useMemberMoments } from '../passport/use-member-moments.js'
import { cityKey } from '../passport/week-stamps.js'

// Aucune ville, toujours le même ensemble (pas de nouvel affichage inutile).
const NONE = new Set()

// Reçoit les lieux de la carte (pour retrouver le pays et le nom du lieu de
// keptPlaceId). Renvoie un Set des clés cityKey des villes tamponnées.
// Hors des fournisseurs (une carte affichée seule, dans un test), il
// renvoie un ensemble vide au lieu de lever une erreur.
export function useStampedPlaces(places) {
  // Une erreur de lecture (session expirée, panne) n'est pas montrée : les
  // villes restent simplement sans tampon. Les vues du passeport, elles,
  // disent l'erreur.
  const { moments, keptPlaceId } = useMemberMoments()
  // useMemo : le même ensemble tant que la liste lue ne change pas (la
  // carte ne redessine pas ses points pour rien).
  const known = useMemo(
    () => (moments ? new Set(moments.map((moment) => cityKey(moment.countryCode, moment.placeName))) : NONE),
    [moments],
  )
  // La ville du moment tout juste gardé (keptPlaceId, ELS-100), ajoutée
  // tout de suite si la relecture ne l'a pas encore donnée.
  const keptPlace = keptPlaceId === null ? undefined : places.find((place) => place.id === keptPlaceId)
  return useMemo(() => {
    if (!keptPlace) return known
    const key = cityKey(keptPlace.countryCode, keptPlace.name)
    return known.has(key) ? known : new Set([...known, key])
  }, [known, keptPlace])
}
