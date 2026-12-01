// Rôle : la vue Compte du passeport (refonte Atlas, ELS-105), dessinée
// comme la page d'identité d'un passeport, d'après la maquette
// docs/design/atlas/compte.html. Sur ordinateur, elle s'ouvre dans la
// colonne passeport par le bouton rond de l'en-tête (PassportColumn.jsx) ;
// le tiroir du téléphone la reprendra (ELS-113) :
//
//   Retour au passeport                      ← lien bleu ciel, fond encre
//   ┌────────────────────────────────────┐
//   │ Mon compte                         │   ← la page claire
//   │ Titulaire                          │
//   │ julien@exemple.fr                  │
//   │- - - - - - - - - - - - - - - - - - │
//   │ Délivré le        │ Tampons        │
//   │ 3 octobre 2026    │ 8 moments      │
//   │ Consentement donné le … Tes moments│
//   │ restent privés.                    │
//   └────────────────────────────────────┘
//   [        Se déconnecter        ]        ← bouton à contour, fond encre
//
// Tout vient de l'API existante : l'e-mail, la date d'inscription
// (createdAt) et la date du consentement (consentAt) de GET /api/auth/me,
// déjà lus par AuthProvider ; le nombre de tampons est la longueur de la
// liste de GET /api/moments. Rien n'est inventé : si cette liste ne
// charge pas, on écrit « Non disponible » plutôt qu'un chiffre.
//
// Le lien « Supprimer mes données » de la maquette n'est pas là : la
// suppression du compte (ELS-40) n'existe pas encore, et on ne montre pas
// de bouton qui ne fait rien.
//
// La vue ne gère ni la session ni la déconnexion : AccountPage.jsx décide
// qui peut la voir et appelle l'API ; la vue reçoit le membre et le
// bouton à brancher.
import { Link } from 'react-router'
import { getMoments } from '../api/moments-api.js'
import { useApiData } from '../hooks/use-api-data.js'
import { formatLongDate } from '../time/long-date.js'
import { FormAlert } from './FormAlert.jsx'

// Reçoit :
// - user : le membre connecté ({ email, createdAt, consentAt }) ;
// - error : le message d'une déconnexion qui a échoué, ou '' ;
// - isSending : true pendant la déconnexion (le second clic est ignoré) ;
// - onLogOut : la fonction à appeler au clic sur « Se déconnecter ».
// Renvoie la vue : le lien de retour, la page d'identité, le bouton.
export function AccountView({ user, error, isSending, onLogOut }) {
  return (
    <div className="account-view">
      <Link className="account-view__back" to="/passeport">
        Retour au passeport
      </Link>

      {/* Une région nommée par son titre : le lecteur d'écran annonce
          « Mon compte » en y entrant. */}
      <section className="account-view__card" aria-labelledby="account-view-title">
        <h1 id="account-view-title" className="account-view__title">
          Mon compte
        </h1>
        {/* Une liste de définitions (<dl>) : chaque intitulé (<dt>) est
            lu avec sa valeur (<dd>), comme les champs d'un passeport.
            Chaque paire est dans un <div>, seul enfant permis d'un <dl>
            avec <dt> et <dd> ; la grille CSS place les deux dernières
            côte à côte, sous un pointillé. */}
        <dl className="account-view__fields">
          <div className="account-view__holder">
            <dt>Titulaire</dt>
            <dd className="account-view__email">{user.email}</dd>
          </div>
          <div className="account-view__field">
            <dt>Délivré le</dt>
            <dd>{formatLongDate(new Date(user.createdAt))}</dd>
          </div>
          <div className="account-view__field">
            <dt>Tampons</dt>
            <dd>
              <StampCount />
            </dd>
          </div>
        </dl>
        <p className="account-view__consent">
          Consentement donné le {formatLongDate(new Date(user.consentAt))}. Tes moments restent privés.
        </p>
      </section>

      <FormAlert message={error} />
      {/* aria-disabled plutôt que disabled : le bouton garde le focus
          pendant l'envoi (même règle que l'ancienne page du compte). */}
      <button type="button" className="account-view__logout" onClick={onLogOut} aria-disabled={isSending}>
        Se déconnecter
      </button>
    </div>
  )
}

// Le nombre de tampons : les moments gardés par le membre. Ne reçoit rien ;
// lit GET /api/moments une fois, à l'ouverture de la vue. Renvoie le texte :
// « … » pendant le chargement, « 1 moment », « 8 moments », ou « Non
// disponible » si l'API n'a pas répondu (jamais un chiffre inventé).
function StampCount() {
  // getMoments est définie hors du composant (donc stable) : la liste
  // n'est lue qu'une fois, pas à chaque affichage.
  const { status, data: moments } = useApiData(getMoments)
  if (status === 'loading') return '…'
  if (status === 'error') return 'Non disponible'
  // En français, 0 et 1 sont au singulier : « 0 moment », « 1 moment ».
  return `${moments.length} ${moments.length > 1 ? 'moments' : 'moment'}`
}
