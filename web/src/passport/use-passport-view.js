// Rôle : ce que partagent les deux conteneurs du passeport (ELS-110) : la
// colonne de l'ordinateur (PassportColumn.jsx) et le tiroir du téléphone
// (PassportDrawer.jsx). Les vues sont écrites une seule fois ; seul leur
// conteneur change. Trois crochets React :
//
// - usePassportView : la vue de l'adresse (passport-views.js), qui est
//   connecté, et la vue de départ à transmettre à la connexion ;
// - useViewAnnouncement : le texte de la zone annoncée (aria-live) qui dit
//   le nom de la nouvelle vue au lecteur d'écran (ELS-107) ;
// - useFocusAfterViewChange : si l'élément qui avait le focus a disparu
//   avec l'ancienne vue, le focus va à la zone de la vue (ELS-107).
//
// Sortis de PassportColumn.jsx par ELS-110, sans changer leur règle.
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useAuth } from '../auth/auth-context.js'
import { viewForPath, viewName } from './passport-views.js'

// Ne reçoit rien. Renvoie { view, user, isSignedIn, from } :
// - view : la vue de l'adresse ('listen', 'passport', 'moments',
//   'account', 'login'), ou null pour une adresse sans vue ;
// - user : le membre connecté, ou null ;
// - isSignedIn : true pour un membre, et aussi quand l'API n'a pas pu dire
//   qui est connecté (ELS-69) : on mène alors au compte, qui affiche le
//   message et « Réessayer », sans renvoyer un membre vers la connexion ;
// - from : la vue de départ, transmise à la connexion par le bouton rond
//   pour y revenir après le succès (ELS-106). Déjà dans la vue Connexion,
//   on garde celle d'avant (sinon on reviendrait à la connexion elle-même).
export function usePassportView() {
  const { pathname, search, state } = useLocation()
  const { user, loadError } = useAuth()
  const isSignedIn = Boolean(user || loadError)
  const view = viewForPath(pathname, { isSignedIn })
  const from = view === 'login' ? state?.from : pathname + search
  return { view, user, isSignedIn, from }
}

// Reçoit la vue montrée (une vue, null pour la page introuvable, ou
// 'cover' pour le passeport fermé de l'ordinateur). Renvoie le texte de la
// zone annoncée : le nom de la nouvelle vue après un changement, '' au
// premier affichage et à la fermeture de la couverture (AtlasShell donne
// alors le focus à la vue Écoute).
export function useViewAnnouncement(shownView) {
  // Ajusté pendant l'affichage (le modèle « ajuster l'état quand une
  // donnée change » de React) plutôt que dans un effet.
  const [announced, setAnnounced] = useState({ view: shownView, text: '' })
  if (announced.view !== shownView) {
    const text = announced.view === 'cover' ? '' : viewName(shownView)
    setAnnounced({ view: shownView, text })
  }
  return announced.text
}

// Reçoit { shownView, mainRef, sectionRef } : la vue montrée, la zone de
// la vue (qui reçoit le focus) et le conteneur entier. Ne renvoie rien.
//
// Après un changement de vue, si le focus est retombé sur <body> parce que
// l'élément du conteneur qui l'avait a disparu avec l'ancienne vue
// (« Tout le passeport », « Se déconnecter »…), on le donne à la zone de
// la vue : sans cela, le clavier repartirait du haut de la page. Un focus
// resté ailleurs (bouton rond, recherche, carte), ou déjà sur <body> avant
// (un clic de souris qui ne donne pas le focus, comme sur Safari), ne
// bouge pas.
export function useFocusAfterViewChange({ shownView, mainRef, sectionRef }) {
  const previousView = useRef(shownView)
  // Le dernier élément du conteneur à avoir reçu le focus (null si le focus
  // est allé hors du conteneur).
  const lastFocusedRef = useRef(null)

  // Retient où est le focus, à chaque fois qu'il bouge dans la page :
  // focusin remonte jusqu'au document, contrairement à focus. Branché une
  // fois, retiré quand le conteneur disparaît.
  useEffect(() => {
    function remember(event) {
      lastFocusedRef.current = sectionRef.current?.contains(event.target) ? event.target : null
    }
    document.addEventListener('focusin', remember)
    return () => document.removeEventListener('focusin', remember)
  }, [sectionRef])

  // Dans un effet : la nouvelle vue doit être affichée pour recevoir le
  // focus. isConnected : l'élément n'est plus dans la page.
  useEffect(() => {
    const before = previousView.current
    previousView.current = shownView
    if (before === shownView || before === 'cover' || shownView === 'cover') return
    const focused = document.activeElement
    const isLost = !focused || focused === document.body
    const lastFocused = lastFocusedRef.current
    if (isLost && lastFocused && !lastFocused.isConnected) mainRef.current?.focus()
  }, [shownView, mainRef])
}
