// Rôle : la coquille de la version téléphone (ELS-110), le pendant de la
// coquille de l'ordinateur (AtlasShell.jsx). Elle remplace l'ancienne
// barre d'onglets et l'ancien mini-lecteur par deux couches :
//
//   ┌──────────────────────────┐
//   │ la page du téléphone     │ ← liste des lieux, tableau d'un lieu,
//   │ (l'adresse)              │   thèmes : inchangés
//   │                          │
//   ├──────────────────────────┤
//   │ le tiroir du passeport   │ ← replié, mi-hauteur ou plein écran
//   └──────────────────────────┘   (PassportDrawer.jsx)
//
// La hauteur du tiroir vient de l'adresse (passport/drawer-heights.js).
// L'écran de l'adresse (<Outlet /> de React Router) va :
// - derrière le tiroir, pour /lieux, /lieux/:id, /themes… (tiroir replié
//   ou à mi-hauteur) : la page reste utilisable ;
// - dans le tiroir, pour /passeport, /moments, /compte, /connexion et
//   /inscription (plein écran). La page de derrière reste alors celle
//   d'avant, figée et inerte (inert) : ni le clavier ni le lecteur d'écran
//   n'y vont, et elle revient telle quelle (défilement compris) quand on
//   redescend.
//
// Les fournisseurs des vues (« Garder ce moment », les moments du membre,
// le choix sur la carte) sont les mêmes que sur ordinateur
// (PassportProviders.jsx). Le lecteur (PlayerProvider) est au-dessus, dans
// Layout.jsx : rien ici ne le monte ni ne le démonte.
import { useState } from 'react'
import { useLocation, useOutlet } from 'react-router'
import { getPlaces } from '../api/places-api.js'
import { useApiData } from '../hooks/use-api-data.js'
import { PhonePlacesPage } from '../pages/PlacesPage.jsx'
import { drawerHeightFor } from '../passport/drawer-heights.js'
import { usePassportView } from '../passport/use-passport-view.js'
import { PassportDrawer } from './PassportDrawer.jsx'
import { PassportProviders } from './PassportProviders.jsx'

// Reçoit :
// - mainRef : la zone de contenu, que le lien d'évitement met au focus ;
// - skipLink : le lien d'évitement (Layout.jsx), premier élément de la page ;
// - pageClassName et onAnimationEnd : l'arrivée en zoom depuis l'antenne
//   (Layout.jsx, classe screen--arrive).
// Renvoie la page et le tiroir.
export function PhoneShell({ mainRef, skipLink, pageClassName, onAnimationEnd }) {
  // La liste des lieux, lue une fois : pour le choix sur la carte
  // (MapChoiceProvider, dont la vue Mes moments se sert pour relancer la
  // radio d'un moment) et pour la liste des lieux de derrière, qui la
  // reçoit par le contexte de l'emplacement de l'écran (useOutlet).
  const placesResult = useApiData(getPlaces)
  const { status, data: places } = placesResult
  const { view } = usePassportView()
  const location = useLocation()
  const height = drawerHeightFor(view, location.state)
  const isFull = height === 'full'
  // L'écran de l'adresse, tel que React Router le donne. Il garde la route
  // qui l'a produit (et ses paramètres, comme l'identifiant du lieu) : on
  // peut l'afficher plus tard, sous une autre adresse.
  const outlet = useOutlet(placesResult)
  // La dernière page de derrière (hors plein écran), et la navigation qui
  // l'a produite. Ajustée pendant l'affichage (le modèle « ajuster l'état
  // quand une donnée change » de React).
  const [page, setPage] = useState({ key: null, element: null })
  if (!isFull && page.key !== location.key) setPage({ key: location.key, element: outlet })
  // En plein écran, la page figée ; ouvert directement en plein écran (un
  // lien vers /moments), la liste des lieux, la page d'accueil du téléphone.
  const behind = isFull ? (page.element ?? <PhonePlacesPage placesResult={placesResult} />) : outlet

  return (
    <PassportProviders status={status} places={places}>
      <div className="app-shell phone-shell">
        {skipLink}
        {/* La page de derrière. Une <div> au rôle de zone principale, et
            non un <main> : le rôle passe au tiroir en plein écran, sans
            changer d'élément (React garderait sinon la page d'avant à
            l'écart, et la recréerait). tabIndex -1 : le lien d'évitement
            peut lui donner le focus, sans en faire une étape de Tab. */}
        <div
          id={isFull ? undefined : 'contenu'}
          role={isFull ? undefined : 'main'}
          ref={isFull ? undefined : mainRef}
          tabIndex={isFull ? undefined : -1}
          className={pageClassName}
          onAnimationEnd={onAnimationEnd}
          // Plein écran : la page est inerte (ni clic, ni clavier, ni
          // lecteur d'écran) tant que le tiroir la couvre.
          inert={isFull}
        >
          {behind}
        </div>
        <PassportDrawer height={height} mainRef={mainRef} />
      </div>
    </PassportProviders>
  )
}
