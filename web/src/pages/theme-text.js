// Rôle : les petits textes communs aux deux écrans des thèmes (ThemesPage et
// ThemePage) : le nombre de radios, « de » ou « d' » devant le nom d'un
// thème, et la liste des lieux d'un thème. Écrits une seule fois ici, pour
// que les deux écrans disent la même chose de la même façon.
// (Les lieux ont leur propre mise en forme, time/place-summary.js ; les
// deux pourront être réunies plus tard.)

// Reçoit un nombre de radios ; renvoie « aucune radio », « 1 radio » ou
// « 11 radios ».
export function formatRadioCount(count) {
  if (count === 0) return 'aucune radio'
  return count === 1 ? '1 radio' : `${count} radios`
}

// Mots dont le h est « aspiré » : on dit « de highlife », pas
// « d'highlife ». Devant un autre h, il est muet, et on élide.
const H_ASPIRE = ['highlife', 'hiplife', 'hip-hop', 'hard rock', 'heavy metal', 'house']

// Écrit « de » devant le nom d'un thème, en minuscules, avec l'élision du
// français : « d'afrobeats », « d'hymnes », mais « de fado », « de highlife ».
// Reçoit le nom affiché du thème (« Afrobeats ») ; renvoie le groupe de mots.
export function ofTheme(name) {
  const word = name.toLowerCase()
  // normalize('NFD') sépare la lettre de son accent : « é » devient « e » +
  // accent, et la première lettre se compare alors sans accent.
  const first = word.normalize('NFD')[0]
  // Pas de « y » : devant lui, on n'élide presque jamais (« de yoga »).
  const isVowel = 'aeiou'.includes(first)
  const isMuteH = first === 'h' && !H_ASPIRE.some((aspirated) => word.startsWith(aspirated))
  // « ’ » : l'apostrophe typographique, comme dans le reste de l'interface.
  return isVowel || isMuteH ? `d’${word}` : `de ${word}`
}

// Liste les lieux des stations d'un thème : « à Accra et à Lagos ».
// Reçoit les stations ({ placeName, countryName }), dans l'ordre de l'API.
// Deux stations d'un même lieu ne le font apparaître qu'une fois ; deux lieux
// de même nom dans deux pays (San José) restent deux lieux, et leur pays est
// alors précisé entre parenthèses pour les distinguer.
// Renvoie le texte, avec « et » avant le dernier lieu.
export function describePlaces(stations) {
  const places = new Map()
  for (const { placeName, countryName } of stations) {
    places.set(`${placeName}|${countryName}`, { placeName, countryName })
  }

  const names = [...places.values()].map((place) => place.placeName)
  const labels = [...places.values()].map(({ placeName, countryName }) => {
    const isHomonym = names.filter((name) => name === placeName).length > 1
    return isHomonym ? `à ${placeName} (${countryName})` : `à ${placeName}`
  })
  return PLACES_FORMAT.format(labels)
}

// « à Accra et à Lagos » : la liste française, avec « et » avant le dernier.
const PLACES_FORMAT = new Intl.ListFormat('fr', { style: 'long', type: 'conjunction' })
