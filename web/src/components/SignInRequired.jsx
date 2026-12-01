// Rôle : le message des écrans privés (passeport, moments, F6) quand
// personne n'est connecté, ou quand la session a expiré (l'API a répondu
// 401) : rien de privé, et des liens vers la connexion et l'inscription.
// On écoute sans compte ; le compte ne sert qu'à garder (PRD, principes
// produit).
//
// Sur ordinateur (colonne passeport, ELS-106), le message tutoie et ses
// liens reprennent les mots de la vue Connexion (« Se connecter », « Crée
// ton passeport »). Le téléphone garde ses textes jusqu'au tiroir
// (ELS-113), qui regroupera ces deux versions. Dans les deux cas, les liens
// disent à la connexion d'où l'on vient (state.from) : sur ordinateur, on
// revient à ce passeport ou à ces moments après le succès ; le téléphone
// l'ignore.
import { Link, useLocation } from 'react-router'
import { useDesktop } from '../hooks/use-desktop.js'
import { Icon } from './Icon.jsx'

// Les textes de chaque taille d'écran.
const WORDS = {
  phone: {
    private: 'Votre passeport est privé.',
    explain: 'Connectez-vous pour retrouver vos moments. Écouter reste possible sans compte.',
    login: 'Se connecter',
    register: 'Créer un compte',
  },
  atlas: {
    private: 'Ton passeport est privé.',
    explain: 'Connecte-toi pour retrouver tes moments. Écouter reste possible sans compte.',
    login: 'Se connecter',
    register: 'Crée ton passeport',
  },
}

// Reçoit le titre de l'écran. Renvoie son <h1>, le message et les liens.
export function SignInRequired({ title }) {
  const { pathname, search } = useLocation()
  const words = useDesktop() ? WORDS.atlas : WORDS.phone
  const from = { from: pathname + search }
  return (
    <>
      <header className="screen-header">
        <h1>{title}</h1>
      </header>
      <div className="empty-card">
        <Icon name="lock" size={28} />
        <p className="empty-title">{words.private}</p>
        <p className="empty-text">{words.explain}</p>
      </div>
      <Link className="button-primary button-link" to="/connexion" state={from}>
        {words.login}
      </Link>
      <p className="form-link">
        <Link to="/inscription" state={from}>
          {words.register}
        </Link>
      </p>
    </>
  )
}
