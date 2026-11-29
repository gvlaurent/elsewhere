// Rôle : la liste fermée des thèmes d'Elsewhere (F2, ELS-24), décidée par
// Gabriel le 28/11/2026. C'est un réglage du produit, pas une donnée
// saisie : l'admin ne la modifie pas depuis l'application (ADR-0008).
//
// Pour chaque thème :
// - slug et name : son nom dans les adresses et son nom affiché. Ils sont
//   aussi écrits en base par la migration 003 (table themes), parce que
//   station_themes et moments pointent vers cette table. Un test vérifie
//   que les deux listes restent identiques ;
// - tags : les étiquettes libres de Radio Browser qui désignent ce thème.
//   Une station porte le thème si l'une de ses étiquettes est exactement
//   l'une d'elles, sans tenir compte des majuscules ni des espaces autour
//   (voir services/theme-rules.js). « highife » et « arabsk » sont des
//   fautes de frappe de l'annuaire, gardées exprès ; « türk halk müziği »
//   (« musique populaire turque ») et « cumbia colombiana » ont été ajoutées
//   par Gabriel le 28/11/2026, après l'essai d'importation ;
// - neighbor : le thème proposé quand celui-ci n'a aucune station, plutôt
//   qu'une station au hasard (maquette 05).
//
// Ce fichier donne aussi la forme d'un slug et la recherche d'un thème
// dans la liste, partagées par les routes et les services (thèmes, moments).
import { z } from './zod.js';

// L'ordre de la liste est celui de l'écran des thèmes.
// Object.freeze ne fige qu'un niveau : il faut figer la liste, chaque thème
// et sa liste d'étiquettes pour qu'aucun ne puisse être modifié par erreur
// ailleurs (une tentative lève une TypeError, en mode strict).
export const THEMES = deepFreezeThemes([
  { slug: 'afrobeats', name: 'Afrobeats', tags: ['afrobeats', 'afrobeat', 'afrofusion', 'amapiano'], neighbor: 'highlife' },
  { slug: 'highlife', name: 'Highlife', tags: ['highlife', 'highife', 'hiplife'], neighbor: 'afrobeats' },
  { slug: 'salsa', name: 'Salsa', tags: ['salsa'], neighbor: 'cumbia' },
  { slug: 'cumbia', name: 'Cumbia', tags: ['cumbia', 'cumbia colombiana'], neighbor: 'vallenato' },
  { slug: 'vallenato', name: 'Vallenato', tags: ['vallenato'], neighbor: 'cumbia' },
  { slug: 'reggaeton', name: 'Reggaeton', tags: ['reggaeton'], neighbor: 'afrobeats' },
  { slug: 'arabesk', name: 'Arabesk', tags: ['arabesk', 'arabsk'], neighbor: 'turku' },
  { slug: 'turku', name: 'Türkü', tags: ['türkü', 'turku', 'turkish folk', 'türk halk müziği'], neighbor: 'arabesk' },
  { slug: 'jazz', name: 'Jazz', tags: ['jazz'], neighbor: 'highlife' },
  { slug: 'rock', name: 'Rock', tags: ['rock'], neighbor: 'jazz' },
  { slug: 'fado', name: 'Fado', tags: ['fado'], neighbor: 'arabesk' },
]);

// Forme d'un slug, la même que la contrainte CHECK de la table themes
// (migration 001) : minuscules, chiffres et tirets. Partagée par les routes
// qui reçoivent un slug (thèmes, moments) : un texte d'une autre forme est
// refusé (400) avant d'atteindre le service ; un slug bien formé mais hors
// de la liste fermée part en 404 depuis le service.
export const themeSlugSchema = z.string().max(64).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Thème mal formé');

// Cherche un thème dans la liste fermée. Reçoit un slug. Renvoie le thème
// ({ slug, name, tags, neighbor }), ou undefined s'il n'est pas dans la
// liste. La liste fait foi (ADR-0008) : pas besoin de la base pour savoir
// si un thème existe.
export function findThemeBySlugInList(slug) {
  return THEMES.find((candidate) => candidate.slug === slug);
}

// Fige la liste des thèmes en profondeur. Reçoit la liste brute ; renvoie
// la même liste, figée avec chacun de ses thèmes et leurs étiquettes.
// Déclaration de fonction : elle est connue avant la ligne qui l'appelle.
function deepFreezeThemes(themes) {
  for (const theme of themes) {
    Object.freeze(theme.tags);
    Object.freeze(theme);
  }
  return Object.freeze(themes);
}
