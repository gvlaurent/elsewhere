// Rôle : le bouton « Garder ce moment » de l'écran Lecteur (maquette 06,
// ELS-26) et ses suites : confirmation annoncée, ou proposition de créer
// un compte (maquette 08), ou erreur. La logique est dans
// player/use-keep-moment.js ; ce composant ne fait qu'afficher. Partagé par
// l'écran Lecteur du téléphone et la vue Écoute de la colonne passeport de
// l'ordinateur (ListenView.jsx, ELS-97).
import { Link } from 'react-router'
import { describeMoment } from '../player/pending-moment.js'
import { Icon } from './Icon.jsx'

// Reçoit keeping (ce que renvoie useKeepMoment), onKeep, la fonction à
// appeler au toucher du bouton, ou null quand aucune radio n'est en cours
// (le bouton est alors absent, mais la confirmation d'un moment en attente
// reste affichée). Renvoie le bloc.
export function KeepMomentPanel({ keeping, onKeep }) {
  const isSending = keeping.status === 'sending'

  return (
    <div className="keep-moment">
      {onKeep && (
        <button
          type="button"
          className="button-primary"
          aria-disabled={isSending}
          onClick={() => {
            if (!isSending) onKeep()
          }}
        >
          Garder ce moment
        </button>
      )}

      {/* Zone toujours présente : un lecteur d'écran annonce ce qui y
          apparaît (role="status"), sans déplacer le focus. */}
      <p role="status" className="keep-moment__status">
        {statusText(keeping)}
      </p>

      {keeping.status === 'needs-account' && <AccountProposal keeping={keeping} />}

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

// Le texte de la zone d'état. Reçoit l'état ; renvoie un texte, ou rien.
function statusText({ status, moment }) {
  if (status === 'sending') return 'Enregistrement du moment…'
  if (status === 'kept') return `Moment gardé : ${describeMoment(moment)}.`
  return ''
}

// Sans compte (maquette 08) : on propose de créer un compte ou de se
// connecter ; le moment attend, et sera gardé sans ressaisie. Reçoit
// keeping.
function AccountProposal({ keeping }) {
  return (
    <section className="empty-card" aria-labelledby="keep-account-title">
      <Icon name="info" size={24} />
      <h2 id="keep-account-title" className="empty-title">
        Créez un compte pour garder ce moment
      </h2>
      {keeping.stored === false ? (
        <p className="empty-text">
          Votre navigateur empêche de retenir ce moment pendant l’inscription : une fois connecté, revenez au
          lecteur et touchez de nouveau « Garder ce moment ».
        </p>
      ) : (
        <p className="empty-text">
          Votre moment sur {describeMoment(keeping.moment)} vous attend : il sera gardé dès votre compte créé, sans rien ressaisir.
        </p>
      )}
      <Link className="button-primary button-link" to="/inscription">
        Créer un compte
      </Link>
      <p className="form-link keep-moment__login">
        <Link to="/connexion">J’ai déjà un compte</Link>
      </p>
    </section>
  )
}
