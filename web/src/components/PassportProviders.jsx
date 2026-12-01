// Rôle : les fournisseurs (contextes React) que les vues du passeport
// lisent, posés une seule fois autour de chaque conteneur : la coquille
// de l'ordinateur (AtlasShell.jsx) et celle du téléphone (PhoneShell.jsx,
// ELS-110). Écrits ici une fois pour que les deux tailles d'écran
// fournissent exactement la même chose aux mêmes vues :
//
// - KeepMomentProvider (player/) : « Garder ce moment », appelé une seule
//   fois. Toujours monté, quelle que soit la vue : un moment en attente
//   (retour de l'inscription ou de la connexion, ADR-0011) part donc une
//   seule fois, même si l'on arrive sur une autre vue que l'Écoute ;
// - MemberMomentsProvider (ELS-116) : les moments du membre, lus une seule
//   fois pour la carte, la vue Écoute et la vue Passeport, relus après
//   chaque tampon. Dans KeepMomentProvider pour cette raison ;
// - MapChoiceProvider (ELS-104) : le choix sur la carte (la ville, le
//   thème du filtre, le cache des radios des villes, la règle du son). La
//   vue Mes moments s'en sert pour relancer la radio d'un moment pendant
//   le clic.
//
// Le lecteur (PlayerProvider) n'est pas ici : il entoure les deux versions
// dans Layout.jsx, au-dessus, pour que changer de largeur ne recrée jamais
// l'élément audio.
import { MapChoiceProvider } from '../map/MapChoiceProvider.jsx'
import { MemberMomentsProvider } from '../passport/MemberMomentsProvider.jsx'
import { KeepMomentProvider } from '../player/KeepMomentProvider.jsx'

// Reçoit l'état de la liste de tous les lieux, lue par la coquille
// ({ status, places }), et les composants enfants. Les affiche dans les
// trois contextes.
export function PassportProviders({ status, places, children }) {
  return (
    <KeepMomentProvider>
      <MemberMomentsProvider>
        <MapChoiceProvider status={status} places={places}>
          {children}
        </MapChoiceProvider>
      </MemberMomentsProvider>
    </KeepMomentProvider>
  )
}
