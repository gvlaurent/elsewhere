// Rôle : le nom d'un lieu tel que les écrans l'affichent (« Accra, Ghana »),
// à côté de theme-text.js. Partagé par la ligne de station, l'écran
// Lecteur et Media Session, pour qu'il s'écrive partout de la même façon.

// Reçoit { placeName, countryName } (chacun peut manquer). Renvoie « Ville,
// Pays », seulement ce qui est fourni, ou un texte vide.
export function formatPlace({ placeName, countryName }) {
  return [placeName, countryName].filter(Boolean).join(', ')
}
