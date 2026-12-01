// Rôle : la place des villes sur la carte Atlas de l'ordinateur (ELS-98,
// ADR-0027 ; avant : une case de grille par point, ELS-70, ADR-0019).
//
// Avec la capitale de chaque pays, environ 200 villes tombent sur la carte :
// en Europe, en Afrique de l'Ouest ou dans les Caraïbes, des cercles posés à
// leur place exacte se chevaucheraient, et certains seraient impossibles à
// toucher. Les villes à moins de CLUSTER_DISTANCE_PX pixels l'une de l'autre,
// sur la carte telle qu'elle est affichée, forment donc un seul point
// groupé, avec un compteur ; un clic ouvre la liste de ses villes
// (PlacesMap.jsx). Le regroupement dépend de la taille de la carte : plus
// la fenêtre est large, plus les villes se séparent.
//
// Fonction pure (aucun React) : testée seule dans map-markers.test.js.
import { projectOnMap } from './world-map-grid.js'

// Le seuil de regroupement, en pixels à l'écran (ticket ELS-98 : « environ
// 12 px »). Un cercle de ville fait 12 px de large : en dessous, deux
// cercles se touchent.
export const CLUSTER_DISTANCE_PX = 12

// Reçoit :
// - places : les lieux de GET /api/places ({ id, latitude, longitude, … }),
//   déjà triés par l'API (par pays, puis par nom) ;
// - size : { width, height }, la taille de la carte affichée, en pixels
//   (0 tant qu'elle n'a pas été mesurée : rien n'est alors regroupé).
// Renvoie les points à dessiner, triés d'ouest en est puis du nord au sud :
// [{ key, x, y, places }], où :
// - key : les identifiants des villes du point, triés et joints par « - »
//   (« 2 » pour une ville seule, « 2-3-4 » pour un groupe) : unique, et
//   stable tant que le groupe ne change pas (clé React) ;
// - x, y : la place du point, en fraction de la largeur et de la hauteur
//   (la ville elle-même, ou le milieu des villes d'un groupe) ;
// - places : les villes du point, dans l'ordre reçu.
// Une ville sans position, ou hors de la carte, n'a pas de point (la
// recherche au-dessus de la carte la trouve quand même, ELS-99).
export function clusterPlaces(places, { width, height }) {
  const located = []
  for (const place of places) {
    const point = projectOnMap(place)
    if (point !== null) located.push({ place, x: point.x, y: point.y })
  }

  // Regroupement par les centres : chaque ville commence seule ; tant que
  // les deux groupes les plus proches ont leurs centres à moins du seuil,
  // on les réunit, et le centre du nouveau groupe est le milieu de toutes
  // ses villes. À la fin, deux points sont toujours à au moins 12 px.
  // Pourquoi pas « de proche en proche » (deux villes proches sont dans le
  // même groupe, sans autre condition) : en Europe, les capitales se
  // suivent toutes à moins de 12 px, et la chaîne faisait un seul point de
  // 30 villes. Ici, un groupe ne s'étend pas plus loin que son centre.
  // 200 villes : au plus 200 réunions de 20 000 paires, quelques
  // millisecondes, refaites seulement quand la taille de la carte change.
  let groups = located.map((entry) => ({ members: [entry], x: entry.x, y: entry.y }))
  if (width > 0 && height > 0) {
    for (;;) {
      let closest = null
      for (let a = 0; a < groups.length; a += 1) {
        for (let b = a + 1; b < groups.length; b += 1) {
          const distance = Math.hypot((groups[a].x - groups[b].x) * width, (groups[a].y - groups[b].y) * height)
          if (distance < CLUSTER_DISTANCE_PX && (closest === null || distance < closest.distance)) {
            closest = { a, b, distance }
          }
        }
      }
      if (closest === null) break
      const members = [...groups[closest.a].members, ...groups[closest.b].members]
      const merged = {
        members,
        x: average(members.map((member) => member.x)),
        y: average(members.map((member) => member.y)),
      }
      groups = groups.filter((_, index) => index !== closest.a && index !== closest.b).concat(merged)
    }
  }

  // Les villes d'un groupe, remises dans l'ordre reçu (celui de l'API).
  const order = new Map(located.map((entry, index) => [entry, index]))
  return groups
    .map((group) => {
      const members = [...group.members].sort((a, b) => order.get(a) - order.get(b))
      return {
        key: members
          .map((member) => member.place.id)
          .sort((a, b) => a - b)
          .join('-'),
        x: group.x,
        y: group.y,
        places: members.map((member) => member.place),
      }
    })
    .sort((a, b) => a.x - b.x || a.y - b.y)
}

// La moyenne d'une liste de nombres (jamais vide ici).
function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
