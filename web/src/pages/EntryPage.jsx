// Rôle : l'écran d'entrée d'Elsewhere (ELS-78, ADR-0015), repris du
// prototype de Gabriel : l'antenne en pixel art sur son île, ses ondes
// animées, le nom et le sous-titre, et « Touchez l'antenne pour
// commencer ». Toucher l'antenne ouvre l'écran des lieux, avec la
// transition en zoom du prototype.
//
// Il est placé hors de la mise en page commune (App.jsx) : ni barre
// d'onglets ni mini-lecteur. Aucun son ne démarre ici (RGAA 4.10) : on
// écoute seulement après avoir touché une station.
import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Icon } from '../components/Icon.jsx'
import { AntennaIsland } from '../components/PixelArt.jsx'
import { markEntrySeen, shouldShowEntry } from './entry-session.js'

// Durée de la sortie, en millisecondes : le zoom du prototype, ou un
// simple fondu si la personne a demandé moins d'animations à son système.
// Ces durées doivent rester égales à celles de .entry--leaving dans
// index.css.
const ZOOM_EXIT_MS = 900
const FADE_EXIT_MS = 250

// L'élément d'adresse « / ». Ne reçoit rien ; renvoie l'écran d'entrée au
// premier passage par « / » de la séance, sinon une redirection vers les
// lieux (la règle est dans entry-session.js).
export function EntryRoute() {
  const location = useLocation()
  // La décision est prise une seule fois, à l'arrivée sur « / » : l'écran
  // ne disparaît pas tout seul quand markEntrySeen() l'a noté vu.
  const [showEntry] = useState(() => shouldShowEntry(location.key))
  if (!showEntry) return <Navigate to="/lieux" replace />
  return <EntryPage />
}

// L'écran lui-même. Ne reçoit rien ; renvoie l'écran.
function EntryPage() {
  const navigate = useNavigate()
  const [isLeaving, setIsLeaving] = useState(false)
  const exitTimer = useRef(null)

  // Dès qu'il est affiché, l'écran est noté « vu » pour la séance : un
  // rechargement de la page ne le remontre pas.
  useEffect(() => {
    markEntrySeen()
    // Si l'écran disparaît avant la fin de l'animation, on annule la
    // navigation prévue.
    return () => clearTimeout(exitTimer.current)
  }, [])

  // Toucher l'antenne (ou Entrée, ou Espace : c'est un vrai bouton). On
  // joue la sortie, puis on ouvre les lieux. replace : le bouton « retour »
  // du navigateur ne ramène pas à l'écran d'entrée. fromEntry : les lieux
  // apparaissent avec la fin du zoom (Layout.jsx).
  function enter() {
    if (isLeaving) return
    setIsLeaving(true)
    exitTimer.current = setTimeout(
      () => navigate('/lieux', { replace: true, state: { fromEntry: true } }),
      prefersReducedMotion() ? FADE_EXIT_MS : ZOOM_EXIT_MS,
    )
  }

  return (
    <main className={isLeaving ? 'entry entry--leaving' : 'entry'}>
      {/* Toute l'antenne est le bouton : une grande zone à toucher. Son nom
          accessible est la consigne écrite dessous (aria-labelledby), la
          même que ce qu'on lit à l'écran. */}
      <button type="button" id="entry-button" className="entry__antenna" aria-labelledby="entry-hint" onClick={enter}>
        <AntennaIsland />
        {/* La lumière de l'antenne et ses ondes, animées en CSS
            par-dessus l'image, comme dans le prototype. */}
        <span className="entry__beacon" aria-hidden="true" />
        <span className="entry__ring" aria-hidden="true" />
        <span className="entry__ring entry__ring--2" aria-hidden="true" />
        <span className="entry__ring entry__ring--3" aria-hidden="true" />
      </button>
      <h1 className="entry__title">Elsewhere</h1>
      <p className="entry__subtitle">Écoutez ce qui passe ailleurs, maintenant. Sans compte.</p>
      {/* Une étiquette (label) reliée au bouton : toucher la consigne
          touche aussi l'antenne. */}
      <label id="entry-hint" htmlFor="entry-button" className="entry__hint">
        <Icon name="tap" size={32} />
        Touchez l’antenne pour commencer
      </label>
    </main>
  )
}

// Dit si la personne a demandé moins d'animations à son système
// (prefers-reduced-motion). Renvoie un booléen. matchMedia peut manquer
// (faux navigateur des tests) : on répond alors « non ».
function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}
