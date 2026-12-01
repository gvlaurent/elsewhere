// Rôle : la coquille de la version ordinateur de la refonte Atlas (ELS-97,
// ticket parent ELS-95). Elle remplace l'ancienne mise en page (menu à
// gauche, contenu au centre, bandeau de lecture en bas, ELS-79 et ELS-86)
// par deux zones côte à côte :
//
//   ┌──────────────────────────────────┬──────────────────┐
//   │ la carte des lieux               │ la colonne       │
//   │ (PlacesDesktop, avec ses menus   │ passeport        │
//   │  « Lieux en direct »)            │ (PassportColumn) │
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
// Le lecteur (PlayerProvider) n'est pas ici : il entoure la coquille dans
// Layout.jsx, au-dessus des versions ordinateur et téléphone. Passer de
// l'une à l'autre ne recrée jamais l'élément audio.
import { getPlaces } from '../api/places-api.js'
import { useApiData } from '../hooks/use-api-data.js'
import { PlacesDesktop } from '../pages/PlacesDesktop.jsx'
import { MemberMomentsProvider } from '../passport/MemberMomentsProvider.jsx'
import { KeepMomentProvider } from '../player/KeepMomentProvider.jsx'
import { PassportColumn } from './PassportColumn.jsx'

// Reçoit mainRef (la référence de la zone de contenu, que le lien
// d'évitement de Layout.jsx met au focus), isArriving (true juste après
// l'écran d'entrée : la coquille apparaît avec la fin du zoom) et
// onArrivalEnd, appelée à la fin de cette animation. Renvoie la carte et la
// colonne.
export function AtlasShell({ mainRef, isArriving, onArrivalEnd }) {
  const { status, data: places, error, retry } = useApiData(getPlaces)

  return (
    <KeepMomentProvider>
      {/* Les moments du membre, lus une seule fois pour la carte et la
          colonne (ELS-116). Dans KeepMomentProvider : ils sont relus après
          chaque tampon. */}
      <MemberMomentsProvider>
        <div className={isArriving ? 'atlas screen--arrive' : 'atlas'} onAnimationEnd={onArrivalEnd}>
          <section className="atlas__map" aria-label="Carte des lieux">
            <PlacesDesktop status={status} places={places} error={error} retry={retry} />
          </section>
          <PassportColumn mainRef={mainRef} />
        </div>
      </MemberMomentsProvider>
    </KeepMomentProvider>
  )
}
