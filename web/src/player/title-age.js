// Rôle : l'âge du titre en cours, écrit en toutes lettres sous le titre
// (maquette 06 : « Titre relevé il y a 2 minutes »). L'API donne l'heure à
// laquelle le titre a été lu (readAt) ; le navigateur en déduit l'âge.
// La règle des 5 minutes, elle, reste dans l'API (fresh-title.js) : ce
// fichier ne décide jamais si un titre est montré.

const MINUTE_MS = 60_000

// Reçoit l'heure de lecture du titre (texte ISO, ou null) et l'instant
// présent (Date). Renvoie la phrase à afficher, ou null s'il n'y a pas
// d'heure de lecture utilisable.
export function describeTitleAge(readAt, now) {
  if (!readAt) return null
  const readTime = new Date(readAt).getTime()
  if (Number.isNaN(readTime)) return null
  const minutes = Math.floor((now.getTime() - readTime) / MINUTE_MS)
  // Une heure de lecture un peu dans le futur (horloges du téléphone et du
  // serveur décalées) compte comme « à l'instant ».
  if (minutes < 1) return "Titre relevé il y a moins d'une minute"
  if (minutes === 1) return 'Titre relevé il y a 1 minute'
  return `Titre relevé il y a ${minutes} minutes`
}
