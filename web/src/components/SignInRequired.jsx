// Rôle : le message des écrans privés (passeport, moments, F6) quand
// personne n'est connecté, ou quand la session a expiré (l'API a répondu
// 401) : rien de privé, et des liens vers la connexion et l'inscription.
// On écoute sans compte ; le compte ne sert qu'à garder (PRD, principes
// produit).
//
// Le message tutoie et ses liens reprennent les mots de la vue Connexion
// (« Se connecter », « Crée ton passeport », ELS-106). Depuis ELS-110, le
// téléphone montre les mêmes vues du passeport que l'ordinateur (dans son
// tiroir) : ses anciens textes vouvoyés ont disparu. Les liens disent à la
// connexion d'où l'on vient (state.from) : on revient à ce passeport ou à
// ces moments après le succès.
import { Link, useLocation } from 'react-router'
import { Icon } from './Icon.jsx'

// Reçoit le titre de l'écran. Renvoie son <h1>, le message et les liens.
export function SignInRequired({ title }) {
  const { pathname, search } = useLocation()
  const from = { from: pathname + search }
  return (
    <>
      <header className="screen-header">
        <h1>{title}</h1>
      </header>
      <div className="empty-card">
        <Icon name="lock" size={28} />
        <p className="empty-title">Ton passeport est privé.</p>
        <p className="empty-text">Connecte-toi pour retrouver tes moments. Écouter reste possible sans compte.</p>
      </div>
      <Link className="button-primary button-link" to="/connexion" state={from}>
        Se connecter
      </Link>
      <p className="form-link">
        <Link to="/inscription" state={from}>
          Crée ton passeport
        </Link>
      </p>
    </>
  )
}
