// Rôle : l'écran « Mes moments » (F6, ELS-21 partie 2), à l'adresse
// /moments. Tous les moments du membre, de tous les pays, du plus récent
// au plus ancien (GET /api/moments) : c'est là qu'on retrouve un titre
// entendu il y a sept jours. Même ligne de moment que l'écran d'un pays.
// Privé : sans compte, rien n'est montré ni demandé à l'API.
import { useState } from 'react'
import { Link } from 'react-router'
import { getMoments } from '../api/passport-api.js'
import { EmptyMoments } from '../components/EmptyMoments.jsx'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { MembersOnly, SignInRequired } from '../components/MembersOnly.jsx'
import { MomentRow } from '../components/MomentRow.jsx'
import { useApiData } from '../hooks/use-api-data.js'
import { formatMomentCount } from '../time/moment-time.js'

const TITLE = 'Mes moments'

// Ne reçoit rien. Renvoie l'écran des moments, ou le message « connectez-
// vous » sans compte.
export function MomentsPage() {
  return (
    <MembersOnly title={TITLE}>
      <MomentsContent />
    </MembersOnly>
  )
}

// Les moments d'un membre connecté : le titre, toujours le même élément
// <h1> du chargement à la liste (le lecteur d'écran ne perd pas sa place),
// puis le chargement, l'erreur, ou la liste.
function MomentsContent() {
  const { status, data: moments, error, retry } = useApiData(getMoments)
  // Les moments supprimés pendant la visite : retirés de la liste sans
  // recharger toute la page.
  const [removedIds, setRemovedIds] = useState([])
  const visible = (moments ?? []).filter((moment) => !removedIds.includes(moment.id))

  if (status === 'error' && error.status === 401) return <SignInRequired title={TITLE} />

  return (
    <>
      <Link className="back-link back-link--anchor" to="/passeport">
        <Icon name="back" />
        Passeport
      </Link>
      <header className="screen-header">
        <h1>{TITLE}</h1>
        {visible.length > 0 && (
          <p className="lead">{formatMomentCount(visible.length)}, du plus récent au plus ancien</p>
        )}
      </header>
      <p className="note">
        <Icon name="lock" size={16} />
        Privé : vous seul le voyez.
      </p>
      {status === 'loading' && <p role="status">Chargement…</p>}
      {status === 'error' && <LoadError error={error} onRetry={retry} />}
      {status === 'success' && (
        <MomentList moments={visible} onDeleted={(id) => setRemovedIds((ids) => [...ids, id])} />
      )}
    </>
  )
}

// Reçoit les moments encore présents et onDeleted(id), appelé après
// chaque suppression. Renvoie la liste, ou l'explication d'une liste vide.
function MomentList({ moments, onDeleted }) {
  return (
    <>
      {moments.length === 0 ? (
        <EmptyMoments title="Aucun moment gardé pour l’instant." />
      ) : (
        <ul className="card-list" aria-label="Tous mes moments">
          {moments.map((moment) => (
            <MomentRow key={moment.id} moment={moment} onDeleted={onDeleted} />
          ))}
        </ul>
      )}
    </>
  )
}
