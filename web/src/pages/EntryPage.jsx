// Rôle : l'écran d'entrée d'Elsewhere sur téléphone (ELS-78, ADR-0015),
// repris du prototype de Gabriel : l'antenne en pixel art sur son île, ses
// ondes animées, le nom et le sous-titre, et « Touchez l'antenne pour
// commencer » (« Cliquez sur l'antenne » à la souris, ELS-79). Toucher
// l'antenne ouvre l'écran des lieux, avec la transition en zoom du
// prototype.
//
// Il est placé hors de la mise en page commune (App.jsx) : ni barre
// d'onglets ni mini-lecteur. Aucun son ne démarre ici (RGAA 4.10) : on
// écoute seulement après avoir touché une station.
//
// Sur ordinateur, depuis ELS-101, cet écran n'est plus montré : « / » ouvre
// la carte, et la colonne montre le passeport fermé (ClosedPassport.jsx),
// dont le premier clic lance une radio. L'antenne reste celle du téléphone,
// jusqu'à son propre passeport fermé (ELS-114).
import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Icon } from '../components/Icon.jsx'
import { AntennaIsland } from '../components/PixelArt.jsx'
import { useDesktop } from '../hooks/use-desktop.js'
import { useFinePointer } from '../hooks/use-fine-pointer.js'
import { markEntrySeen, shouldShowEntry } from './entry-session.js'

// Les animations de sortie (index.css, .entry--leaving) : le zoom du
// prototype, ou un simple fondu si la personne a demandé moins
// d'animations. Leur durée n'est écrite que dans le CSS : on attend que
// le navigateur signale leur fin (animationend).
const EXIT_ANIMATIONS = ['entry-zoom-out', 'entry-fade-out']

// Repli, en millisecondes : si aucune animation ne part (navigateur qui
// les ignore, faux navigateur des tests), on ouvre quand même les lieux.
// Plus long que la plus longue sortie (0,9 s).
const EXIT_FALLBACK_MS = 1500

// L'élément d'adresse « / ». Ne reçoit rien. La règle d'affichage est
// dans entry-session.js (à chaque fois sur ordinateur, une fois par séance
// sur téléphone). Renvoie :
// - sur ordinateur, un renvoi vers /lieux (la carte et la vue Écoute) qui
//   demande le passeport fermé (state.closedPassport) quand la règle dit
//   de montrer l'entrée : AtlasShell le lit une fois, et Layout l'efface de
//   l'historique (ELS-101) ;
// - sur téléphone, l'écran d'entrée à l'antenne, sinon un renvoi vers les
//   lieux.
export function EntryRoute() {
  const location = useLocation()
  const isDesktop = useDesktop()
  // La décision est prise une seule fois, à l'arrivée sur « / », avec la
  // largeur de ce moment-là : l'écran ne disparaît pas tout seul quand
  // markEntrySeen() l'a noté vu, ni quand on redimensionne la fenêtre.
  const [showEntry] = useState(() => shouldShowEntry(location.key, { isDesktop }))
  // replace : le bouton « retour » ne ramène pas à « / », qui renverrait
  // aussitôt vers /lieux.
  if (isDesktop) return <Navigate to="/lieux" replace state={showEntry ? { closedPassport: true } : null} />
  if (!showEntry) return <Navigate to="/lieux" replace />
  return <EntryPage />
}

// L'écran lui-même. Ne reçoit rien ; renvoie l'écran.
function EntryPage() {
  const navigate = useNavigate()
  const [isLeaving, setIsLeaving] = useState(false)
  const exitTimer = useRef(null)
  // Souris ou pavé tactile : on clique ; au doigt, on touche (ELS-79).
  const hint = useFinePointer() ? 'Cliquez sur l’antenne pour commencer' : 'Touchez l’antenne pour commencer'

  // Dès qu'il est affiché, l'écran est noté « vu » pour la séance : un
  // rechargement de la page ne le remontre pas.
  useEffect(() => {
    markEntrySeen()
    // Si l'écran disparaît avant la fin de l'animation, on annule la
    // navigation prévue.
    return () => clearTimeout(exitTimer.current)
  }, [])

  // Ouvre les lieux, une seule fois (fin d'animation ou repli). replace :
  // le bouton « retour » du navigateur ne ramène pas à l'écran d'entrée.
  // fromEntry : les lieux apparaissent avec la fin du zoom (Layout.jsx,
  // qui efface aussitôt cet état de l'historique).
  function openPlaces() {
    clearTimeout(exitTimer.current)
    navigate('/lieux', { replace: true, state: { fromEntry: true } })
  }

  // Toucher l'antenne (ou Entrée, ou Espace : c'est un vrai bouton) lance
  // l'animation de sortie (classe entry--leaving) et arme le repli.
  function enter() {
    if (isLeaving) return
    setIsLeaving(true)
    exitTimer.current = setTimeout(openPlaces, EXIT_FALLBACK_MS)
  }

  // Fin d'une animation dans l'écran. Reçoit l'événement ; on ne garde que
  // la fin de la sortie, sur l'écran lui-même (la pulsation de la lumière
  // de l'antenne, animation d'un enfant, remonte aussi jusqu'ici).
  function handleAnimationEnd(event) {
    if (isLeaving && event.target === event.currentTarget && EXIT_ANIMATIONS.includes(event.animationName)) {
      openPlaces()
    }
  }

  return (
    <main className={isLeaving ? 'entry entry--leaving' : 'entry'} onAnimationEnd={handleAnimationEnd}>
      {/* Toute l'antenne est le bouton : une grande zone à toucher. Son nom
          accessible est la consigne écrite dessous (aria-labelledby), la
          même que ce qu'on lit à l'écran. */}
      <button type="button" id="entry-button" className="entry__antenna" aria-labelledby="entry-hint" onClick={enter}>
        <AntennaIsland />
        {/* La lumière de l'antenne, qui pulse en CSS par-dessus l'image.
            Les ondes sont déjà dessinées dans l'image : on n'en ajoute pas. */}
        <span className="entry__beacon" aria-hidden="true" />
      </button>
      <h1 className="entry__title">Elsewhere</h1>
      <p className="entry__subtitle">Écoutez ce qui passe ailleurs, maintenant. Sans compte.</p>
      {/* Une étiquette (label) reliée au bouton : toucher la consigne
          touche aussi l'antenne. Son texte, qui nomme aussi le bouton,
          suit le pointeur (useFinePointer). */}
      <label id="entry-hint" htmlFor="entry-button" className="entry__hint">
        <Icon name="tap" size={32} />
        {hint}
      </label>
    </main>
  )
}
