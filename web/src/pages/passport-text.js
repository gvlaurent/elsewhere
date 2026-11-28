// Rôle : les textes des écrans du passeport et des moments (F6, ELS-20),
// comme theme-text.js pour les thèmes.

// Reçoit un nombre de moments ; renvoie « 1 moment » ou « 3 moments ».
export function formatMomentCount(count) {
  return count === 1 ? '1 moment' : `${count} moments`
}
