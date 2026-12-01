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
// et le bouton retour du navigateur revient à la vue précédente. Depuis
// ELS-104, les cinq vues ont leur rendu Atlas (Écoute ELS-100, Passeport
// ELS-103, Compte ELS-105, Connexion ELS-106, Mes moments ELS-104) : chacune
// pose son lien de retour et ses pages claires sur le fond encre. Seule
// une adresse sans vue (la page « introuvable ») reçoit encore de la
// colonne une page claire et « Retour à l'écoute ».
//
// « Garder ce moment » est fourni une seule fois, par KeepMomentProvider
// (qui appelle useKeepMoment), et lu par la vue Écoute avec
// useSharedKeepMoment. Depuis ELS-98, le fournisseur est posé un cran plus
// haut, dans AtlasShell : il entoure la colonne et la carte, qui passe une
// ville en pointillé dès qu'un moment y est gardé.
//
// Le passeport fermé (ELS-101) : à l'ouverture par « / », AtlasShell passe
// la couverture (cover). Elle prend toute la colonne, sans en-tête ni
// mini-lecteur, à la place de la vue : la vue de l'adresse (l'Écoute) n'est
// pas montée tant qu'elle est là, et la page garde un seul <h1>.
//
// Changer de vue ne perd pas le focus et s'annonce (ELS-107, vérification
// au clavier) : si l'élément de la colonne qui avait le focus a disparu
// avec l'ancienne vue (« Tout le passeport », « Se déconnecter »…), le
// focus va à la zone de la vue, où la touche Tab reprend. Jamais dans les
// autres cas (un clic de souris sur la carte, qui laisse le focus sur la
// page) : la page ne défile pas vers la colonne sans raison ; et une zone
// annoncée (aria-live) dit le nom de la nouvelle vue au lecteur d'écran, même quand le focus
// reste en place (bouton rond de l'en-tête, recherche au-dessus de la carte).
//
// Le titre dit « Passeport » pour tous : l'API ne connaît pas de prénom
// (un membre, c'est un e-mail), et on n'en invente pas. Le bouton rond
// (PassportAccountButton.jsx) montre l'initiale de l'e-mail quand on est
// connecté, entourée d'un anneau rose quand la vue Compte est ouverte
// (ELS-105).
//
// Depuis ELS-110, ce que la colonne partage avec le tiroir du téléphone
// (PassportDrawer.jsx) est écrit une fois : la vue de l'adresse, l'annonce
// et le focus (passport/use-passport-view.js), le bouton rond, et les
// fournisseurs posés autour (PassportProviders.jsx).
import { useRef } from 'react'
import { Link, Outlet } from 'react-router'
import { useFocusAfterViewChange, usePassportView, useViewAnnouncement } from '../passport/use-passport-view.js'
import { Icon } from './Icon.jsx'
import { PassportAccountButton } from './PassportAccountButton.jsx'
import { PassportMiniPlayer } from './PassportMiniPlayer.jsx'

// Reçoit mainRef, la référence de la zone de la vue (le lien d'évitement
// de Layout.jsx lui donne le focus), et cover : la couverture du passeport
// fermé à montrer à la place de la vue, ou null. Renvoie la colonne.
export function PassportColumn({ mainRef, cover = null }) {
  const { view, user, isSignedIn, from } = usePassportView()
  const isListening = view === 'listen'
  // Une adresse sans vue (la page « introuvable ») : la seule à qui la
  // colonne pose une page claire et « Retour à l'écoute ». Les cinq vues
  // posent les leurs.
  const isNotFound = view === null
  // Ce que montre la colonne : la couverture (ELS-101) ou une vue (null
  // pour la page introuvable).
  const shownView = cover ? 'cover' : view
  const announced = useViewAnnouncement(shownView)
  // La colonne (les deux <section> possibles : couverture ou vues).
  const sectionRef = useRef(null)
  useFocusAfterViewChange({ shownView, mainRef, sectionRef })

  // Le passeport fermé : la couverture seule, dans la même zone de contenu
  // (le lien d'évitement y mène aussi).
  if (cover) {
    return (
      <section ref={sectionRef} className="passport-column passport-column--closed" aria-label="Passeport">
        <main id="contenu" ref={mainRef} tabIndex={-1} className="passport-column__view passport-column__view--cover">
          {cover}
        </main>
      </section>
    )
  }

  // Une section nommée, et non un <aside> comme sur la maquette : la vue
  // est le <main> de la page, et un <main> ne peut pas être dans un <aside>.
  return (
    <section ref={sectionRef} className="passport-column" aria-label="Passeport">
      {/* La zone annoncée (ELS-107) : toujours présente, pour que le lecteur
          d'écran dise ce qui s'y écrit. Masquée à l'écran. */}
      <p className="visually-hidden" aria-live="polite" data-testid="view-announcer">
        {announced}
      </p>
      <header className="passport-column__header">
        <p className="passport-column__title">Passeport</p>
        <PassportAccountButton user={user} isSignedIn={isSignedIn} isCurrent={view === 'account'} from={from} />
      </header>
      {/* tabIndex -1 : la vue peut recevoir le focus par le lien
          d'évitement, sans devenir une étape de la touche Tab. */}
      <main
        id="contenu"
        ref={mainRef}
        tabIndex={-1}
        // Une classe par vue (--listen, --passport, --moments, --account,
        // --login) : chaque vue y pose son rendu. --page : la page claire de
        // l'adresse sans vue.
        className={`passport-column__view passport-column__view--${isNotFound ? 'page' : view}`}
      >
        {isNotFound && (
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
