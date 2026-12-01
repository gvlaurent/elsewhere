// Rôle : la coquille de la version ordinateur de la refonte Atlas (ELS-97,
// ticket parent ELS-95). Elle remplace l'ancienne mise en page (menu à
// gauche, contenu au centre, bandeau de lecture en bas, ELS-79 et ELS-86)
// par deux zones côte à côte :
//
//   ┌──────────────────────────────────┬──────────────────┐
//   │ la carte des lieux               │ la colonne       │
//   │ (PlacesDesktop, avec sa ligne    │ passeport        │
//   │  recherche et thèmes, ELS-99)    │ (PassportColumn) │
//   └──────────────────────────────────┴──────────────────┘
//
// Layout.jsx l'affiche au-delà de 64rem de large (useDesktop) ; en dessous,
// le téléphone garde sa navigation actuelle tant qu'ELS-110 (le tiroir)
// n'est pas fait.
//
// Pourquoi la carte est montée ici, et plus par la route /lieux : elle doit
// rester visible sous toutes les vues de la colonne (Passeport, Mes
// moments, Compte…), et garder son état (lieu, radio et thème choisis)
// quand on change de vue. Montée une seule fois dans la coquille, elle
// n'est jamais redessinée de zéro par un changement d'adresse. La liste
// des lieux est donc lue ici, une fois.
//
// « Garder ce moment » (KeepMomentProvider) est fourni ici depuis ELS-98,
// et plus dans la colonne : il entoure la carte et la colonne, une seule
// fois. La vue Écoute s'en sert pour garder un moment ; la carte, pour
// passer la ville en pointillé dès que le moment est gardé, sans recharger
// la page. Toujours monté sur ordinateur, quelle que soit la vue : un moment
// en attente (retour de l'inscription ou de la connexion, ADR-0011) part
// donc une seule fois, même si l'on arrive sur une autre vue que l'Écoute.
//
// Juste dessous, MemberMomentsProvider (ELS-116) : les moments du membre,
// lus une seule fois pour la carte (villes en pointillé), la vue Écoute et
// la vue Passeport (tampons de la semaine), relus après chaque tampon. Il
// est posé ici, et pas dans KeepMomentProvider, pour que player/ ne
// dépende pas de passport/.
//
// Encore dessous, MapChoiceProvider (ELS-104) : le choix sur la carte (la
// ville, le thème du filtre, le cache des radios des villes et la règle du
// son), calculé une seule fois pour la carte et la colonne. La vue Mes
// moments s'en sert pour choisir la ville d'un moment et relancer sa
// radio pendant le clic, avec le même cache que la carte. Il reçoit la
// liste des lieux lue ici. Le tiroir du téléphone (ELS-110) le posera au
// même niveau.
//
// Le lecteur (PlayerProvider) n'est pas ici : il entoure la coquille dans
// Layout.jsx, au-dessus des versions ordinateur et téléphone. Passer de
// l'une à l'autre ne recrée jamais l'élément audio.
//
// Le passeport fermé (ELS-101) : à l'ouverture par « / », EntryRoute
// renvoie ici avec state.closedPassport, et la colonne montre la couverture
// (ClosedPassport.jsx) au lieu de la vue. La carte est déjà là. La coquille
// garde « la couverture est ouverte » et la ferme dès qu'une radio joue,
// quel que soit le geste (bouton de la couverture, ville de la carte,
// recherche) : la colonne passe alors sur la vue Écoute, et le focus va à
// son premier contrôle (le bouton lecture/pause).
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { getPlaces } from '../api/places-api.js'
import { useApiData } from '../hooks/use-api-data.js'
import { usePlayer } from '../player/player-context.js'
import { MapChoiceProvider } from '../map/MapChoiceProvider.jsx'
import { PlacesDesktop } from '../pages/PlacesDesktop.jsx'
import { MemberMomentsProvider } from '../passport/MemberMomentsProvider.jsx'
import { KeepMomentProvider } from '../player/KeepMomentProvider.jsx'
import { ClosedPassport } from './ClosedPassport.jsx'
import { PassportColumn } from './PassportColumn.jsx'

// Les éléments qui reçoivent le focus au clavier : le premier, dans la vue
// Écoute, est son premier contrôle visible (le bouton lecture/pause, ou
// « Réessayer » si le flux est en panne).
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled])'

// Reçoit mainRef (la référence de la zone de contenu, que le lien
// d'évitement de Layout.jsx met au focus). Renvoie la carte et la colonne.
export function AtlasShell({ mainRef }) {
  const { status, data: places, error, retry } = useApiData(getPlaces)
  const location = useLocation()
  const player = usePlayer()
  // Lu une seule fois, au premier affichage : Layout efface aussitôt
  // closedPassport de l'historique, et un rechargement ne le remontre pas.
  const [isCoverOpen, setIsCoverOpen] = useState(() => Boolean(location.state?.closedPassport))
  const wasCoverOpen = useRef(isCoverOpen)

  // Une radio est lancée (player.station existe dès le play() du clic) :
  // la couverture se ferme. Ajusté pendant l'affichage (le modèle « ajuster
  // l'état quand une donnée change » de React), sans attendre un effet.
  if (isCoverOpen && player.station) setIsCoverOpen(false)

  // Après la fermeture, le focus va au premier contrôle de la vue Écoute :
  // le bouton cliqué a disparu, et sans cela le focus retomberait sur
  // <body>. Pas sur le titre « En écoute » : il est masqué à l'écran, et son
  // contour de focus ne se verrait pas. À défaut de contrôle, la zone de la
  // vue elle-même. Dans un effet : la vue doit être affichée pour recevoir le
  // focus.
  useEffect(() => {
    if (wasCoverOpen.current && !isCoverOpen) {
      const view = mainRef.current
      ;(view?.querySelector(FOCUSABLE) ?? view)?.focus()
    }
    wasCoverOpen.current = isCoverOpen
  }, [isCoverOpen, mainRef])

  return (
    <KeepMomentProvider>
      {/* Les moments du membre, lus une seule fois pour la carte et la
          colonne (ELS-116). Dans KeepMomentProvider : ils sont relus après
          chaque tampon. */}
      <MemberMomentsProvider>
        {/* Le choix sur la carte, partagé par la carte et la colonne
            (ELS-104). */}
        <MapChoiceProvider status={status} places={places}>
          <div className="atlas">
            <section className="atlas__map" aria-label="Carte des lieux">
              <PlacesDesktop status={status} error={error} retry={retry} />
            </section>
            <PassportColumn mainRef={mainRef} cover={isCoverOpen ? <ClosedPassport placesStatus={status} /> : null} />
          </div>
        </MapChoiceProvider>
      </MemberMomentsProvider>
    </KeepMomentProvider>
  )
}
