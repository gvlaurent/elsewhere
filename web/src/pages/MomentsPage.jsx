// Rôle : l'écran « Mes moments » (F6, ELS-21 partie 2), à l'adresse
// /moments. Tous les moments du membre, de tous les pays, du plus récent
// au plus ancien (GET /api/moments) : c'est là qu'on retrouve un titre
// entendu il y a sept jours. Même ligne de moment que l'écran d'un pays.
// Privé : sans compte, rien n'est montré ni demandé à l'API.
//
// Sur ordinateur, depuis la refonte Atlas (ELS-104), /moments ouvre la vue
// Mes moments de la colonne (MomentsView.jsx). Le téléphone garde cet écran
// jusqu'au tiroir (ELS-113).
import { Link } from 'react-router'
import { getMoments } from '../api/moments-api.js'
import { EmptyMoments } from '../components/EmptyMoments.jsx'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { MembersOnly } from '../components/MembersOnly.jsx'
import { MomentRow } from '../components/MomentRow.jsx'
import { MomentsView } from '../components/MomentsView.jsx'
import { useDesktop } from '../hooks/use-desktop.js'
import { useMemberData } from '../hooks/use-member-data.js'
import { useRemovableMoments } from '../hooks/use-removable-moments.js'
import { formatMomentCount } from './passport-text.js'

const TITLE = 'Mes moments'

// Ne reçoit rien. Sur ordinateur, renvoie la vue Mes moments de la
// colonne ; sur téléphone, l'écran des moments, ou le message « connectez-
// vous » sans compte. La largeur est suivie : agrandir la fenêtre passe
// d'une forme à l'autre.
export function MomentsPage() {
  return useDesktop() ? <MomentsView /> : <PhoneMomentsPage />
}

// L'écran des moments du téléphone. Ne reçoit rien ; renvoie l'écran, ou le
// message « connectez-vous » sans compte.
function PhoneMomentsPage() {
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
  const { status, data: moments, error, retry } = useMemberData(getMoments)
  // Les moments supprimés pendant la visite sont retirés de la liste.
  const { visible, remove } = useRemovableMoments(moments)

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
        <MomentList moments={visible} onDeleted={remove} />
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
        <ul className="card-list moment-list" aria-label="Tous mes moments">
          {moments.map((moment) => (
            <MomentRow key={moment.id} moment={moment} onDeleted={onDeleted} />
          ))}
        </ul>
      )}
    </>
  )
}
