// Rôle : règles métier des thèmes (F2, ELS-24). Ce module est « pur » : ni
// réseau ni base. Il est lu par l'importation des stations (quels thèmes
// porte une station ?) et par le service des thèmes (quel voisin proposer
// pour un thème vide ?). La liste elle-même est dans config/themes.js.
import { THEMES } from '../config/themes.js';

// Met une étiquette sous une forme comparable : minuscules, sans espaces
// autour. Les accents sont gardés : « türkü » et « turku » sont deux
// étiquettes de la liste, écrites chacune telle qu'elle existe dans l'annuaire.
// Contournement Unicode : une même lettre accentuée peut s'écrire d'un seul
// caractère (« ü ») ou de deux (« u » + tréma séparé), selon l'outil qui a
// saisi le texte. Les deux s'affichent pareil mais ne sont pas égales pour
// JavaScript. normalize('NFC') ramène les deux à la forme d'un seul
// caractère ; on l'applique aux étiquettes reçues comme à celles de la liste.
function normalizeTag(tag) {
  return tag.normalize('NFC').trim().toLowerCase();
}

// Dit quels thèmes porte une station, d'après ses étiquettes Radio Browser.
// Reçoit le champ « tags » de l'annuaire : un texte d'étiquettes séparées
// par des virgules (« highlife,ghana,news »), et en option la liste des
// thèmes (THEMES par défaut ; les tests en donnent une autre).
// Renvoie la liste des slugs, sans doublon, dans l'ordre de la liste des
// thèmes. Une étiquette doit être exactement l'une de la liste : « jazz
// rock » ne donne ni jazz ni rock, pour ne pas ranger une station au hasard.
export function themeSlugsForTags(tagsText, themes = THEMES) {
  const tags = new Set(tagsText.split(',').map(normalizeTag).filter(Boolean));
  return themes
    .filter((theme) => theme.tags.some((tag) => tags.has(normalizeTag(tag))))
    .map((theme) => theme.slug);
}

// Cherche le thème à proposer quand un thème n'a aucune station (maquette
// 05) : son voisin s'il a des stations, sinon le voisin du voisin, et ainsi
// de suite, sans jamais repasser par un thème déjà vu (les voisins forment
// des boucles : cumbia → vallenato → cumbia).
// Reçoit le slug du thème vide, le nombre de stations de chaque thème
// ({ highlife: 3, … } ; un slug absent vaut 0) et en option la liste.
// Renvoie le thème trouvé ({ slug, name, … }), ou null si aucun thème de la
// chaîne n'a de station : on ne propose alors rien plutôt qu'un thème vide.
export function findNeighborWithStations(slug, stationCounts, themes = THEMES) {
  const bySlug = new Map(themes.map((theme) => [theme.slug, theme]));
  const seen = new Set([slug]);
  let candidate = bySlug.get(bySlug.get(slug)?.neighbor);

  while (candidate && !seen.has(candidate.slug)) {
    if ((stationCounts[candidate.slug] ?? 0) > 0) return candidate;
    seen.add(candidate.slug);
    candidate = bySlug.get(candidate.neighbor);
  }
  return null;
}
