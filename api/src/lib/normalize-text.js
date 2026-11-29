// Rôle : petit outil neutre, sans dépendance, partagé par plusieurs couches
// (le tri des stations dans services/, la liste des lieux dans config/, le
// script des capitales dans scripts/). Il vit ici pour qu'une configuration
// n'ait pas à dépendre d'un service (ELS-70).

// Met un texte sous une forme comparable : sans accents, en minuscules,
// sans espaces autour. Reçoit un texte, renvoie le texte normalisé.
// Ex. « Bogotá » et « BOGOTA » donnent tous deux « bogota ».
export function normalizeText(text) {
  return text
    .normalize('NFD') // sépare chaque lettre de son accent (á → a + ´)
    .replace(/\p{M}/gu, '') // retire les accents ainsi séparés
    .toLowerCase()
    .trim();
}
