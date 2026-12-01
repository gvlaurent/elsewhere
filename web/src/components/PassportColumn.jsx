// Rôle : la colonne passeport, à droite de la carte, sur ordinateur
// (ELS-97, refonte Atlas). De haut en bas :
//
//   Passeport                         (J)   ← en-tête : titre et bouton rond
//   ┌──────────────────────────────────┐
//   │ la vue de l'adresse (<Outlet />) │   ← Écoute, Passeport, Mes moments,
//   └──────────────────────────────────┘     Compte ou Connexion
//   (⏸) Lagos · 22 h 58 — Cool FM           ← mini-lecteur, hors vue Écoute
//
// La vue affichée est celle de l'adresse (passport/passport-views.js) :
// changer de vue, c'est naviguer, sans recharger la page ni couper le son,
// et le bouton retour du navigateur revient à la vue précédente. Pour
// l'instant, les vues reprennent les écrans existants (PassportPage,
// MomentsPage) ; leur nouveau rendu viendra avec ELS-103 et 104 (la vue
// Écoute a le sien depuis ELS-100, la vue Compte depuis ELS-105, la vue
// Connexion, SignInView, depuis ELS-106).
//
// « Garder ce moment » est fourni une seule fois, par KeepMomentProvider
// (qui appelle useKeepMoment), et lu par la vue Écoute avec
// useSharedKeepMoment. Depuis ELS-98, le fournisseur est posé un cran plus
// haut, dans AtlasShell : il entoure la colonne et la carte, qui passe une
// ville en pointillé dès qu'un moment y est gardé.
//
// Le titre dit « Passeport » pour tous : l'API ne connaît pas de prénom
// (un membre, c'est un e-mail), et on n'en invente pas. Le bouton rond
// montre l'initiale de l'e-mail quand on est connecté, entourée d'un
// anneau rose quand la vue Compte est ouverte (ELS-105).
import { useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { hasAtlasPage, viewForPath } from '../passport/passport-views.js'
import { Icon } from './Icon.jsx'
import { PassportMiniPlayer } from './PassportMiniPlayer.jsx'

// Reçoit mainRef, la référence de la zone de la vue (le lien d'évitement
// de Layout.jsx lui donne le focus). Renvoie la colonne.
export function PassportColumn({ mainRef }) {
  const { pathname, search, state } = useLocation()
  const { user, loadError } = useAuth()
  // Si l'API n'a pas pu dire qui est connecté (ELS-69), on mène au compte,
  // qui affiche le message et « Réessayer » : on ne renvoie pas un membre
  // vers la connexion (même règle que la barre d'onglets du téléphone).
  const isSignedIn = Boolean(user || loadError)
  const view = viewForPath(pathname, { isSignedIn })
  const isListening = view === 'listen'
  // ELS-106 : la vue de départ, transmise à la connexion par le bouton
  // rond pour y revenir après le succès. Déjà dans la vue Connexion, on
  // garde celle d'avant (sinon on reviendrait à la connexion elle-même).
  const from = view === 'login' ? state?.from : pathname + search
  // Les vues qui ont reçu leur rendu Atlas (passport-views.js) posent
  // elles-mêmes leurs pages claires sur le fond encre, avec leur propre
  // lien de retour : la colonne ne leur ajoute ni page claire ni « Retour
  // à l'écoute ».
  const isAtlasPage = hasAtlasPage(view)
  const shouldFocusView = Boolean(state?.focusView)

  // Une vue qui vient de remplacer la précédente après un clic (la
  // déconnexion, ELS-105) le demande par l'état de l'adresse (focusView) :
  // le bouton cliqué a disparu, et sans cela le focus retomberait sur
  // <body>. On le donne à la zone de la vue, toujours montée, après
  // l'affichage (d'où l'effet).
  useEffect(() => {
    if (shouldFocusView) mainRef.current?.focus()
  }, [shouldFocusView, mainRef])

  // Une section nommée, et non un <aside> comme sur la maquette : la vue
  // est le <main> de la page, et un <main> ne peut pas être dans un <aside>.
  return (
    <section className="passport-column" aria-label="Passeport">
      <header className="passport-column__header">
        <p className="passport-column__title">Passeport</p>
        <AccountButton user={user} isSignedIn={isSignedIn} isCurrent={view === 'account'} from={from} />
      </header>
      {/* tabIndex -1 : la vue peut recevoir le focus par le lien
          d'évitement, sans devenir une étape de la touche Tab. */}
      {/* ELS-100 : dans la vue Écoute, la page claire s'arrête après le
          lecteur (la carte claire de ListenView) ; dessous, le fond encre
          de la colonne. Les autres vues gardent leur page claire entière. */}
      <main
        id="contenu"
        ref={mainRef}
        tabIndex={-1}
        // Une classe par vue au rendu Atlas (--listen, --account, --login) :
        // chaque vue y pose son rendu (ELS-100, ELS-105, ELS-106).
        className={isAtlasPage ? `passport-column__view passport-column__view--${view}` : 'passport-column__view'}
      >
        {!isAtlasPage && (
          <Link className="back-link passport-column__back" to="/lieux">
            <Icon name="back" />
            Retour à l’écoute
          </Link>
        )}
        <Outlet />
      </main>
      {/* Dans la vue Écoute, le lecteur est déjà là en grand : un seul
          bouton lecture visible à la fois. */}
      {!isListening && <PassportMiniPlayer />}
    </section>
  )
}

// Le bouton rond de l'en-tête. C'est un lien (il change d'adresse), dessiné
// comme un bouton. Reçoit le membre connecté (ou null) et isSignedIn ;
// isCurrent : true quand la vue Compte est ouverte ; from : la vue de
// départ (ELS-106). Renvoie le lien : vers le compte avec l'initiale de
// l'e-mail si l'on est connecté, vers la connexion avec une silhouette
// sinon, en lui disant d'où l'on vient.
function AccountButton({ user, isSignedIn, isCurrent, from }) {
  const initial = user?.email?.charAt(0).toUpperCase()
  return (
    <Link
      to={isSignedIn ? '/compte' : '/connexion'}
      state={isSignedIn ? undefined : { from }}
      className="passport-column__account"
      aria-label={isSignedIn ? 'Mon compte' : 'Me connecter'}
      // aria-current="page" dit au lecteur d'écran « page actuelle », et
      // index.css y accroche l'anneau rose : un seul repère pour les deux.
      aria-current={isCurrent ? 'page' : undefined}
    >
      {/* L'initiale est décorative : le nom du lien est dans aria-label. */}
      {initial ? <span aria-hidden="true">{initial}</span> : <Icon name="user" size={22} />}
    </Link>
  )
}
