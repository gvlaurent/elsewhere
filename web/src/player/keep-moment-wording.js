// Rôle : les mots de l'action « Garder ce moment » selon l'écran (ELS-100).
// L'action est la même partout (use-keep-moment.js, mêmes appels à l'API,
// avec ou sans compte) ; seul le vocabulaire change. KeepMomentPanel.jsx
// reçoit l'un de ces deux jeux de mots :
// - action : le texte du bouton ;
// - done : le texte du bouton une fois le moment gardé pour la radio en
//   cours, ou null si le bouton ne change pas ;
// - kept : le début de la confirmation annoncée (« … : Cool FM, Lagos. »).

// Le téléphone (écran Lecteur) : « Garder ce moment », inchangé.
export const KEEP_WORDING = { action: 'Garder ce moment', done: null, kept: 'Moment gardé' }

// La vue Écoute de la refonte Atlas : le passeport se tamponne.
export const STAMP_WORDING = { action: 'Tamponner ce moment', done: 'Moment tamponné', kept: 'Moment tamponné' }
