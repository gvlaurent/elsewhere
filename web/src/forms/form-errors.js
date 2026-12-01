// Rôle : règle commune à tous les formulaires pour placer une erreur de
// l'API au bon endroit : sous le champ concerné, ou en tête du formulaire.
import { ApiError, fieldErrorsOf } from '../api/api-client.js'

// Phrase de tête quand l'erreur est sur un champ : le détail est écrit sous
// le champ (et lu par le lecteur d'écran quand il y reçoit le focus).
export const FIELD_ERROR_SUMMARY = "Le formulaire n'a pas été envoyé : corrigez le ou les champs signalés."

// Répartit une erreur entre les champs et la tête du formulaire. Reçoit
// l'erreur levée par l'appel et la liste des champs affichés (['email',
// 'password']). Renvoie { fieldErrors, formError } :
// - fieldErrors : { champ: message } pour les champs de cette liste ;
// - formError : la phrase de tête, ou le message de l'API s'il ne concerne
//   aucun champ affiché (401, 429, 500, réseau coupé).
export function splitFormErrors(error, fields) {
  const fieldErrors = {}
  for (const [field, message] of Object.entries(fieldErrorsOf(error))) {
    if (fields.includes(field)) fieldErrors[field] = message
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors, formError: FIELD_ERROR_SUMMARY }
  }
  const formError = error instanceof ApiError ? error.message : 'Une erreur inattendue est survenue. Réessayez.'
  return { fieldErrors, formError }
}

// Donne le focus au premier champ en erreur, dans l'ordre d'affichage : au
// clavier ou au lecteur d'écran, on arrive directement sur ce qu'il faut
// corriger. Reçoit la liste des champs, fieldErrors et les références des
// champs ({ email: emailRef… }). Ne renvoie rien.
export function focusFirstInvalidField(fields, fieldErrors, refs) {
  const field = fields.find((name) => name in fieldErrors)
  refs[field]?.current?.focus()
}

// Les phrases écrites par l'interface elle-même (et non par l'API), dans
// leur version tutoyée, pour la refonte Atlas (ELS-106). Les messages de
// l'API tutoient déjà (« Réessaie dans 15 minutes. ») : ils ne sont pas ici.
// La clé est la phrase vouvoyée exacte : form-errors.test.js vérifie que
// chacune est réellement produite, pour qu'un changement de texte ne fasse
// pas disparaître sa version tutoyée sans bruit. Exporté pour ce test.
export const FAMILIAR_FORM = {
  [FIELD_ERROR_SUMMARY]: 'Le formulaire n’a pas été envoyé : corrige le ou les champs signalés.',
  'Une erreur inattendue est survenue. Réessayez.': 'Une erreur inattendue est survenue. Réessaie.',
  'Impossible de joindre Elsewhere. Vérifiez votre connexion, puis réessayez.':
    'Impossible de joindre Elsewhere. Vérifie ta connexion, puis réessaie.',
  'Le serveur ne répond pas correctement. Réessayez dans un instant.':
    'Le serveur ne répond pas correctement. Réessaie dans un instant.',
}

// Reçoit un message d'erreur de formulaire (ou une chaîne vide). Renvoie
// sa version tutoyée s'il en a une, sinon le message tel quel. Les
// formulaires de la vue Connexion (LoginForm, RegisterForm) l'appliquent
// sur les deux tailles d'écran depuis le tiroir du téléphone (ELS-110).
export function familiarFormError(message) {
  return FAMILIAR_FORM[message] ?? message
}
