// Rôle : le bouton « Garder ce moment » de l'écran Lecteur (maquette 06,
// ELS-26) et ses suites : confirmation annoncée, ou proposition de créer
// un compte (maquette 08), ou erreur. La logique est dans
// player/use-keep-moment.js ; ce composant ne fait qu'afficher. Partagé par
// l'écran Lecteur du téléphone et la vue Écoute de la colonne passeport de
// l'ordinateur (ListenView.jsx, ELS-97).
//
// Les mots changent selon l'écran (ELS-100) : « Garder ce moment » sur le
// téléphone, « Tamponner ce moment » puis « Moment tamponné » dans la vue
// Écoute de la refonte Atlas. L'action, elle, est la même (mêmes appels à
// l'API, avec ou sans compte) : seul le vocabulaire est passé en paramètre.
import { Link, useLocation } from 'react-router'
import { KEEP_WORDING } from '../player/keep-moment-wording.js'
import { describeMoment } from '../player/pending-moment.js'
import { Icon } from './Icon.jsx'

// Reçoit :
// - keeping : ce que renvoie useKeepMoment ;
// - onKeep : la fonction à appeler au toucher du bouton, ou null quand
//   aucune radio n'est en cours (le bouton est alors absent, mais la
//   confirmation d'un moment en attente reste affichée) ;
// - stationId : la radio en cours, pour savoir si le moment gardé est le
//   sien (le bouton dit alors wording.done) ;
// - wording : les mots de l'écran (keep-moment-wording.js ; KEEP_WORDING
//   par défaut).
// Renvoie le bloc.
export function KeepMomentPanel({ keeping, onKeep, stationId = null, wording = KEEP_WORDING }) {
  const isSending = keeping.status === 'sending'
  // Déjà tamponné pour cette radio : le bouton le dit, et un nouveau clic
  // n'enverrait qu'un doublon. Une autre radio remet le bouton d'origine.
  const isDone = Boolean(wording.done) && keeping.status === 'kept' && keeping.moment?.stationId === stationId
  const isUnavailable = isSending || isDone

  return (
    <div className="keep-moment">
      {onKeep && (
        <button
          type="button"
          className="button-primary keep-moment__button"
          // aria-disabled plutôt que disabled : le bouton reste atteignable
          // au clavier, et son nom (« Moment tamponné ») reste lu.
          aria-disabled={isUnavailable}
          onClick={() => {
            if (!isUnavailable) onKeep()
          }}
        >
          {isDone ? wording.done : wording.action}
        </button>
      )}

      {/* Zone toujours présente : un lecteur d'écran annonce ce qui y
          apparaît (role="status"), sans déplacer le focus. */}
      {/* Quand le bouton dit déjà « Moment tamponné » (vue Écoute), la
          confirmation répéterait la même chose à l'écran : elle reste lue
          par le lecteur d'écran, mais n'est pas dessinée. */}
      <p role="status" className={isDone ? 'keep-moment__status visually-hidden' : 'keep-moment__status'}>
        {statusText(keeping, wording)}
      </p>

      {keeping.status === 'needs-account' && <AccountProposal keeping={keeping} wording={wording} />}

      {keeping.status === 'error' && (
        <div role="alert" className="form-alert">
          <p>Le moment n’a pas pu être gardé : {keeping.message}</p>
          {keeping.retryable && (
            <button type="button" className="button-secondary" onClick={keeping.retry}>
              Réessayer
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// Le texte de la zone d'état. Reçoit l'état et les mots de l'écran ;
// renvoie un texte, ou rien.
function statusText({ status, moment }, wording) {
  if (status === 'sending') return 'Enregistrement du moment…'
  if (status === 'kept') return `${wording.kept} : ${describeMoment(moment)}.`
  return ''
}

// Sans compte (maquette 08) : on propose de créer un compte ou de se
// connecter ; le moment attend, et sera gardé sans ressaisie. Reçoit
// keeping et les mots de l'écran (wording.proposal). Les deux liens disent
// à la connexion d'où l'on vient (state.from, ELS-106) : sur ordinateur,
// on revient ici après le succès ; le téléphone l'ignore.
function AccountProposal({ keeping, wording }) {
  const { pathname, search } = useLocation()
  const words = wording.proposal
  const from = { from: pathname + search }
  return (
    <section className="empty-card" aria-labelledby="keep-account-title">
      <Icon name="info" size={24} />
      <h2 id="keep-account-title" className="empty-title">
        {words.title}
      </h2>
      <p className="empty-text">
        {keeping.stored === false ? words.notStored : words.waiting(describeMoment(keeping.moment))}
      </p>
      <Link className="button-primary button-link" to="/inscription" state={from}>
        {words.register}
      </Link>
      <p className="form-link keep-moment__login">
        <Link to="/connexion" state={from}>
          {words.login}
        </Link>
      </p>
    </section>
  )
}
