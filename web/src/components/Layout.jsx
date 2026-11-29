// Rôle : la mise en page commune à tous les écrans, mobile d'abord : une
// colonne de la largeur d'un téléphone (390 px dans les maquettes), le
// contenu de l'écran au-dessus, la barre d'onglets en bas.
// Le lecteur commun (ELS-25) entoure le tout : il reste en place d'un
// écran à l'autre, et son mini-lecteur s'affiche au-dessus des onglets.
//
// Sur ordinateur (1024 px de large et plus, ELS-79, ADR-0016), les mêmes
// éléments changent de forme par le CSS seulement (index.css) : la barre
// d'onglets devient un menu à gauche, le mini-lecteur une barre de lecture
// en bas, sur toute la largeur. Un seul composant de chaque, donc un seul
// jeu de liens pour un lecteur d'écran.
//
// Ordre dans la page, qui est aussi l'ordre de lecture et de la touche
// Tab : le lien d'évitement, le menu, le contenu, puis le mini-lecteur.
import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { PlayerProvider } from '../player/PlayerProvider.jsx'
import { MiniPlayer } from './MiniPlayer.jsx'
import { TabBar } from './TabBar.jsx'

// Ne reçoit rien. <Outlet /> est l'emplacement où React Router place l'écran
// de l'adresse actuelle (voir App.jsx).
// En arrivant de l'écran d'entrée (ELS-78), l'écran apparaît avec la fin
// du zoom du prototype (classe screen--arrive, index.css).
export function Layout() {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  // L'écran d'entrée est hors de cette mise en page : Layout s'affiche
  // pour la première fois quand on en sort. On note donc l'arrivée ici,
  // une fois, à l'affichage.
  const [isArriving, setIsArriving] = useState(() => Boolean(state?.fromEntry))
  const cameFromEntry = Boolean(state?.fromEntry)
  const mainRef = useRef(null)

  // On efface aussitôt fromEntry de l'historique (même adresse, sans état) :
  // recharger la page ou y revenir par « retour » ne rejoue pas l'animation.
  useEffect(() => {
    if (cameFromEntry) navigate(pathname, { replace: true, state: null })
  }, [cameFromEntry, navigate, pathname])

  // Fin de l'animation d'arrivée : la classe s'en va. Les animations des
  // écrans (forme d'onde, lueur du lecteur) remontent aussi jusqu'ici :
  // on ne garde que celle de <main> lui-même.
  function handleAnimationEnd(event) {
    if (event.target === event.currentTarget) setIsArriving(false)
  }

  // Le lien d'évitement (RGAA 12.7) : il donne le focus au contenu, pour
  // ne pas traverser le menu à chaque écran. On donne le focus nous-mêmes
  // au lieu de suivre l'ancre « #contenu » : l'adresse ne change pas, et
  // l'historique du navigateur non plus.
  function skipToContent(event) {
    event.preventDefault()
    mainRef.current?.focus()
  }

  return (
    <PlayerProvider>
      <div className="app-shell">
        <a href="#contenu" className="skip-link" onClick={skipToContent}>
          Aller au contenu
        </a>
        <TabBar />
        {/* tabIndex -1 : le contenu peut recevoir le focus par le lien
            d'évitement, sans devenir une étape de la touche Tab. */}
        <main
          id="contenu"
          ref={mainRef}
          tabIndex={-1}
          className={isArriving ? 'screen screen--arrive' : 'screen'}
          onAnimationEnd={handleAnimationEnd}
        >
          <Outlet />
        </main>
        <MiniPlayer />
      </div>
    </PlayerProvider>
  )
}
