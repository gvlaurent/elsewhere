// Rôle : le dessin d'un tampon du passeport (ELS-103, refonte Atlas) :
// sa forme (cercle ou rectangle), son trait (plein ou pointillé), sa
// couleur (rose, ciel ou ocre, les jetons de la colonne) et son angle
// (de −5° à +5°). Le composant Stamp.jsx l'applique ; ELS-104 (Mes
// moments) s'en servira pour ses tampons ronds.
//
// Pourquoi un hachage, et pas Math.random() : un tirage au hasard à chaque
// affichage ferait changer les tampons d'une visite à l'autre, et même
// d'un affichage à l'autre. Le dessin est donc *calculé* à partir d'une clé
// qui ne change pas (la ville, par exemple « SN:Dakar ») : même clé, même
// tampon, toujours, sur tous les appareils.
//
// Fonction pure (sans React ni navigateur) : testée seule
// (stamp-style.test.js).

// Les trois couleurs des tampons, dans l'ordre du ticket. Ce sont des noms,
// pas des couleurs : le CSS les relie aux jetons --tampon-rose,
// --tampon-ciel et --tampon-ocre (atlas-tokens.css).
export const STAMP_COLORS = ['rose', 'ciel', 'ocre']

// Hachage FNV-1a sur 32 bits : une façon courte et connue de transformer
// un texte en un nombre qui semble tiré au hasard, mais qui est toujours le
// même pour le même texte. Reçoit un texte ; renvoie un entier de 0 à
// 2^32 − 1.
function hash(text) {
  let value = 0x811c9dc5 // valeur de départ de FNV-1a
  for (const char of text) {
    value ^= char.codePointAt(0)
    // Math.imul : la multiplication sur 32 bits, sans perte de précision
    // (une multiplication ordinaire dépasserait les entiers exacts de
    // JavaScript). « >>> 0 » garde un nombre positif.
    value = Math.imul(value, 0x01000193) >>> 0
  }
  return value
}

// Reçoit la clé du tampon (texte ou nombre : 42 et « 42 » donnent le même
// tampon). Renvoie { shape, line, color, angle } :
// - shape : 'circle' ou 'rect' ;
// - line : 'solid' ou 'dashed' ;
// - color : 'rose', 'ciel' ou 'ocre' ;
// - angle : un nombre entier de degrés, de −5 à 5.
export function stampStyle(key) {
  const value = hash(String(key))
  // Chaque choix lit une autre partie du nombre (des bits différents),
  // pour que forme, trait, couleur et angle ne soient pas liés entre eux.
  return {
    shape: value & 1 ? 'circle' : 'rect',
    line: (value >>> 1) & 1 ? 'dashed' : 'solid',
    color: STAMP_COLORS[(value >>> 2) % STAMP_COLORS.length],
    angle: ((value >>> 8) % 11) - 5,
  }
}
