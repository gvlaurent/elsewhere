// Rôle : une liste de moments dont on retire, pendant la visite, ceux que
// le membre supprime, sans recharger l'écran. Partagé par l'écran d'un
// pays du passeport et par « Mes moments ».
import { useCallback, useState } from 'react'

// Reçoit les moments chargés (ou null tant qu'ils ne le sont pas).
// Renvoie { visible, remove } : visible, les moments encore présents ;
// remove(id), à passer à chaque MomentRow comme onDeleted.
export function useRemovableMoments(moments) {
  const [removedIds, setRemovedIds] = useState([])
  const remove = useCallback((id) => setRemovedIds((ids) => [...ids, id]), [])
  const visible = (moments ?? []).filter((moment) => !removedIds.includes(moment.id))
  return { visible, remove }
}
