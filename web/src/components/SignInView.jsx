// Rôle : la vue Connexion de la colonne passeport, sur ordinateur (ELS-106,
// refonte Atlas, maquette docs/design/atlas/telephone-connexion.html pour
// le contenu : e-mail et mot de passe ; la maquette d'ordinateur montre un
// lien par e-mail, ELS-108, en attente). Les adresses /connexion et
// /inscription l'affichent (LoginPage.jsx, RegisterPage.jsx), et /compte y
// mène quand personne n'est connecté. Sur téléphone, ces adresses gardent
// leurs écrans actuels jusqu'au tiroir (ELS-113).
//
//   ← Retour à l'écoute                     ← lien bleu ciel, fond encre
//   Fais tamponner ton passeport
//   Sans compte, tu écoutes déjà…
//   [ Se connecter ][ Créer mon passeport ]   ← deux liens, un par adresse
//   le formulaire de l'onglet ouvert         ← LoginForm ou RegisterForm
//
// Les onglets sont deux liens, et non le motif ARIA « tablist » : chaque
// onglet a sa propre adresse, donc changer d'onglet, c'est naviguer. Un
// lien le dit déjà au lecteur d'écran et au clavier (Tab, Entrée), et le
// bouton retour du navigateur revient à l'onglet précédent. Le motif
// « tablist » sert à des panneaux d'une même page ; il demanderait de
// coder les flèches du clavier pour un résultat moins juste. L'onglet
// ouvert porte aria-current="page".
//
// La vue de départ (d'où l'on a ouvert la connexion) voyage dans l'état de
// navigation ({ from }) ; les onglets la transmettent. Après le succès, on
// y revient (passport/return-to.js), la vue Écoute par défaut. Le moment
// tamponné sans compte part tout seul : KeepMomentProvider, monté une fois
// dans AtlasShell (depuis ELS-98), l'envoie dès que le membre est connecté
// (ELS-26).
import { useEffect, useRef } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { returnPathAfterSignIn } from '../passport/return-to.js'
import { readPendingMoment } from '../player/pending-moment.js'
import { Icon } from './Icon.jsx'
import { LoginForm } from './LoginForm.jsx'
import { PendingMomentNote } from './PendingMomentNote.jsx'
import { RegisterForm } from './RegisterForm.jsx'

// Les deux onglets, dans l'ordre d'affichage.
const TABS = [
  { tab: 'login', to: '/connexion', label: 'Se connecter' },
  { tab: 'register', to: '/inscription', label: 'Créer mon passeport' },
]

// Reçoit tab, l'onglet ouvert : 'login' ou 'register'. Renvoie la vue, ou
// mène à la vue de départ si le membre est connecté (y compris juste après
// sa connexion ou son inscription).
export function SignInView({ tab }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  const from = location.state?.from
  const currentTabRef = useRef(null)

  // Accessibilité : changer d'onglet change d'adresse, et la vue est
  // redessinée ; sans ceci, le focus retomberait en haut de la page. Le
  // lien d'onglet le pose dans l'état (viaTab) : on rend le focus à
  // l'onglet ouvert, comme si la personne n'avait pas quitté le bouton.
  const viaTab = Boolean(location.state?.viaTab)
  useEffect(() => {
    if (viaTab) currentTabRef.current?.focus()
  }, [viaTab, location.key])

  // On attend que l'API ait dit qui est connecté : sinon un membre connecté
  // verrait le formulaire un instant avant d'être renvoyé.
  if (isLoading) return <p role="status">Chargement…</p>
  // replace : la connexion ne reste pas dans l'historique, le bouton retour
  // ne ramène pas à un formulaire devenu inutile.
  // Un moment attend d'être tamponné (ADR-0011) : sur téléphone, le retour
  // ouvre le tiroir à mi-hauteur (state.drawer, ELS-110), sur la vue
  // Écoute qui en affiche la confirmation. L'ordinateur ignore cet état.
  // Lu ici, pendant l'affichage : le moment n'est envoyé qu'après, par
  // KeepMomentProvider.
  if (user) {
    const state = readPendingMoment() ? { drawer: 'half' } : null
    return <Navigate to={returnPathAfterSignIn(from)} replace state={state} />
  }

  const isLogin = tab === 'login'

  return (
    <div className="sign-in">
      {/* La vue a son rendu Atlas : elle pose elle-même son lien de
          retour, la colonne n'en ajoute pas. */}
      <Link className="back-link sign-in__back" to="/lieux">
        <Icon name="back" />
        Retour à l’écoute
      </Link>
      <h1 className="sign-in__title">Fais tamponner ton passeport</h1>
      <p className="sign-in__lead">
        Sans compte, tu écoutes déjà toutes les radios. Avec un compte, tes moments gardés te suivent sur tous
        tes appareils.
      </p>

      <nav className="sign-in__tabs" aria-label="Se connecter ou créer mon passeport">
        {TABS.map((item) => {
          const isCurrent = item.tab === tab
          return (
            <Link
              key={item.tab}
              ref={isCurrent ? currentTabRef : undefined}
              className="sign-in__tab"
              to={item.to}
              // La vue de départ suit d'un onglet à l'autre.
              state={{ from, viaTab: true }}
              aria-current={isCurrent ? 'page' : undefined}
            >
              {item.label}
            </Link>
          )
        })}
      </nav>

      <PendingMomentNote atlas when={isLogin ? 'dès ta connexion' : 'dès ton passeport créé'} />

      {/* key : changer d'onglet repart d'un formulaire vide, sans erreur
          affichée de l'autre onglet. */}
      {isLogin ? <LoginForm key="login" atlas /> : <RegisterForm key="register" atlas />}
    </div>
  )
}
