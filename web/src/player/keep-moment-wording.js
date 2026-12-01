// Rôle : les mots de l'action « Garder ce moment » selon l'écran (ELS-100).
// L'action est la même partout (use-keep-moment.js, mêmes appels à l'API,
// avec ou sans compte) ; seul le vocabulaire change. KeepMomentPanel.jsx
// reçoit l'un de ces deux jeux de mots :
// - action : le texte du bouton ;
// - done : le texte du bouton une fois le moment gardé pour la radio en
//   cours, ou null si le bouton ne change pas ;
// - kept : le début de la confirmation annoncée (« … : Cool FM, Lagos. ») ;
// - proposal : l'invitation à créer un compte quand on garde un moment
//   sans compte (ELS-26) : son titre (title), le rappel du moment
//   (waiting(moment)), le message quand le navigateur ne peut pas le
//   retenir (notStored), et les deux liens (register, login). Dans la vue
//   Écoute, elle tutoie et reprend les mots de la vue Connexion (ELS-106).

// Le téléphone (écran Lecteur) : « Garder ce moment », inchangé jusqu'au
// tiroir (ELS-113).
export const KEEP_WORDING = {
  action: 'Garder ce moment',
  done: null,
  kept: 'Moment gardé',
  proposal: {
    title: 'Créez un compte pour garder ce moment',
    waiting: (moment) => `Votre moment sur ${moment} vous attend : il sera gardé dès votre compte créé, sans rien ressaisir.`,
    notStored:
      'Votre navigateur empêche de retenir ce moment pendant l’inscription : une fois connecté, revenez au lecteur et touchez de nouveau « Garder ce moment ».',
    register: 'Créer un compte',
    login: 'J’ai déjà un compte',
  },
}

// La vue Écoute de la refonte Atlas : le passeport se tamponne.
export const STAMP_WORDING = {
  action: 'Tamponner ce moment',
  done: 'Moment tamponné',
  kept: 'Moment tamponné',
  proposal: {
    title: 'Crée ton passeport pour tamponner ce moment',
    waiting: (moment) => `Ton moment sur ${moment} t’attend : il sera tamponné dès ton passeport créé, sans rien ressaisir.`,
    notStored:
      'Ton navigateur empêche de retenir ce moment pendant l’inscription : une fois connecté, reviens à l’écoute et appuie de nouveau sur « Tamponner ce moment ».',
    register: 'Crée ton passeport',
    login: 'Se connecter',
  },
}
