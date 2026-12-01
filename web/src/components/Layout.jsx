// Rôle : la mise en page commune à tous les écrans, mobile d'abord : une
// colonne de la largeur d'un téléphone (390 px dans les maquettes), le
// contenu de l'écran au-dessus, la barre d'onglets en bas.
// Le lecteur commun (ELS-25) entoure le tout : il reste en place d'un
// écran à l'autre, et son mini-lecteur s'affiche au-dessus des onglets.
//
// Sur ordinateur (64rem de large et plus, useDesktop), la refonte Atlas
// (ELS-97) remplace cette mise en page par la coquille AtlasShell : la
// carte à gauche, la colonne passeport à droite, avec son mini-lecteur. Il
// n'y a plus ni barre d'onglets ni bandeau de lecture sur ordinateur. Le
// téléphone garde sa mise en page tant que le tiroir (ELS-110) n'est pas
// fait.
//
// Le lecteur (PlayerProvider) entoure les deux versions : passer de l'une
// à l'autre (fenêtre agrandie ou rétrécie) change ce qui est dessiné
// dessous, jamais le lecteur ni son élément audio. Le son continue.
//
// Ordre dans la page, qui est aussi l'ordre de lecture et de la touche
// Tab : le lien d'évitement, puis, sur téléphone, le menu, le contenu et
// le mini-lecteur ; sur ordinateur, la carte puis la colonne.
import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { useDesktop } from '../hooks/use-desktop.js'
import { PlayerProvider } from '../player/PlayerProvider.jsx'
import { AtlasShell } from './AtlasShell.jsx'
import { MiniPlayer } from './MiniPlayer.jsx'
import { TabBar } from './TabBar.jsx'

// Ne reçoit rien. <Outlet /> est l'emplacement où React Router place l'écran
// de l'adresse actuelle (voir App.jsx).
// En arrivant de l'écran d'entrée du téléphone (ELS-78), l'écran apparaît
// avec la fin du zoom du prototype (classe screen--arrive, index.css). Sur
// ordinateur, <Outlet /> est dans la colonne passeport (PassportColumn.jsx),
// et l'entrée est le passeport fermé (ELS-101), sans zoom.
export function Layout() {
  const { pathname, state } = useLocation()
  // La largeur est suivie : agrandir la fenêtre passe d'une version à
  // l'autre, sous le même lecteur.
  const isDesktop = useDesktop()
  const navigate = useNavigate()
  // L'écran d'entrée est hors de cette mise en page : Layout s'affiche
  // pour la première fois quand on en sort. On note donc l'arrivée ici,
  // une fois, à l'affichage.
  const [isArriving, setIsArriving] = useState(() => Boolean(state?.fromEntry))
  // fromEntry : la sortie de l'antenne du téléphone ; closedPassport : le
  // passeport fermé de l'ordinateur, demandé par EntryRoute et lu une fois
  // par AtlasShell (ELS-101).
  const cameFromEntry = Boolean(state?.fromEntry || state?.closedPassport)
  const mainRef = useRef(null)

  // On efface aussitôt ces marques de l'historique (même adresse, sans
  // état) : recharger la page ou y revenir par « retour » ne rejoue ni
  // l'animation ni la couverture (ELS-80 : seule une ouverture par « / »
  // la montre).
  useEffect(() => {
    if (cameFromEntry) navigate(pathname, { replace: true, state: null })
  }, [cameFromEntry, navigate, pathname])

  // Fin de l'animation d'arrivée : la classe s'en va. Les animations des
  // écrans (forme d'onde, lueur du lecteur) remontent aussi jusqu'ici :
  // on ne garde que celle de l'élément qui porte la classe (<main>).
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

  const skipLink = (
    <a href="#contenu" className="skip-link" onClick={skipToContent}>
      Aller au contenu
    </a>
  )

  // Un seul PlayerProvider, toujours au même endroit, pour les deux
  // versions : React le garde d'un affichage à l'autre, donc l'élément
  // audio n'est jamais recréé quand la largeur change.
  return (
    <PlayerProvider>
      {isDesktop ? (
        <>
          {skipLink}
          <AtlasShell mainRef={mainRef} />
        </>
      ) : (
        <div className="app-shell">
          {skipLink}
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
      )}
    </PlayerProvider>
  )
}
