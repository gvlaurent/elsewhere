// Rôle : le fournisseur du choix sur la carte Atlas (ELS-104). Il appelle
// useMapChoiceState une seule fois (map/use-map-choice.js : la ville
// choisie, le thème du filtre, le cache des radios des villes et la règle
// du son) et le partage par MapChoiceContext : la carte (PlacesDesktop.jsx)
// et la vue Mes moments de la colonne (MomentsView.jsx) lisent le même
// état et le même cache, avec useMapChoice.
//
// Il est posé par PassportProviders.jsx (ELS-110), autour de la carte et
// de la colonne sur ordinateur (AtlasShell), et autour de la page et du
// tiroir sur téléphone (PhoneShell) : les vues lisent le même choix.
import { MapChoiceContext, useMapChoiceState } from './use-map-choice.js'

// Reçoit l'état de la liste de tous les lieux, lue par AtlasShell
// ({ status, places }), et les composants enfants. Les affiche dans le
// contexte du choix sur la carte.
// Pas de useMemo sur la valeur : elle change avec le lecteur (chaque titre
// lu), comme le faisait PlacesDesktop avant ELS-104 ; seuls la carte et Mes
// moments la lisent, et ni les 200 points de la carte ni les lignes de Mes
// moments ne se redessinent pour autant (memo, fonctions stables).
export function MapChoiceProvider({ status, places, children }) {
  const value = useMapChoiceState({ status, places })
  return <MapChoiceContext.Provider value={value}>{children}</MapChoiceContext.Provider>
}
