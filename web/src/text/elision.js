// Rôle : écrire « de » devant un nom de lieu comme en français : « le direct
// de Lagos », mais « le direct d’Abuja » (ELS-70). Avec la capitale de
// chaque pays, beaucoup de lieux commencent par une voyelle (Abuja, Accra,
// Ankara, Oslo…). Fonction pure, partagée par les écrans.

// Reçoit un nom de lieu ; renvoie « de Lagos » ou « d’Abuja ».
// Règle volontairement simple : on élide devant une voyelle (accentuée ou
// non, A E I O U) et devant un h, traité comme muet (« d’Hanoï »). Un h
// aspiré (« de Harare » serait plus juste) ou un nom qui commence par Y
// prononcé comme une voyelle ne sont pas distingués : il faudrait une
// liste de mots, qu'on n'a pas.
export function deName(name) {
  // NFD sépare la lettre de son accent (É → E + ´) : on lit la lettre seule.
  const first = name.normalize('NFD').charAt(0).toLowerCase()
  return 'aeiouh'.includes(first) && first !== '' ? `d’${name}` : `de ${name}`
}
